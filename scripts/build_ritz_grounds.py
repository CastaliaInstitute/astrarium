# /// script
# requires-python = ">=3.11"
# dependencies = ["trimesh>=4.10", "numpy", "shapely>=2.1", "scipy", "pyproj", "pillow"]
# ///
"""Build a metric study model of the Ritz-Carlton, Grand Cayman.

Sources: the local ODbL way extract in models/ritz-carlton-grand-cayman/grounds.json
and the Esri World Imagery mosaic captured alongside it. Run with `uv run`.
The model uses metres. East is +X, north is -Z, height is +Y. The local
azimuthal equidistant projection is centred on the property at sea level.
Ground imagery is draped so roads, gardens, courts, pools and the sea read as
photographed; buildings add modelled facades with roofs sampled from the same
imagery.
"""
from pathlib import Path
import json, math, gzip
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from pyproj import Transformer
from shapely import (Polygon, LineString, box, union_all, Point,
                     constrained_delaunay_triangles, prepare, distance,
                     contains_xy)
import trimesh as tm

root = Path(__file__).resolve().parents[1]
source_dir = root / 'models/ritz-carlton-grand-cayman'
out = root / 'artifacts/ritz-carlton-grand-cayman'
out.mkdir(exist_ok=True)
source = json.loads((source_dir / 'grounds.json').read_text())
meta = json.loads((source_dir / 'imagery-raw.meta.json').read_text())

LAT0, LON0 = 19.33590, -81.38000
project = Transformer.from_crs(
    4326, f'+proj=aeqd +lat_0={LAT0} +lon_0={LON0} +datum=WGS84 +units=m', always_xy=True)
unproject = Transformer.from_crs(
    f'+proj=aeqd +lat_0={LAT0} +lon_0={LON0} +datum=WGS84 +units=m', 4326, always_xy=True)

ways = {i: (tags, np.array(project.transform(*np.array(p).T)).T)
        for i, tags, p in source['ways']}
rng = np.random.default_rng(2027)

# ---------------------------------------------------------------- imagery UVs
ZOOM = meta['zoom']
N = 2 ** ZOOM
TILE = 256
TILES = meta['tiles']
MOSAIC_W, MOSAIC_H = TILES['w'] * TILE, TILES['h'] * TILE
ORIGIN_PX = np.array([TILES['x'] * TILE, TILES['y'] * TILE], float)


def uv_at(x, n):
    """Metre scene coords -> glTF uv over the imagery mosaic (top-left origin)."""
    lon, lat = unproject.transform(x, n)
    px = (lon + 180) / 360 * N * TILE
    py = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * N * TILE
    return (px - ORIGIN_PX[0]) / MOSAIC_W, (py - ORIGIN_PX[1]) / MOSAIC_H


EAST, WEST = 620, -575
NORTH, SOUTH = 360, -315
SCENE = box(WEST, SOUTH, EAST, NORTH)
imagery = Image.open(source_dir / 'imagery-raw.jpg')
scene = tm.Scene()
stats = {}


def material(image, roughness=0.9, metallic=0.0, double_sided=False,
             alpha=255, name='m'):
    mat = tm.visual.material.PBRMaterial(
        name=name, baseColorFactor=[255, 255, 255, alpha],
        roughnessFactor=roughness, metallicFactor=metallic,
        doubleSided=double_sided, alphaMode='BLEND' if alpha < 255 else 'OPAQUE')
    if image is not None:
        mat.baseColorTexture = image
    return mat


def emit(name, verts, faces, uvs=None, image=None, colors=None,
         roughness=0.9, metallic=0.0, double_sided=False, alpha=255):
    """Verts arrive as glTF coordinates (east, up, -north)."""
    v = np.asarray(verts, float)
    mesh = tm.Trimesh(vertices=v, faces=np.asarray(faces, np.uint32), process=False)
    visual = tm.visual.texture.TextureVisuals(
        uv=np.zeros((len(v), 2)) if uvs is None else np.asarray(uvs, float),
        material=material(image, roughness, metallic, double_sided, alpha, name))
    if image is not None:
        visual.image = image
    mesh.visual = visual
    if colors is not None:
        mesh.visual.vertex_colors = np.broadcast_to(
            np.asarray(colors, np.uint8), (len(v), 3))
    scene.add_geometry(mesh, node_name=name, geom_name=name)
    stats[name] = [len(mesh.faces), mesh.bounds.round(1).tolist()]


def up(x, n, h):
    return np.array([x, h, -n])


