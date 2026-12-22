# /// script
# dependencies = ["trimesh>=4.10","manifold3d","shapely>=2","scipy","networkx","rectpack","reportlab"]
# ///
"""Export the same silhouettes as the full-size paper kit for 180 mm beds."""

from pathlib import Path
import json
import math
import numpy as np
import trimesh as tm
from shapely import Polygon, Point, box
from shapely.affinity import rotate, translate
from rectpack import newPacker
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor

root = Path("artifacts/marionettes")
out = root / "filament-cast"
for folder in ["plates", "parts", "source"]:
    (out / folder).mkdir(exist_ok=True, parents=True)
guide = Canvas(str(out / "Joint-map.pdf"), pagesize=(210 * mm, 279 * mm))
guide.setTitle("Astrarium | Filament cast | Assembly maps")
guide.setAuthor("Astrarium")
actors = ["pip", "bruno", "mimo", "mar", "lula", "sand", "pied"]
audit = {}


def print_label(x, y, s, size=10, c="#163f41"):
    guide.setFont("Helvetica", size / mm)
    guide.setFillColor(HexColor(c))
    assert x + guide.stringWidth(s, "Helvetica", size / mm) < 201, s
    guide.drawString(x, y, s)


def mesh(shape):
    return tm.creation.extrude_polygon(shape, 1.8, engine="manifold")


def check(path, n, holes):
    obj = tm.load(path)
    assert (
        obj.is_volume
        and obj.is_winding_consistent
        and obj.is_watertight
        and len(obj.split()) == n
    ), path
    assert obj.euler_number == 2 * (n - holes), path
    assert obj.bounds[0, 2] == 0 and abs(obj.extents[2] - 1.8) < 0.001
    assert max(obj.extents[:2]) <= 171, path
    return round(obj.volume / 1000, 2)


def control(actor, p, outline):
    key = p["name"]
    if key == "body":
        ys = [-6, 6] if actor in ["sand", "pied"] else [-11, 11]
        return [(x, y) for x in [-4, 4] for y in ys]
    if key.endswith("paw"):
        return [(0, outline.bounds[1] * 0.7)]
    if actor == "lula":
        return [(outline.centroid.x, outline.centroid.y)]
    if key == "ear":
        return [(outline.centroid.x, outline.centroid.y)]
    if key == "tail":
        return [tuple(outline.representative_point().coords[0])]
    if key == "leg-1":
        return [tuple(outline.representative_point().coords[0])]
    return []


