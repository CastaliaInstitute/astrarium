# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy","trimesh>=4.10","manifold3d>=3.3","scipy","networkx","shapely"]
# ///
"""Tabletop cutaway for the full-size flat print-in-place puppet kit. Dimensions in mm."""

from pathlib import Path
import json
import math
import numpy as np
import trimesh as tm
from manifold3d import Manifold as M, CrossSection as C, Mesh
from itertools import combinations

root = Path("artifacts/nautilus-model")
out = root / "cabin"
out.mkdir(exist_ok=True)
crew = Path("artifacts/marionettes/print-in-place")


def box(x, y, w, d, z, h):
    return M.cube((w, d, h)).translate((x - w / 2, y - d / 2, z))


def oval(x, y, w, d):
    return C.circle(1, 112).scale((w, d)).translate((x, y))


def plate(profile, z, h):
    return profile.extrude(h).translate((0, 0, z))


def rounded(x, y, w, d, r, z, h):
    return plate(
        C.square((w - 2 * r, d - 2 * r), center=True).offset(r).translate((x, y)), z, h
    )


def bead(x, y, z, r):
    return M.sphere(r, 16).translate((x, y, z))


def shape(obj):
    a = obj.to_mesh()
    return tm.Trimesh(a.vert_properties[:, :3], a.tri_verts)


def convert(tri):
    return M(Mesh(tri.vertices.astype("float32"), tri.faces.astype("uint32")))


def hull(w, d):
    return C.batch_hull([oval(-57, 0, w - 16, d), oval(68, 0, w, d)])


# Gold rolled rim and a lower glazed screen around an open deck.
skin = hull(175, 158)
outer = hull(172, 155)
inside = hull(167, 150)
body = plate(skin, 0, 4.2) + plate(outer - inside, 3.9, 21.1)
body += plate(hull(174, 157) - inside, 18, 4)
body += plate(hull(173, 156) - inside, 24.8, 3.2)
screen = hull(163, 146) - hull(159, 142)
body += plate(screen, 3.8, 55.2) ^ box(194, 0, 120, 300, 0, 70)
body += plate(hull(164, 147) - hull(158, 141), 56, 4) ^ box(194, 0, 120, 300, 0, 70)
for y in [-84, 0, 84]:
    x = 68 + 161 * math.sqrt(1 - (y / 144) ** 2)
    body += rounded(x, y, 9, 8, 2, 3.8, 57)
for s in [-1, 1]:
    # Engine nacelles with raised intake vanes and swept fins.
    pod = oval(-254, 122 * s, 65, 36)
    web = C.batch_hull([oval(-226, 111 * s, 30, 25), oval(-141, 59 * s, 40, 62)])
    body += plate(web + pod, 0, 4.2)
    body += plate(pod, 4, 11) + plate(oval(-254, 122 * s, 62, 33), 14.8, 6)
    body += plate(oval(-254, 122 * s, 55, 29), 20.6, 5)
    body += plate(oval(-254, 122 * s, 53, 27), 25.4, 4)
    body += plate(oval(-254, 122 * s, 48, 23), 29.2, 4)
    fin = C([[(-299, 32), (-238, 32), (-281, 84), (-304, 93), (-310, 88)]]).extrude(8)
    body += fin.rotate((90, 0, 0)).translate((0, 122 * s + 4, 0))
    for k in range(-2, 3):
        body += box(-215, 122 * s + 6 * k, 11, 2, 25, 9)
    # Low side channels for the dogs, with their paws down.
    for y in [135, 146]:
        for x in [-33, 27]:
            body += rounded(x, s * y, 31, 3, 1, 4, 51)
    # Lamps on the front of the ship.
    x = 68 + 171 * math.sqrt(1 - (76 / 155) ** 2)
    body += M.cylinder(25, 11, 10, 48).translate((x - 4, 76 * s, 0))
    body += M.sphere(10, 36).scale((1, 1, 0.62)).translate((x - 4, 76 * s, 24))
    for a in np.linspace(0.12, math.pi - 0.12, 26):
        x = 68 + 172 * math.cos(a) if a < math.pi / 2 else -57 + 156 * math.cos(a)
        y = s * 155 * math.sin(a)
        if abs(x + 166) > 4:
            body += bead(x, y, 26, 2.45)