# ------------------------------------------------------------------ coastline
coast_segments = []
for i, (tag, p) in ways.items():
    if tag.get('natural') != 'coastline':
        continue
    line = LineString(p)
    if not line.intersects(SCENE.buffer(80)):
        continue
    # The canal mouth east of the resort also has coastline ways; the open
    # sea is only west of the beach shore, so keep the western shore lines.
    if line.bounds[0] > 100:
        continue
    clipped = line.intersection(SCENE.buffer(80))
    geoms = clipped.geoms if hasattr(clipped, 'geoms') else [clipped]
    for g in geoms:
        c = np.array(g.coords)
        coast_segments.append(np.column_stack([c[:-1], c[1:]]))
S = np.vstack(coast_segments)  # (m, 4): x0, n0, x1, n1
swapped = (np.abs(S[:, 3]) < np.abs(S[:, 1])) & (S[:, 1] != S[:, 3])
S[swapped] = S[swapped][:, [2, 3, 0, 1]]
coast_all = LineString(np.vstack([seg[:, :2] for seg in coast_segments]))
prepare(coast_all)


def sea_parity(x, n):
    """Even-odd test against the coastline, ray towards -x."""
    x0, n0, x1, n1 = S[:, 0], S[:, 1], S[:, 2], S[:, 3]
    lo, hi = np.minimum(n0, n1), np.maximum(n0, n1)
    cond = (lo <= n) & (n < hi)
    with np.errstate(divide='ignore', invalid='ignore'):
        xin = np.where(cond, x0 + (n - n0) * (x1 - x0) / np.where(n1 != n0, n1 - n0, 1), np.nan)
    return int(np.nansum(cond & (xin > x))) % 2 == 1


def sea_grid(xs, ns):
    X, Nn = np.meshgrid(xs, ns)
    return np.array([[sea_parity(x, n) for x in xs] for n in ns])


def coast_distance(x, n):
    return distance(coast_all, Point(x, n))


GROUND = 2.35


def ground_height(x, n, detail=True):
    if sea_parity(x, n):
        d = coast_distance(x, n)
        depth = min(9.0, 0.55 * math.sqrt(d) + 0.013 * d)
        ripple = 0
        if detail:
            ripple = (0.16 * math.sin(x * 0.055) * math.sin(n * 0.043)
                      + 0.1 * math.sin(x * 0.11 + 1.7) * math.cos(n * 0.09))
            ripple *= min(d / 40, 1)
        return -depth + ripple
    d = coast_distance(x, n)
    ramp = min(d / 26, 1)
    base = GROUND * ramp ** 0.85
    if detail and d > 40:
        wobble = (0.08 * math.sin(x * 0.021 + 3) + 0.07 * math.cos(n * 0.017 + 1)
                  + 0.05 * math.sin((x + n) * 0.045))
        base += wobble * min((d - 40) / 120, 1)
    return base


# ------------------------------------------------------------------- terrain
step = 4.2
xs = np.arange(WEST, EAST + step, step)
ns = np.arange(SOUTH, NORTH + step, step)
sea = sea_grid(xs, ns)
w = len(xs)
verts, faces, uvs = [], [], []
for j, n in enumerate(ns):
    for i, x in enumerate(xs):
        verts.append(up(x, n, ground_height(x, n)))
        uvs.append(uv_at(x, n))
for j in range(len(ns) - 1):
    for i in range(w - 1):
        a = j * w + i
        faces.extend([(a, a + 1, a + w), (a + 1, a + w + 1, a + w)])
emit('Seven Mile Beach | draped ground', verts, faces, uvs, imagery, roughness=0.96)

# --------------------------------------------------------------- sea surface
sea_v, sea_f, sea_uv = [], [], []
si = 0
sea_index = {}
for j, n in enumerate(ns):
    for i, x in enumerate(xs):
        if sea[j, i]:
            sea_index[(i, j)] = si
            sea_v.append(up(x, n, 0.05))
            depth = -ground_height(x, n, detail=False)
            sea_uv.append((0.5, min(depth / 9, 0.98)))
            si += 1
for j in range(len(ns) - 1):
    for i in range(w - 1):
        if sea[j, i] and sea[j, i + 1] and sea[j + 1, i] and sea[j + 1, i + 1]:
            a, b, c, d = (sea_index[(i, j)], sea_index[(i + 1, j)],
                          sea_index[(i + 1, j + 1)], sea_index[(i, j + 1)])
            sea_f.extend([(a, b, c), (a, c, d)])
