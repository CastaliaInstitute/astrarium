# /// script
# dependencies = ["reportlab","shapely>=2","ezdxf>=1.4"]
# ///
"""Actual-size front appliques for the narrow print-in-place puppets."""

from pathlib import Path
import json
import struct
import ezdxf
from shapely import union_all
from shapely.affinity import translate
import zipfile
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor
from shapely.geometry import Point, Polygon

root = Path("artifacts/marionettes")
rig = json.loads((root / "print-in-place/geometry.json").read_text())
out = root / "cloth"
out.mkdir(exist_ok=True)
pdf = out / "patterns.pdf"
c = Canvas(str(pdf), pagesize=(210 * mm, 279 * mm))
c.setTitle("First Flights | Cut cloth")
c.scale(mm, mm)
dark = "#183E40"


def label(x, y, s, size=10, col=dark, bold=False):
    c.setFillColor(HexColor(col))
    c.setFont("Helvetica-Bold" if bold else "Helvetica", size / mm)
    c.drawString(x, 279 - y, s)


def contour(ops, steps):
    points = []
    for code, *coords in ops:
        if code in ("M", "L"):
            points.append(tuple(coords))
            continue
        start = points[-1]
        for i in range(1, steps + 1):
            t = i / steps
            u = 1 - t
            points.append(
                tuple(
                    u**3 * start[k]
                    + 3 * u * u * t * coords[k]
                    + 3 * u * t * t * coords[k + 2]
                    + t**3 * coords[k + 4]
                    for k in (0, 1)
                )
            )
    assert points[-1] == points[0]
    return [(round(x, 5), round(22 - y, 5)) for x, y in points[:-1]]


def cameo(svg, ops, w, x, y):
    # One closed, unfilled cut line. Flip SVG coordinates to DXF's y-up frame.
    path = svg.with_suffix(".dxf")
    doc = ezdxf.new("R2000", units=ezdxf.units.MM)
    doc.modelspace().add_lwpolyline(contour(ops, 24), close=True)
    doc.saveas(path)
    check = ezdxf.readfile(path)
    assert not check.audit().has_errors
    (cut,) = check.modelspace()
    assert cut.closed
    shape = Polygon(cut.get_points("xy"))
    assert shape.is_valid and shape.bounds == (0, 0, w, 22)
    error = shape.boundary.hausdorff_distance(Polygon(contour(ops, 256)).boundary)
    assert error < 0.03
    # Check that the cloth lands entirely on the solid underside of this torso.
    stl = (root / "print-in-place" / (svg.stem + ".stl")).read_bytes()
    base = union_all(
        [
            Polygon([(t[j], t[j + 1]) for j in (3, 6, 9)])
            for t in struct.iter_unpack("<12fH", stl[84:])
            if t[5] == t[8] == t[11] == 0
        ]
    )
    body = next(g for g in base.geoms if g.contains(Point(x, y)))
    panel = translate(shape, x - w / 2, y - 12)
    assert body.contains(panel), svg.stem
    print(
        svg.stem,
        "edge clearance",
        round(panel.distance(body.boundary), 2),
        "mm, curve deviation",
        round(error, 4),
        "mm",
    )
    return path


label(
    16,
    20,
    "FIRST FLIGHTS    /    ADULT WORKSHOP                                          01    CLOTH",
    10,
    "#987042",
    True,
)
label(16, 36, "Four little costume fronts", 26, dark, True)
label(
    16,
    46,
    "One layer of cloth on the front of each narrow torso. No hems, sleeves or string holes.",
    10,
)
label(
    16,
    54,
    "Print at actual size. Check the line below, then cut the paper shapes to test fit.",
    10,
)
c.setLineWidth(0.3)
c.setStrokeColor(HexColor(dark))
c.line(16, 216, 66, 216)
for x in [16, 66]:
    c.line(x, 215, x, 217)
