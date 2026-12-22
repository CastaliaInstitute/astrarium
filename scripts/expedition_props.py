# /// script
# dependencies=["shapely>=2","trimesh>=4.10","manifold3d","networkx","scipy","reportlab","ezdxf"]
# ///
"""Removable hand props for the full size rod cast."""

import xml.etree.ElementTree as ET
import json
import zipfile
import math
from shapely import Polygon, Point, LineString, box, union_all
from shapely.affinity import scale, translate, rotate
import trimesh as tm
import ezdxf
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor
from check_rod_motion import art, pose

root = art.parent
out = root / "props"
out.mkdir(exist_ok=True)
pdf = Canvas(str(out / "Props.pdf"), pagesize=(210 * mm, 279 * mm))
pdf.setTitle("Nautilus | Expedition props")
pdf.scale(mm, mm)


def label(x, y, s, n=10):
    pdf.setFillColor(HexColor("#184046"))
    pdf.setFont("Helvetica", n / mm)
    assert pdf.stringWidth(s) + x < 201, s
    pdf.drawString(x, y, s)


def disk(x, y, r):
    return Point(x, y).buffer(r, quad_segs=24)


def draw(shape, x, y, fill):
    path = pdf.beginPath()
    for ring in [shape.exterior, *shape.interiors]:
        pts = list(ring.coords)
        path.moveTo(x + pts[0][0], y + pts[0][1])
        for a, b in pts[1:]:
            path.lineTo(x + a, y + b)
        path.close()
    pdf.setLineWidth(0.23)
    pdf.setStrokeColor(HexColor("#173c45"))
    pdf.setFillColor(HexColor(fill))
    pdf.drawPath(path, fill=1, stroke=1, fillMode=0)