emit('Caribbean Sea', sea_v, sea_f, sea_uv, None, roughness=0.05, alpha=64)

# ------------------------------------------------------------------ buildings
LEVEL_DEFAULT = {'hotel': 3, 'apartments': 4, 'commercial': 2, 'retail': 1,
                 'supermarket': 1, 'yes': 2}
M_PER_LEVEL = 3.3


def footprint(i):
    return Polygon(ways[i][1]).buffer(0)


buildings = []
for i, (tag, p) in ways.items():
    if 'building' not in tag:
        continue
    poly = footprint(i)
    if poly.area < 8 or not poly.intersects(SCENE):
        continue
    levels = int(tag['building:levels']) if str(tag.get('building:levels', '')).isdigit() \
        else LEVEL_DEFAULT.get(tag['building'], 2)
    kind = tag['building']
    base = ground_height(*poly.centroid.coords[0], detail=False)
    buildings.append(dict(id=i, poly=poly, levels=levels, kind=kind,
                          base=base, height=base + levels * M_PER_LEVEL,
                          big=kind == 'hotel' and levels >= 5))

# ------------------------------------------------------------------- textures
def tower_texture():
    """One level per tile: cream spandrel, warm glass band, balcony rail."""
    w, h = 512, 256
    img = Image.new('RGB', (w, h), (241, 233, 218))
    band_top, band_bot = int(h * .30), int(h * .72)
    glass = Image.new('RGB', (w, band_bot - band_top))
    gp = glass.load()
    top, bottom = (178, 202, 212), (96, 128, 142)
    for y in range(band_bot - band_top):
        t = y / (band_bot - band_top)
        row = tuple(int(a + (b - a) * t ** 1.6) for a, b in zip(top, bottom))
        for x in range(w):
            gp[x, y] = row
    img.paste(glass, (0, band_top))
    d = ImageDraw.Draw(img)
    for x in (0, w - 5):
        d.rectangle([x, band_top, x + 5, band_bot], fill=(232, 224, 208))
    # balcony rail across the band base
    d.rectangle([0, band_bot - 14, w, band_bot - 10], fill=(246, 244, 238))
    d.rectangle([0, band_bot - 10, w, band_bot - 6], fill=(196, 186, 170))
    d.rectangle([0, band_bot - 6, w, band_bot], fill=(52, 70, 80))
    d.rectangle([0, band_bot, w, h], fill=(241, 233, 218))
    d.rectangle([0, band_bot - 2, w, band_bot], fill=(216, 206, 190))
    d.rectangle([0, 0, w, band_top], fill=(241, 233, 218))
    d.rectangle([0, band_top - 2, w, band_top], fill=(212, 202, 186))
    noise = (np.random.default_rng(5).integers(-6, 7, (h, w, 1))).repeat(3, 2)
    return Image.fromarray(np.clip(np.asarray(img, int) + noise, 0, 255).astype('uint8'))


def villa_texture():
    """Cream stucco with punched windows, white frames and a balcony rail."""
    w, h = 512, 256
    img = Image.new('RGB', (w, h), (236, 229, 213))
    d = ImageDraw.Draw(img)
    for cx in (96, 320):
        d.rectangle([cx - 46, 64, cx + 46, 178], fill=(214, 206, 190))
        d.rectangle([cx - 38, 72, cx + 38, 156], fill=(58, 84, 98))
        d.rectangle([cx - 38, 72, cx + 38, 100], fill=(122, 158, 172))
        d.rectangle([cx - 46, 64, cx + 46, 70], fill=(248, 246, 240))
        d.rectangle([cx - 46, 160, cx + 46, 166], fill=(248, 246, 240))
        for x in range(cx - 38, cx + 38, 19):
            d.rectangle([x, 72, x + 2, 156], fill=(244, 242, 236))
        d.rectangle([cx - 50, 178, cx + 50, 182], fill=(250, 249, 244))
        d.rectangle([cx - 50, 182, cx + 50, 198], fill=(120, 104, 88))
    d.rectangle([0, 240, w, h], fill=(226, 216, 198))
    d.rectangle([0, 0, w, 16], fill=(226, 216, 198))
    noise = (np.random.default_rng(7).integers(-6, 7, (h, w, 1))).repeat(3, 2)
    return Image.fromarray(np.clip(np.asarray(img, int) + noise, 0, 255).astype('uint8'))