# Slotted seats. Flat legs hang either side of the central saddle.
rows = [(-72, 13), (72, 0)]


def seat(x, y, extra):
    bottom = 4
    rest = 47 + extra
    seat = rounded(x - 6.6, y, 4, 66, 1.7, bottom, rest + 53 - bottom)
    seat += rounded(x + 6.6, y, 4, 46, 1.7, bottom, rest + 16 - bottom)
    seat += box(x, y, 11, 2.4, bottom, rest - bottom)
    # Outer edges guide the hips without trapping the shoulder swivels.
    for side in [-1, 1]:
        seat += rounded(x - 11, y + side * 23, 11, 6, 2, bottom, rest + 28 - bottom)
    return seat


for x, rise in rows:
    for s in [-1, 1]:
        body += seat(x, 65 * s, rise)
# Pilot consoles stay forward of the puppets' vertical insertion paths.
for s in (-1, 1):
    cy = s * 65
    body += rounded(116, cy, 12, 66, 4, 4, 67)
    body += rounded(116, cy, 15, 70, 4, 68, 6)
    for j in range(-2, 3):
        body += M.cylinder(3, 3, 2.4, 20).translate((113, cy + 10 * j, 74))
    body += rounded(116, cy, 6, 40, 2, 73, 18)
    body += rounded(112, cy, 3.2, 34, 1, 74, 15)
    # Front edge of the seat pad in front of the central guide.
    for x, rise in rows:
        body += rounded(x + 13, cy, 13, 45, 3, 4, 41 + rise)
        body += rounded(x + 13, cy, 16, 48, 3, 43 + rise, 5)
# Bridge for the dragonfly, clear of the flapping wing roots.
for s in [-1, 1]:
    body += box(-139, 5 * s, 40, 5.8, 4, 123)
    body += box(-139, 14 * s, 6, 2.6, 4, 126)
    body += box(-139, 10 * s, 4, 10, 4, 114)
# Rails beneath the centreline for the keel.
for x in (-24, 29):
    body += box(x, 0, 3, 112, 4, 5)
print("Shell", body.bounding_box(), len(body.decompose()), flush=True)
# Split along the spine and three cross seams. Tab profiles widen 4 mm
# per side. The mating openings have independent in-plane allowance.
gap = 0.32


def tab(x, y, angle=0):
    return (
        C([[-2, -8], [0, -8], [9, -12], [10, -11], [10, 11], [9, 12], [0, 8], [-2, 8]])
        .rotate(angle)
        .translate((x, y))
    )


seams = [-166, -12, 139]
joins = [-192, -112, 107, 178]


def splitter(x, inset):
    mask = C.square((x + 400, 500)).translate((-400, -250))
    for s in [-1, 1]:
        mask += tab(x, 65 * s)
    return mask.offset(inset)


def spine(inset):
    mask = C.square((800, 250)).translate((-400, -250))
    for x in joins:
        mask += tab(x, 0, 90)
    return mask.offset(inset)


pieces = {}
table = {}
for i in range(4):
    for s in [-1, 1]:
        mask = C.square((800, 500), center=True)
        if i:
            mask -= splitter(seams[i - 1], gap / 2)
        if i < 3:
            mask = mask ^ splitter(seams[i], -gap / 2)
        if s == 1:
            mask -= spine(gap / 2)
        else:
            mask = mask ^ spine(-gap / 2)
        key = "ABCD"[i] + ("1" if s < 0 else "2")
        solid = body ^ plate(mask, -1, 180)
        mesh = shape(solid)
        print(
            key,
            mesh.extents.round(1),
            mesh.is_volume,
            len(solid.decompose()),
            flush=True,
        )
        pieces[key] = solid
        delta = np.array([90, 90, 0]) - np.r_[mesh.bounds.mean(axis=0)[:2], 0]
        table[key] = dict(offset=(-delta).tolist(), size=mesh.extents.round(3).tolist())
        mesh.apply_translation(delta).export(out / (key + ".stl"))