def map_page(actor, parts, files):
    guide.scale(mm, mm)
    print_label(
        13,
        262,
        "ASTRARIUM     /     ADULT WORKSHOP                                          ROD PUPPETS",
        10,
        "#934724",
    )
    print_label(
        13, 246, {"sand": "Sandy dog", "pied": "Pied dog"}.get(actor, actor.title()), 22
    )
    print_label(
        13,
        236,
        f"{len(parts)} pieces   /   {len(parts) - 1} thread pivots   /   {len(files)} plates   /   Assembled front view",
    )
    shapes = [translate(p["shape"], *p["offset"]) for p in parts]
    bounds = np.array([p.bounds for p in shapes])
    low = bounds[:, :2].min(axis=0)
    high = bounds[:, 2:].max(axis=0)
    centre = (low + high) / 2
    zoom = min(154 / (high[0] - low[0]), 134 / (high[1] - low[1]))

    def screen(x, y):
        return (np.array((x, y)) - centre) * zoom + [105, 159]

    for i in sorted(range(len(parts)), key=lambda i: parts[i]["layer"]):
        part = parts[i]
        outline = guide.beginPath()
        for j, pt in enumerate(shapes[i].exterior.coords):
            (outline.moveTo if j == 0 else outline.lineTo)(*screen(*pt))
        outline.close()
        guide.setFillColor(
            HexColor(["#f7e7c6", "#b8d7c9", "#ebc386"][int(part["layer"]) % 3])
        )
        guide.setStrokeColor(HexColor("#24494a"))
        guide.setLineWidth(0.35)
        guide.drawPath(outline, fill=1, stroke=1)
    for p in parts:
        for x, y, i in p["pivots"]:
            u, v = screen(x + p["offset"][0], y + p["offset"][1])
            guide.setFillColor(HexColor("#194c52"))
            guide.circle(u, v, 2.8, stroke=0, fill=1)
            print_label(u - (1.4 if i > 9 else 0.74), v - 0.95, str(i), 7.6, "#ffffff")
        for x, y in p["ties"]:
            u, v = screen(x + p["offset"][0], y + p["offset"][1])
            guide.setFillColor(HexColor("#c53f1e"))
            guide.circle(u, v, 1.1, stroke=0, fill=1)
    print_label(
        13,
        82,
        "Dark numbers pair pivot holes. Orange dots are separate attachment holes for control sticks.",
        9,
    )
    for i, p in enumerate(parts[1:]):
        print_label(
            13 + 94 * (i // 5),
            73 - 5.8 * (i % 5),
            f"{i + 1}    {p['name']}  /  {p['parent']}",
            9,
        )
    print_label(13, 39, "Plate order     " + "   /   ".join(files), 9)
    print_label(
        13,
        30,
        "Match piece names to the file index. Left and right in filenames refer to the digital rig.",
        9,
    )
    print_label(
        13,
        23,
        "Keep the rod behind the body. Secure each joint loosely and check it turns before adding the next.",
        9,
    )
    print_label(
        13,
        16,
        "Use the colour PDF as a painting reference. This assembly diagram is reduced to fit the page.",
        9,
    )
    guide.showPage()


for actor in actors:
    parts = json.loads((root / "rod-art" / f"{actor}-profiles.json").read_text())
    pack = newPacker(rotation=False)
    axes = {}
    for i, p in enumerate(parts):
        outline = Polygon(p["profile"])
        p["ties"] = control(actor, p, outline)
        for x, y, n in p["pivots"]:
            axis = np.array([x, y]) + p["offset"]
            if n in axes:
                assert np.allclose(axis, axes[n])
            axes[n] = axis
        points = [(x, y, 1.2) for x, y, _ in p["pivots"]] + [
            (x, y, 1.0) for x, y in p["ties"]
        ]
        shape = outline
        for x, y, r in points:
            assert shape.contains(Point(x, y).buffer(r + 1.6)), (actor, p["name"], x, y)
            shape = shape.difference(Point(x, y).buffer(r, quad_segs=12))
        assert shape.buffer(-0.86).geom_type == "Polygon", (
            actor,
            p["name"],
            "thin bridge",
        )
        p["shape"] = shape
        p["holes"] = len(points)
        name = actor + "-" + p["name"]
        code = (
            "// Flat on bed. Dimensions in mm.\nthickness=1.8;\npivot=2.4;\ntie=2.0;\n$fn=48;\nlinear_extrude(thickness) difference(){\npolygon("
            + json.dumps(np.round(p["profile"], 4).tolist())
            + ");\n"
        )
        for x, y, r in points:
            code += f"translate([{x:.4f},{y:.4f}])circle(d={'pivot' if r == 1.2 else 'tie'});\n"
        (out / "source" / (name + ".scad")).write_text(code + "}\n")
        w, h = shape.bounds[2] - shape.bounds[0], shape.bounds[3] - shape.bounds[1]
        if max(w, h) > 169:
            shape = min(
                [rotate(shape, d) for d in range(0, 180, 2)],
                key=lambda g: max(g.bounds[2] - g.bounds[0], g.bounds[3] - g.bounds[1]),
            )
        shape = translate(shape, -shape.bounds[0], -shape.bounds[1])
        p["bed"] = shape
        path = out / "parts" / (name + ".stl")
        mesh(shape).export(path)
        check(path, 1, len(points))
        pack.add_rect(*(math.ceil(q) + 4 for q in shape.bounds[2:]), rid=i)
    pack.add_bin(174, 174, count=8)
    pack.pack()
    pack.validate_packing()
    assert len(pack.rect_list()) == len(parts), actor
    names = []
    for j, page in enumerate(pack):
        name = f"{actor}-{j + 1}"
        names.append(name)
        items = []
        bores = 0
        manifest = {}
        centers = []
        for rect in page:
            p = parts[rect.rid]
            q = translate(p["bed"], rect.x + 5, rect.y + 5)
            assert box(4, 4, 176, 176).contains(q)
            items.append(mesh(q))
            for ring in q.interiors:
                circ = Polygon(ring)
                assert circ.area < 5
                centers.append(
                    [*circ.centroid.coords[0], round(math.sqrt(circ.area / math.pi), 1)]
                )
            manifest[p["name"]] = np.round(q.bounds, 2).tolist()
            bores += p["holes"]
        path = out / "plates" / (name + ".stl")
        tm.util.concatenate(items).export(path)
        vol = check(path, len(items), bores)
        audit[name] = dict(parts=manifest, holes=bores, centres=centers, volume_cm3=vol)
    print(actor, len(names))
    map_page(actor, parts, names)
guide.save()
# A working wrist and a pair of attachment points for the main rod.
pieces = []
centers = []
manifest = {}
for name, x in [("left-upper", 25), ("left-paw", 55), ("ties", 88)]:
    if name == "ties":
        q = box(0, 0, 22, 40)
        for u in [7, 15]:
            for v in [9, 31]:
                q = q.difference(Point(u, v).buffer(1, quad_segs=12))
        pieces.append(mesh(q).apply_translation([x, 22, 0]))
    else:
        obj = tm.load(out / "parts" / ("pip-" + name + ".stl"))
        pieces.append(obj.apply_translation([x, 22, 0]))
    item = pieces[-1]
    manifest[name] = item.bounds[:, :2].flatten().tolist()
    for ring in item.section([0, 0, 1], [0, 0, 0.8]).discrete:
        circle = Polygon(ring[:, :2])
        if circle.area < 5:
            centers.append(
                [*circle.centroid.coords[0], round(math.sqrt(circle.area / math.pi), 1)]
            )
assert len(centers) == 8
sample = out / "plates/test.stl"
tm.util.concatenate(pieces).export(sample)
audit["test"] = dict(
    parts=manifest, holes=8, centres=centers, volume_cm3=check(sample, 3, 8)
)
(out / "inventory.json").write_text(json.dumps(audit, indent=2))