def generic_texture():
    w, h = 512, 256
    img = Image.new('RGB', (w, h), (229, 221, 205))
    d = ImageDraw.Draw(img)
    for cx in (128, 384):
        d.rectangle([cx - 34, 88, cx + 34, 160], fill=(240, 240, 238))
        d.rectangle([cx - 28, 94, cx + 28, 154], fill=(64, 88, 100))
    d.rectangle([0, 236, w, h], fill=(210, 200, 184))
    noise = (np.random.default_rng(9).integers(-5, 6, (h, w, 1))).repeat(3, 2)
    return Image.fromarray(np.clip(np.asarray(img, int) + noise, 0, 255).astype('uint8'))


def gradient_texture(stops, height=128):
    img = Image.new('RGB', (4, height))
    px = img.load()
    for y in range(height):
        t = y / (height - 1) * (len(stops) - 1)
        k = min(int(t), len(stops) - 2)
        a, b = stops[k], stops[k + 1]
        f = t - k
        row = tuple(int(a[j] + (b[j] - a[j]) * f) for j in range(3))
        for x in range(4):
            px[x, y] = row
    return img


TEX_TOWER = tower_texture()
TEX_VILLA = villa_texture()
TEX_GENERIC = generic_texture()
TEX_SEA = gradient_texture([(96, 208, 202), (32, 150, 168), (12, 84, 128), (8, 62, 104)])
TEX_POOL = gradient_texture([(150, 226, 232), (70, 186, 210)])

# ------------------------------------------------------------- wall extrusion
wall_groups = {'tower': ([], [], []), 'villa': ([], [], []),
               'generic': ([], [], [])}
roof_verts, roof_faces, roof_uvs = [], [], []
ro = 0


def add_walls(poly, h0, h1, group, tile_w=3.4):
    coords = list(poly.exterior.coords)
    if len(coords) < 4:
        return
    tile_h = max(1, round((h1 - h0) / M_PER_LEVEL))
    lv = wall_groups[group]
    base = len(lv[0])
    u_dist = 0.0
    for (x0, n0), (x1, n1) in zip(coords[:-1], coords[1:]):
        seg = math.hypot(x1 - x0, n1 - n0)
        u0, u1 = u_dist / tile_w, (u_dist + seg) / tile_w
        u_dist += seg
        lv[0].extend([up(x, n, h) for (x, n), h in
                      zip([(x0, n0), (x1, n1), (x1, n1), (x0, n0)],
                          [h0, h0, h1, h1])])
        lv[1].extend([(u0, 0), (u1, 0), (u1, tile_h), (u0, tile_h)])
    m = len(lv[0])
    for k in range(base, m - 4, 4):
        lv[2].extend([(k, k + 1, k + 2), (k, k + 2, k + 3)])


def ccw(pts):
    """Order a triangle CCW in plane coords (x, n) so its glTF normal faces up."""
    (x0, n0), (x1, n1), (x2, n2) = pts
    if (x1 - x0) * (n2 - n0) - (n1 - n0) * (x2 - x0) < 0:
        pts = [pts[0], pts[2], pts[1]]
    return pts


def add_roof(poly, h, shrink=0.30):
    global ro
    p = poly if shrink == 0 else poly.buffer(-shrink)
    if p.area <= 0 or p.geom_type != 'Polygon':
        p = poly
    for tri in constrained_delaunay_triangles(p).geoms:
        pts = ccw(list(tri.exterior.coords)[:3])
        idx = []
        for (x, n) in pts:
            roof_verts.append(up(x, n, h))
            u, v = uv_at(x, n)
            roof_uvs.append((u, v))
            idx.append(ro)
            ro += 1
        roof_faces.append((idx[0], idx[1], idx[2]))


for b in buildings:
    group = 'tower' if b['big'] else ('villa' if b['kind'] in ('hotel', 'apartments')
                                      else 'generic')
    add_walls(b['poly'], b['base'] - 0.8, b['height'] + 0.55, group)
    add_roof(b['poly'], b['height'])

for key, tex in (('tower', TEX_TOWER), ('villa', TEX_VILLA), ('generic', TEX_GENERIC)):
    verts, uvs, faces = wall_groups[key]
    if verts:
        emit(f'Facades | {key}', verts, faces, uvs, tex, roughness=0.5, metallic=0.12)
emit('Roofs and parapets | sampled', roof_verts, roof_faces, roof_uvs, imagery,
     roughness=0.92)