# Put each existing printable object in the open cabin, facing forward.
# Derive each local origin from a known control bore on its original plate.
rig = json.loads((crew / "geometry.json").read_text())
places = {}


def put(actor, pos, transform, ref):
    tri = tm.load(crew / (actor + ".stl"))
    c = rig[actor]["controls"][0]
    off = np.array([c[0] - ref[0], c[1] - ref[1], ref[2]])
    trans = np.eye(4)
    trans[:3, :3] = transform
    trans[:3, 3] = np.array(pos) - np.array(transform) @ off
    tri.apply_transform(trans)
    obj = convert(tri)
    print(
        "passenger",
        actor,
        "limits",
        tri.bounds.round(1).tolist(),
        "overlap",
        round((obj ^ body).volume(), 4),
        "gap",
        round(obj.min_gap(body, 3), 4),
        flush=True,
    )
    for other, earlier in places.items():
        if obj.min_gap(earlier, 4) < 0.5:
            print("TOO CLOSE", actor, other)
    places[actor] = obj
    table[actor] = dict(matrix=trans.tolist(), bounds=tri.bounds.tolist())


for actor, x, y, rise in [
    ("bruno", 72, -65, 0),
    ("pip", 72, 65, 0),
    ("mimo", -72, -65, 13),
    ("mar", -72, 65, 13),
]:
    put(actor, (x, y, 75 + rise), [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [-22, 66, 3.3])
for actor, s in [("sand", -1), ("pied", 1)]:
    put(actor, (0, s * 140.5, 59.7), [[-s, 0, 0], [0, 0, s], [0, 1, 0]], [-22, 10, 3.3])
put("lula", (-139, 0, 127), [[0, 1, 0], [-1, 0, 0], [0, 0, 1]], [0, 43, 0])

(out / "layout.json").write_text(json.dumps(table, indent=2))
# Occupancy checks from actual puppet meshes. Keep all the other puppets
# installed while each one is lowered. Raised by millimetre increments.
for a, b in combinations(pieces, 2):
    assert pieces[a].min_gap(pieces[b], 1) > 0.30, (a, b)
for k, obj in pieces.items():
    tri = tm.load(out / (k + ".stl"))
    assert tri.is_volume and len(tri.split()) == 1 and tri.bounds[0, 2] == 0
    assert tri.bounds[0, :2].min() > 4 and tri.bounds[1, :2].max() < 176
for actor, passenger in places.items():
    others = [p for n, p in places.items() if n != actor]
    assert (passenger ^ body).volume() < 0.001
    assert all(passenger.min_gap(o, 2) > 0.5 for o in others)
    for dz in range(1, 182):
        lifted = passenger.translate((0, 0, dz))
        assert lifted.min_gap(body, 1) > 0.12, (actor, dz, "hull")
        assert all(lifted.min_gap(o, 1) > 0.5 for o in others), (actor, dz, "neighbour")
    print("Clear insertion", actor, flush=True)
# A seat and the tab interface let a builder try the fit before a full build.
# Keep the saddle at full height so the puppet can be test seated.
test = (body ^ box(72, 65, 20, 30, 0, 58)).translate((18, 25, 0))
for name in ["pip", "bruno", "mar", "mimo"]:
    shift = (
        90 - (72 if name in ["pip", "bruno"] else -72),
        90 - (65 if name in ["pip", "mar"] else -65),
        0 if name in ["pip", "bruno"] else -13,
    )
    assert (places[name].translate(shift) ^ test).volume() < 0.001
# Reuse a real mating pair from the centre partition.
test += (pieces["B2"] ^ box(-26, 65, 28, 42, -1, 10)).translate((66, 20, 0))
test += (pieces["C2"] ^ box(3, 65, 31, 42, -1, 10)).translate((135, 20, 0))
testmesh = shape(test)
assert testmesh.is_volume and len(testmesh.split()) == 3
testmesh.export(out / "seat-test.stl")
# Export the physical arrangement in metres with a suggested paint finish.
scene = tm.Scene()


def add(key, m, col):
    m.visual.vertex_colors = np.array(
        [list(bytes.fromhex(k)) + [255] for k in col], dtype=np.uint8
    )
    m.apply_transform(
        np.array([[0.001, 0, 0, 0], [0, 0, 0.001, 0], [0, -0.001, 0, 0], [0, 0, 0, 1]])
    )
    scene.add_geometry(m, node_name=key, geom_name=key)


for key, solid in pieces.items():
    mesh = shape(solid)
    cols = []
    for x, y, z in mesh.vertices:
        color = "d99a31"
        if z < 5:
            color = "9e5f2c"
        if abs(y) > 131 and z > 29:
            color = "237b7e"
        if x > 131 and z <= 56 and ((x - 68) / 161) ** 2 + (y / 144) ** 2 < 1.06:
            color = "16858c"
        if -101 < x < 96 and z > 8 and abs(y) < 128:
            color = "1a7471" if z < 86 else "d49648"
        if x < -225 and z > 34:
            color = "984b24"
        if 102 < x < 126 and z > 12:
            color = "1f4348" if z < 73 or z > 78 else "be762d"
        if 108 < x < 114 and z >= 78:
            color = "41d6c8"
        if (
            z > 7
            and abs(y) < 110
            and (abs(x - 85) < 8.2 or abs(x + 59) < 8.2)
            and z < 63
        ):
            color = "a74b27"
        if 190 < x < 224 and 64 < abs(y) < 88 and z > 23:
            color = "ffedaf"
        cols.append(color)
    add(key, mesh, cols)
for key, obj in places.items():
    mesh = shape(obj)
    cols = []
    inv = np.linalg.inv(np.array(table[key]["matrix"]))
    for x, y, z in mesh.vertices:
        _, _, w, _ = inv @ [x, y, z, 1]

        if key == "lula":
            color = "147972" if abs(y) < 23 else ("a4dcde" if w < 2.5 else "388d98")
        elif key in ["pied", "sand"]:
            color = "bd793d" if key == "sand" else "433a37"
            if w > 4.1:
                color = "533024" if key == "sand" else "f1e6ce"
        else:
            dy = z - (88 if x < 0 else 75)
            color = {
                "pip": "f7dfb9",
                "bruno": "9e502a",
                "mar": "b66c44",
                "mimo": "f5aa39",
            }[key]
            if -28 < dy < 28:
                color = {
                    "pip": "215574",
                    "mimo": "ca592a",
                    "bruno": "165d56",
                    "mar": "167974",
                }[key]
            if key == "mar" and dy >= 71:
                color = "e8b45d"
            if w > 4.3:
                color = "472416" if dy > 30 else "ecaa57"
                if dy > 77:
                    color = "c06f44"
            if key == "mimo" and dy > 31:
                color = "f5aa39"
                if dy > 81:
                    color = "df5b37"
                elif dy > 76 or w > 4.1 and dy > 43:
                    color = "155557"
        cols.append(color)
    add(key, mesh, cols)

# Thin paint overlays on the visor in the display GLB only.
for side in (-1, 1):
    pupil = shape(rounded(0, 0, 6, 10, 2.95, 5.21, .04))
    cx, cy = rig["mimo"]["controls"][0]
    pupil.apply_translation([cx + 22 + side * 11, cy - 7, 0])
    pupil.apply_transform(np.array(table["mimo"]["matrix"]))
    add(f"mimo-eye-{side}", pupil, ["fff6cd"] * len(pupil.vertices))
scene.export(root / "crew.glb")