label(12, 262, "Nautilus    /    Expedition props", 19)
label(
    12,
    253,
    "Full-size rod cast   •   Adult workshop   •   Print at 100% and check the 50 mm line.",
)
pdf.line(145, 244, 195, 244)
plate = []
for i, (actor, name, color) in enumerate(
    [
        ("pip", "Tambourine", "#e6a649"),
        ("mimo", "Hand lens", "#53acac"),
        ("bruno", "Field brush", "#db8766"),
    ]
):
    parts = {
        p["name"]: p for p in json.loads((art / (actor + "-profiles.json")).read_text())
    }
    for p in parts.values():
        p["shape"] = Polygon(p["profile"])
    hand = parts["left-paw"]["shape"]
    offset = hand.bounds[1] * 0.7
    sign = 1 if actor == "bruno" else -1
    base = union_all(
        [box(-11, 10, 11, 14).buffer(3), LineString([(0, 12), (0, 0)]).buffer(5)]
    )
    if i == 0:
        prop = union_all(
            [
                disk(30, 0, 27),
                *[
                    disk(30 + 27 * math.cos(a), 27 * math.sin(a), 4.5)
                    for a in [j * math.pi / 4 for j in range(8)]
                ],
                LineString([(0, 0), (30, 0)]).buffer(5),
            ]
        )
        prop -= disk(30, 0, 19)
    elif i == 1:
        prop = LineString([(0, 0), (33, 26)]).buffer(5) | disk(33, 26, 21)
        prop -= disk(33, 26, 14)
    else:
        prop = LineString([(0, 0), (26, 31)]).buffer(5) | Polygon(
            [(14, 30), (26, 18), (49, 33), (28, 51)]
        ).buffer(1.5)
    shape = scale(base | prop, sign, 1, origin=(0, 0)).simplify(0.03)
    for x, y in [(0, 0), (-11, 12), (11, 12)]:
        assert shape.contains(disk(x, y, 2.8))
        if x:
            assert hand.distance(Point(x, y + offset)) > 1.2
        shape -= disk(x, y, 1)
    assert shape.is_valid and shape.buffer(-0.88).geom_type == "Polygon"
    gaps = []
    for step in range(121):
        state = pose(actor, parts, step / 120)
        x, y, r, _ = state["left-paw"]
        placed = translate(
            rotate(translate(shape, 0, offset), r, origin=(0, 0), use_radians=True),
            x,
            y,
        )
        gaps.append(min(placed.distance(state[k][3]) for k in ["head", "right-paw"]))
        assert placed.bounds[1] > 0
    print(actor, min(gaps), offset)
    assert min(gaps) > 2
    a, b, c, d = shape.bounds
    flat = translate(shape, -a, -b)
    mesh = tm.creation.extrude_polygon(flat, 1.2, engine="manifold")
    mesh.export(out / (actor + ".stl"))
    loaded = tm.load(out / (actor + ".stl"))
    assert loaded.is_volume and loaded.euler_number == 2 - 2 * len(shape.interiors)
    top = union_all([Polygon(t[:, :2]) for t in loaded.triangles if t[:, 2].min() > 1])
    assert top.symmetric_difference(flat).area < 0.01
    plate.append(loaded.apply_translation([6 + 83 * (i % 2), 6 + 82 * (i // 2), 0]))
    doc = ezdxf.new("R2000")
    doc.units = 4
    paths = []
    for ring in [*flat.interiors, flat.exterior]:
        pts = list(ring.coords)[:-1]
        doc.modelspace().add_lwpolyline(pts, close=True)
        paths.append("M" + " L".join(f"{x:.4f},{d - b - y:.4f}" for x, y in pts) + "Z")
    doc.saveas(out / (actor + ".dxf"))
    (out / (actor + ".svg")).write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{c - a:.4f}mm" height="{d - b:.4f}mm" viewBox="0 0 {c - a:.4f} {d - b:.4f}"><path fill-rule="evenodd" d="{" ".join(paths)}"/></svg>'
    )
    dxf = ezdxf.readfile(out / (actor + ".dxf"))
    assert dxf.units == 4
    curves = list(dxf.modelspace())
    assert all(poly.closed for poly in curves)
    outlines = [list(poly.get_points("xy")) for poly in curves]
    assert Polygon(outlines[-1], outlines[:-1]).symmetric_difference(flat).area < 0.001
    svg = ET.parse(out / (actor + ".svg")).getroot()
    outlines = []
    for sub in svg[0].attrib["d"].split("M")[1:]:
        sub = sub.strip()
        assert sub.endswith("Z")
        coords = [tuple(map(float, pt.split(","))) for pt in sub[:-1].split(" L")]
        outlines.append([(x, d - b - y) for x, y in coords])
    assert Polygon(outlines[-1], outlines[:-1]).symmetric_difference(flat).area < 0.03
    cx = [76, 166, 143][i]
    cy = [195, 181, 101][i]
    draw(shape, cx, cy, color)
    label([13, 116, 138][i], [155, 166, 90][i], actor.title() + " / " + name, 9)
    label([13, 116, 138][i], [149, 160, 84][i], f"{c - a:.1f} x {d - b:.1f} mm", 8)
    if i == 0:
        draw(hand, 40, 131, "#faf0da")
        pdf.circle(40, 131 + offset, 1)
        label(54, 121, "Use the hand marked left-paw.", 10)
        label(54, 114, "Lower hole to palm hole.", 10)
        label(54, 107, "Upper pair around forearm.", 10)
        label(54, 100, "Keep the elbow free.", 10)
label(12, 65, "Fitting the props", 14)
for i, s in enumerate(
    [
        "Cut the coloured shapes from card or print the STL files flat. The pale arm is a guide only.",
        "For paper hands, pierce the palm on the centreline below the elbow pivot.",
        "Measure down 38.6 mm for Pip, 38.1 mm for Mimo or 45.8 mm for Bruno. Printed hands have this hole.",
        "Lay the tab behind the arm. Tie through both palm holes, then loop through the upper pair around the arm.",
        "Point the prop away from the body. Keep the control rod on the other paw. Trim loose ends.",
        "Test balance and movement before performing. Remove for the ball game. Adult use only.",
        "The tambourine and lens are open rings. Paint the brush tip cream. These are silent stage props.",
    ]
):
    label(12, 56 - i * 6.4, s, 9)
pdf.save()
combined = tm.util.concatenate(plate)
assert combined.bounds[1, :2].max() < 175 and len(combined.split()) == 3
combined.export(out / "all-three.stl")
with zipfile.ZipFile(root / "Astrarium-props.zip", "w", zipfile.ZIP_DEFLATED) as z:
    for f in sorted(out.iterdir()):
        z.write(f, f.name)