label(70, 64, "50 mm", 9)
files = []
for i, (name, w, top, dy, tone, color) in enumerate(
    [
        ("Pip", 36, 22, 2, "Indigo vest", "#315E79"),
        ("Bruno", 42, 28, 0, "Ochre field vest", "#AF6929"),
        ("Mimo", 38, 22, 0, "Rust smock", "#AC4935"),
        ("Mar", 36, 24, 2, "Teal tunic", "#197570"),
    ]
):
    a = (w - top) // 2
    # Coordinates in millimetres from upper left, with the shoulder line at y=0.
    ops = [
        ("M", a, 0),
        ("L", w - a, 0),
        ("C", w - a + 3, 0, w, 10, w, 17),
        ("C", w, 21, w - 3, 22, w - 7, 22),
        ("L", 7, 22),
        ("C", 3, 22, 0, 21, 0, 17),
        ("C", 0, 10, a - 3, 0, a, 0),
    ]
    if dy:
        ops[4:5] = [("C", w - 11, 22 - dy, 11, 22 - dy, 7, 22)]
    d = " ".join(op + " " + " ".join(map(str, pt)) for op, *pt in ops) + " Z"
    f = out / (name.lower() + ".svg")
    files.append(f)
    f.write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}mm" height="22mm" viewBox="0 0 {w} 22"><path fill="{color}" d="{d}"/></svg>'
    )
    # Conservative rectangular envelope, with all axes in the source STL frame.
    obj = rig[name.lower()]
    x, y = obj["controls"][0]
    x += 22
    y -= 66
    files.append(cameo(f, ops, w, x, y))
    env = Polygon(
        [(x + sx * w / 2, y + h) for sx, h in [(-1, 10), (1, 10), (1, -12), (-1, -12)]]
    )
    assert min(env.distance(Point(p)) for p in obj["spool_centres"]) > 18
    assert min(env.distance(Point(p)) for p in obj["controls"]) >= 5
    X = 16 + 93 * (i % 2)
    Y = 81 + 45 * (i // 2)
    label(X, Y, name, 13, color, True)
    label(X, Y + 6, tone, 9)
    label(X, Y + 12, str(w) + " x 22 mm", 9)
    c.saveState()
    c.translate(X + 58 - w / 2, 279 - Y + 2)
    c.scale(1, -1)
    c.setLineWidth(0.18)
    p = c.beginPath()
    for op, *pt in ops:
        {"M": p.moveTo, "C": p.curveTo, "L": p.lineTo}[op](*pt)
    p.close()
    c.drawPath(p)
    c.restoreState()
label(16, 161, "Cut and fit", 15, dark, True)
for k, line in enumerate(
    [
        "1    Cameo: open a DXF. Cricut: upload an SVG as Basic Cut. Lock the proportions.",
        "      Set the width above and confirm a 22 mm height. Cut one paper sample first.",
        "2    Place the short straight edge at the top. Centre the piece between the arms, with",
        "      its top edge 5 mm below the centres of the two shoulder string holes.",
        "3    Drape the paper over the raised details. Check both arms and legs at full travel.",
        "      The cloth will cover some painted details. Transfer any decoration before fitting.",
        "4    On a spare painted piece, test a fabric adhesive suitable for the cured finish.",
        "      Tack only to the fixed torso. Keep glue and cloth clear of all pivots and cords.",
        "5    After curing, repeat the movement check and test the seat before performing.",
    ]
):
    label(16, 172 + 7 * k, line, 10)
label(16, 248, "Material test", 12, dark, True)
label(
    16,
    256,
    "For Cameo, try stabilized cotton with a standard blade. Test a scrap for fraying.",
    10,
)
label(
    16,
    262,
    "These pieces have no seam allowance. Check the fit again after removing stabilizer.",
    10,
)
c.save()
with zipfile.ZipFile(root / "cloth.zip", "w", zipfile.ZIP_DEFLATED) as z:
    for f in [pdf, *files]:
        z.write(f, f.name)