# Roof plant for the towers.
clutter_v, clutter_f = [], []
cv = 0
for b in buildings:
    if not b['big']:
        continue
    for k in range(max(1, int(b['poly'].area / 260))):
        c = np.array(b['poly'].centroid.coords[0])
        span = np.array(b['poly'].bounds) - [c[0], c[1], c[0], c[1]]
        px = c[0] + rng.uniform(-.6, .6) * span[2]
        pn = c[1] + rng.uniform(-.6, .6) * span[3]
        bw, bd = rng.uniform(2.4, 5.2), rng.uniform(2.4, 5.0)
        bh = rng.uniform(1.2, 2.6)
        corners = [(px - bw / 2, pn - bd / 2), (px + bw / 2, pn - bd / 2),
                   (px + bw / 2, pn + bd / 2), (px - bw / 2, pn + bd / 2)]
        bottom, top = b['height'], b['height'] + bh
        quad_b = [up(*p, bottom) for p in corners]
        quad_t = [up(*p, top) for p in corners]
        for a, bb in ((0, 1), (1, 2), (2, 3), (3, 0)):
            clutter_v.extend([quad_b[a], quad_b[bb], quad_t[bb], quad_t[a]])
            clutter_f.extend([(cv, cv + 1, cv + 2), (cv, cv + 2, cv + 3)])
            cv += 4
        clutter_v.extend(quad_t)
        clutter_f.extend([(cv, cv + 1, cv + 2), (cv, cv + 2, cv + 3)])
        cv += 4
if clutter_v:
    emit('Roof plant | towers', clutter_v, clutter_f,
         colors=np.tile((196, 196, 192), (len(clutter_v), 1)), roughness=0.7)

# ---------------------------------------------------------------------- pools
pool_v, pool_f, pool_uv = [], [], []
pv = 0
for i, (tag, p) in ways.items():
    if tag.get('leisure') != 'swimming_pool':
        continue
    poly = footprint(i)
    if poly.area < 12:
        continue
    inner = poly.buffer(-0.45)
    if inner.is_empty or inner.geom_type != 'Polygon':
        continue
    z = ground_height(*poly.centroid.coords[0], detail=False) + 0.42
    for tri in constrained_delaunay_triangles(inner).geoms:
        for (x, n) in ccw(list(tri.exterior.coords)[:3]):
            pool_v.append(up(x, n, z))
            pool_uv.append((0.5, 0.05))
        pool_f.append((pv, pv + 1, pv + 2))
        pv += 3
if pool_v:
    emit('Pools', pool_v, pool_f, pool_uv, TEX_POOL, roughness=0.06, alpha=170)

# ---------------------------------------------------------------------- piers
pier_v, pier_f = [], []
pv = 0
for i, (tag, p) in ways.items():
    if tag.get('man_made') != 'pier':
        continue
    line = LineString(p)
    deck = line.buffer(1.4, quad_segs=2)
    for tri in constrained_delaunay_triangles(deck).geoms:
        for (x, n) in ccw(list(tri.exterior.coords)[:3]):
            pier_v.append(up(x, n, 1.05))
        pier_f.append((pv, pv + 1, pv + 2))
        pv += 3
    for (x, n) in list(line.coords):
        bed = ground_height(x, n)
        pier_v.extend([up(x, n, 1.05), up(x, n, bed)])
        pier_f.append((pv, pv, pv + 1))
        pv += 2
if pier_v:
    emit('Piers', pier_v, pier_f,
         colors=np.tile((146, 112, 78), (len(pier_v), 1)), roughness=0.85)

