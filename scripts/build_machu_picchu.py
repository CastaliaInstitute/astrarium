"""Build mapped masonry, supplied destination surfaces directory. Requires
rasterio, numpy, trimesh, pillow and gltfpack. Plan © OpenStreetMap contributors,
ODbL. Heights and stone colours are interpretive. Copernicus GLO-30 terrain.
"""

from pathlib import Path
import base64, math, sys, json, urllib.request
import xml.etree.ElementTree as ET
import numpy as np
import rasterio
from rasterio.windows import Window
from build_heritage_monuments import Site

out = Path(sys.argv[1])
plan = Path("/tmp/machu.osm")
if not plan.exists():
    urllib.request.urlretrieve(
        "https://api.openstreetmap.org/api/0.6/map?bbox=-72.5485,-13.166,-72.5424,-13.160",
        plan,
    )
tile = "Copernicus_DSM_COG_10_S14_00_W073_00_DEM"
path = Path("/tmp/S14_00_W073.tif")
if not path.exists():
    urllib.request.urlretrieve(
        f"https://copernicus-dem-30m.s3.amazonaws.com/{tile}/{tile}.tif", path
    )
lat, lon = -13.1635, -72.5445
dx = 111195 * math.cos(math.radians(lat))
with rasterio.open(path) as d:
    i, j = d.index(lon, lat)
    grid = d.read(1, window=Window(j - 22, i - 22, 45, 45), masked=True)
    assert not grid.mask.any() and grid.min() > 0
    west, south = d.xy(i + 22, j - 22)
    grid = grid.data[::-1].astype("<f4")


def elevation(x, z):
    c = (lon + x / dx - west) * 3600
    r = (lat - z / 111195 - south) * 3600
    u, v = int(c), int(r)
    a, b = c - u, r - v
    return float(
        np.array([1 - b, b]) @ grid[v : v + 2, u : u + 2] @ np.array([1 - a, a])
    )


t = ET.parse(plan)
nodes = {
    n.get("id"): (
        (float(n.get("lon")) - lon) * dx,
        (lat - float(n.get("lat"))) * 111195,
    )
    for n in t.findall("node")
}
s = Site()
rng = np.random.default_rng(274)
ways = {}
seen = set()
for way in t.findall("way"):
    tags = {a.get("k"): a.get("v") for a in way.findall("tag")}
    kind = tags.get("barrier") or tags.get("building")
    if kind not in ("ruins", "wall", "retaining_wall"):
        continue
    refs = [a.get("ref") for a in way.findall("nd")]
    points = [nodes[n] for n in refs]
    ways[way.get("id")] = [kind, points]
    terrace = kind == "retaining_wall"
    width = 0.64 if terrace else 0.78
    height = rng.uniform(0.85, 1.45) if terrace else rng.uniform(2.1, 3.7)
    for A, B in zip(refs, refs[1:]):
        key = tuple(sorted((A, B)))
        if key in seen:
            continue
        seen.add(key)
        x, z = nodes[A]
        X, Z = nodes[B]
        L = math.hypot(X - x, Z - z)
        if L < 0.08:
            continue
        pieces = math.ceil(L / 1.15)
        a = math.atan2(z - Z, X - x)
        # Short level runs with buried footings instead of a single flat site pad.
        for k in range(pieces):
            f = (k + 0.5) / pieces
            u = x + f * (X - x)
            v = z + f * (Z - z)
            y = elevation(u, v)
            h = height + rng.uniform(-0.08, 0.08)
            top = round((y + h) * 4) / 4
            color = rng.choice(
                ["716852", "766d55", "796d58"]
                if terrace
                else ["918678", "9b9285", "928c80"]
            )

            def block(w, Y, H, c):
                s.block(
                    a,
                    u * math.cos(a) - v * math.sin(a),
                    u * math.sin(a) + v * math.cos(a),
                    Y,
                    L / pieces + 0.025,
                    w,
                    H,
                    c,
                )

            block(width, y - 4, top - y + 4, color)
            block(width + 0.045, top, 0.14, "978972" if terrace else "b0a796")
print(len(ways), "mapped features")
pts = np.array(s.v)
X, Y, Z = (pts.max(0) + pts.min(0)) / 2
s.export("machu-274", False)
# A local planar shadow mask, projected onto the actual terrain in the shader.
from PIL import Image, ImageDraw, ImageFilter

mask = Image.new("L", (2048, 2048))
draw = ImageDraw.Draw(mask)
for kind, points in ways.values():
    path = [(round((u - X) * 5 + 1024), round((v - Z) * 5 + 1024)) for u, v in points]
    draw.line(
        path, fill=215, width=7 if kind == "retaining_wall" else 11, joint="curve"
    )
mask.filter(ImageFilter.GaussianBlur(3)).save(out / "machu-contact.png")
anchor = dict(
    lat=lat - Z / 111195,
    lon=lon + X / dx,
    elevationMetres=Y,
    basis="OpenStreetMap ruin footprints and walls · approximate elevation",
    surveyGround=True,
    contactMap="surfaces/machu-contact.png",
    elevationGrid=dict(
        url="data:application/octet-stream;base64,"
        + base64.b64encode(grid.tobytes()).decode(),
        width=45,
        height=45,
        west=west,
        south=south,
        lonStep=1 / 3600,
        latStep=1 / 3600,
        blendCells=10,
    ),
)
(out / "machu.js").write_text(
    "export const machu = " + json.dumps(anchor, indent=2) + ";\n"
)
(out / "machu-plan.json").write_text(
    json.dumps(
        dict(
            credit="© OpenStreetMap contributors, ODbL https://www.openstreetmap.org/copyright",
            origin=[lat, lon],
            axes="east and south, metres",
            ways=ways,
        ),
        separators=(",", ":"),
    )
)