# ---------------------------------------------------------------------- palms
def palm(seed):
    r = np.random.default_rng(seed)
    height = r.uniform(4.6, 8.6)
    bend = r.uniform(0.5, 1.6)
    bend_dir = r.uniform(0, 2 * math.pi)
    verts, faces, colors = [], [], []
    base = len(verts)
    rings = 9
    for k in range(rings + 1):
        t = k / rings
        bow = bend * math.sin(t * math.pi * 0.62)
        cxn = (math.cos(bend_dir) * bow, math.sin(bend_dir) * bow)
        radius = 0.16 * (1 - t) ** 0.8 + 0.055
        for a in range(5):
            ang = a / 5 * 2 * math.pi
            verts.append([cxn[0] + math.cos(ang) * radius, t * height,
                          cxn[1] + math.sin(ang) * radius])
        colors.extend([np.clip(np.array([132, 116, 90]) * r.uniform(.82, 1.15),
                               0, 255)] * 5)
    for k in range(rings):
        for a in range(5):
            b = (a + 1) % 5
            q0 = base + k * 5 + a
            q1 = base + k * 5 + b
            faces.extend([(q0, q1, q0 + 5), (q1, q1 + 5, q0 + 5)])
    fronds = int(r.integers(8, 13))
    for f in range(fronds):
        yaw = f / fronds * 2 * math.pi + r.uniform(-.2, .2)
        droop = r.uniform(1.35, 1.95)
        length = r.uniform(1.9, 2.7)
        segs = 6
        fbase = len(verts)
        col = np.array([62, 122, 48]) * r.uniform(.75, 1.15)
        cx = math.cos(bend_dir) * bend * math.sin(math.pi * .62)
        cz = math.sin(bend_dir) * bend * math.sin(math.pi * .62)
        for s in range(segs + 1):
            t = s / segs
            along = t * length
            drop = droop * t * t
            tipx = cx + math.cos(yaw) * along
            tipn = cz + math.sin(yaw) * along
            width = .3 * (1 - t) ** .7 + .015
            lo = [tipx + math.cos(yaw + math.pi / 2) * width, height - drop,
                  tipn + math.sin(yaw + math.pi / 2) * width]
            hi = [tipx - math.cos(yaw + math.pi / 2) * width, height - drop,
                  tipn - math.sin(yaw + math.pi / 2) * width]
            verts.extend([lo, hi])
            colors.extend([np.clip(col * r.uniform(.85, 1.1), 0, 255)] * 2)
        for s in range(segs):
            q = fbase + s * 2
            faces.extend([(q, q + 1, q + 2), (q + 1, q + 3, q + 2)])
    return np.array(verts, float), np.array(faces), np.array(colors, np.uint8)


palm_v, palm_f, palm_c = [], [], []
pcount = 0


def place_palm(x, n, h):
    global pcount
    verts, faces, colors = palm(900 + pcount)
    pcount += 1
    base = len(palm_v)
    verts[:, 0] += x
    verts[:, 1] += h
    verts[:, 2] += -n
    palm_v.extend(verts.tolist())
    palm_f.extend((np.asarray(faces) + base).tolist())
    palm_c.extend(colors.tolist())


occupied = union_all([b['poly'].buffer(3.2) for b in buildings] +
                     [footprint(i) for i, (t, p) in ways.items()
                      if t.get('leisure') == 'swimming_pool'])
for t in np.linspace(0.02, 0.98, 46):
    pt = coast_all.interpolate(t, normalized=True)
    if rng.random() < 0.22:
        continue
    x, n = pt.x + rng.uniform(8, 24), pt.y
    if sea_parity(x, n) or contains_xy(occupied, x, n) or not SCENE.contains(Point(x, n)):
        continue
    place_palm(x, n, ground_height(x, n, False) - 0.12)

for i, (tag, p) in ways.items():
    if tag.get('leisure') == 'swimming_pool':
        c = np.array(footprint(i).centroid.coords[0])
        for k in range(9):
            x, n = c[0] + rng.uniform(-16, 16), c[1] + rng.uniform(-14, 14)
            if not contains_xy(occupied, x, n) and SCENE.contains(Point(x, n)) \
                    and not sea_parity(x, n):
                place_palm(x, n, ground_height(x, n, False))
    if tag.get('name') == 'Ritz Carlton Drive' and tag.get('highway'):
        pts = ways[i][1]
        for k in range(0, len(pts) - 1, 3):
            mid = (pts[k] + pts[k + 1]) / 2
            for offset in (-7.5, 7.5):
                x, n = mid[0] + offset, mid[1]
                if not contains_xy(occupied, x, n) and SCENE.contains(Point(x, n)) \
                        and not sea_parity(x, n):
                    place_palm(x, n, ground_height(x, n, False))

if palm_v:
    emit('Palms and gardens', palm_v, palm_f,
         colors=np.array(palm_c, np.uint8), roughness=0.85, double_sided=True)

# --------------------------------------------------------------------- export
glb = tm.exchange.gltf.export_glb(scene)
(out / 'ritz-carlton-grand-cayman.glb').write_bytes(glb)
(out / 'ritz-carlton-grand-cayman.glb.gz').write_bytes(
    gzip.compress(glb, compresslevel=5, mtime=0))
(out / 'imagery.jpg').write_bytes((source_dir / 'imagery-raw.jpg').read_bytes())
print(json.dumps({k: v[0] for k, v in stats.items()}, indent=1))
print('glb bytes', len(glb))
