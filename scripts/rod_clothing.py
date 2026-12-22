# /// script
# dependencies=["shapely>=2","reportlab","ezdxf>=1.4"]
# ///
"""Sized garment fronts for the full-size articulated cast."""

import json
import math
import zipfile
import ezdxf
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor
from shapely.affinity import rotate
from pathlib import Path
from shapely import Polygon, Point, box, union_all
from shapely.affinity import translate, scale
from check_rod_motion import pose, layer, art

root = Path("artifacts/marionettes")
out = root / "wardrobe"
out.mkdir(exist_ok=True)
colours = {
    "pip": "#244d61",
    "bruno": "#967337",
    "mimo": "#b64826",
    "mar": "#168376",
    "sand": "#16776e",
    "pied": "#b33f22",
    "lula": "#23968f",
}
cards = []
for actor in colours:
    parts = {
        p["name"]: p for p in json.loads((art / (actor + "-profiles.json")).read_text())
    }
    for p in parts.values():
        p["shape"] = Polygon(p["profile"])
    body = parts["body"]
    dog = actor in ("sand", "pied")
    fly = actor == "lula"
    controls = [(x, y) for x in [-4, 4] for y in ([-6, 6] if dog else [-11, 11])]
    patches = {}
    if fly:
        for key, p in parts.items():
            if key == "body":
                continue
            shape = p["shape"]
            x = abs(shape.centroid.x) + 8
            patches[key] = (
                shape.buffer(-3)
                .intersection(
                    scale(
                        box(x, -90, 150, 90),
                        -1 if key.startswith("left") else 1,
                        1,
                        origin=(0, 0),
                    )
                )
                .buffer(-3)
                .buffer(3)
                .simplify(0.12)
            )
    elif dog:
        panel = Polygon([(-31, 9), (-9, 7), (-13, -12), (-27, 2)]).buffer(-2).buffer(2)
        patches["body"] = scale(panel, -1 if actor == "pied" else 1, 1, origin=(0, 0))
    else:
        w, h, b = {
            "pip": (19, 29, 21),
            "mimo": (19, 30, 21),
            "mar": (24, 36, 28),
            "bruno": (31, 35, 27),
        }[actor]
        half = [
            (0, h - 4),
            (w - 6, h),
            (w, h - 11),
            (w, -b + 3),
            (w - 4, -b),
            (8, -b),
            (8, 14),
            (5, 17),
            (0, 17),
        ]
        panel = Polygon(half + [(-x, y) for x, y in reversed(half[1:-1])])
        patches["body"] = panel.buffer(-2).buffer(4).buffer(-2).simplify(0.08)
    holes = []
    gaps = []
    for key, shape in patches.items():
        p = parts[key]
        assert shape.is_valid and shape.geom_type == "Polygon" and not shape.interiors
        edge = shape.distance(p["shape"].boundary)
        holes.extend([shape.distance(Point(x, y)) - 1.2 for x, y, _ in p["pivots"]])
        if fly:
            holes.append(shape.distance(p["shape"].centroid) - 1)
        else:
            holes.extend([shape.distance(Point(x, y)) - 1 for x, y in controls])
        print(
            actor,
            key,
            round(edge, 2),
            round(min(holes), 2),
            [round(x, 2) for x in shape.bounds],
        )
        assert p["shape"].contains(shape) and edge > 2.9 and min(holes) > 2.9
    for i in range(121):
        state = pose(actor, parts, i / 120)
        for key, shape in patches.items():
            x, y, angle, _ = state[key]
            cloth = translate(rotate(shape, math.degrees(angle), origin=(0, 0)), x, y)
            for name, (_, _, _, other) in state.items():
                if name == key or layer(name) < layer(key):
                    continue
                gaps.append((cloth.distance(other), i, name))
    if not fly:
        support = json.loads((root / "balance/balance.json").read_text())[actor]
        for key, a in support.items():
            for deg in range(-8, 9):
                moved = rotate(
                    translate(parts[key]["shape"], *parts[key]["offset"]),
                    deg,
                    origin=a["pivot"],
                )
                gaps.append(
                    (
                        translate(patches["body"], *body["offset"]).distance(moved),
                        deg,
                        "upper " + key,
                    )
                )
    print("sweep", min(gaps))
    assert min(gaps)[0] > 3.4
    cards.append((actor, parts, patches))
names = dict(
    pip="Pip",
    bruno="Bruno",
    mimo="Mimo",
    mar="Mar",
    sand="Sandy dog",
    pied="Pied dog",
    lula="Lula",
)
pdf = out / "Costumes.pdf"
c = Canvas(str(pdf), pagesize=(210 * mm, 279 * mm))
c.setTitle("Astrarium | Full-size rod puppet wardrobe")
c.setAuthor("Astrarium")
ink = "#173e40"


def text(x, y, msg, size=10, bold=False, color=ink):
    font = "Helvetica-Bold" if bold else "Helvetica"
    assert x + c.stringWidth(msg, font, size / mm) < 201, msg
    c.setFillColor(HexColor(color))
    c.setFont(font, size / mm)
    c.drawString(x, y, msg)


def begin(title, num):
    c.scale(mm, mm)
    text(
        13,
        262,
        "ASTRARIUM    /    ADULT WORKSHOP                                        CLOTH     0"
        + str(num),
        9,
        True,
        "#985525",
    )
    text(13, 248, title, 21, True)
    c.setStrokeColor(HexColor(ink))
    c.setLineWidth(0.25)
    c.line(148, 250, 198, 250)
    for x in [148, 198]:
        c.line(x, 248, x, 252)
    text(165, 254, "50 mm", 9)
    text(
        13,
        12,
        "Full-size rod cast only    /    Print at 100% on A4 or US Letter. Check the scale bar.",
        9,
    )


def draw(shape, x, y, k, col=None):
    path = c.beginPath()
    for i, (a, b) in enumerate(shape.exterior.coords):
        (path.moveTo if i == 0 else path.lineTo)(x + a * k, y + b * k)
    path.close()
    c.setLineWidth(0.2)
    c.setStrokeColor(HexColor(ink))
    if col:
        c.setFillColor(HexColor(col))
    c.drawPath(path, stroke=1, fill=int(bool(col)))


files = [pdf]
sizes = {}


def piece(actor, name, p, x, y):
    a, b, r, t = p.bounds
    w, h = round(r - a, 3), round(t - b, 3)
    title = names[actor] + ("  /  " + name.replace("-", " ") if name != "body" else "")
    key = actor + ("-" + name if name != "body" else "")
    text(x - 34, y + h / 2 + 11, title, 11, True, colours[actor])
    text(x - 34, y + h / 2 + 5, f"{w:.1f} x {h:.1f} mm", 9)
    draw(p, x - (a + r) / 2, y - (b + t) / 2, 1)
    pts = [(round(u - a, 3), round(v - b, 3)) for u, v in list(p.exterior.coords)[:-1]]
    sizes[key] = [w, h]
    svg = out / (key + ".svg")
    dxf = out / (key + ".dxf")
    d = "M" + " ".join(f"{u},{h - v:.3f}" for u, v in pts) + "Z"
    svg.write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}mm" height="{h}mm" viewBox="0 0 {w} {h}"><path fill="{colours[actor]}" d="{d}"/></svg>'
    )
    doc = ezdxf.new("R2000", units=ezdxf.units.MM)
    doc.modelspace().add_lwpolyline(pts, close=True)
    doc.saveas(dxf)
    check = ezdxf.readfile(dxf)
    assert not check.audit().has_errors
    (line,) = check.modelspace()
    result = Polygon(line.get_points("xy"))
    assert line.closed and result.is_valid and result.bounds == (0.0, 0.0, w, h)
    assert result.hausdorff_distance(translate(p, -a, -b)) < 0.002
    files.extend([svg, dxf])


begin("Open-front costumes", 1)
text(
    13,
    235,
    "Cut one per character. The opening faces down and fits around the four central ties.",
    10,
)
for i, (actor, parts, patches) in enumerate(cards[:4]):
    piece(actor, "body", patches["body"], 57 + 95 * (i % 2), 183 - 92 * (i // 2))
text(
    13,
    39,
    "Try indigo cotton for Pip, ochre for Bruno, rust for Mimo and floral cotton for Mar.",
    10,
)
text(
    13,
    30,
    "Use a single layer. The outlines include no seam allowance. Test in paper first.",
    10,
)
c.showPage()
begin("Wing tips and bandanas", 2)
text(
    13,
    235,
    "Lula uses four separate pieces of sheer cloth. Keep the wing roots and control holes bare.",
    10,
)
for i, (key, shape) in enumerate(cards[-1][-1].items()):
    piece("lula", key, shape, 57 + 95 * (i // 2), 194 - 65 * (i % 2))
for i, (actor, parts, patches) in enumerate(cards[4:6]):
    piece(actor, "body", patches["body"], 57 + 95 * i, 67)
text(
    13,
    38,
    "The bandanas are mirrored. Point the tapered corner down and toward the torso centre.",
    10,
)
text(
    13,
    29,
    "For these small details, test stabilized cloth with a standard blade or cut with scissors.",
    10,
)
c.showPage()
begin("Fitting guide", 3)
text(
    13,
    235,
    "Reduced front views. Coloured areas show the cloth positions. Dots mark holes to keep clear.",
)
for i, (actor, parts, patches) in enumerate(cards):
    fly = actor == "lula"
    if fly:
        x, y = 103, 80
        targets = list(parts)
    else:
        x = 35 + 69 * (i % 3)
        y = 196 - 61 * (i // 3)
        targets = ["body"]
    union = union_all(
        [translate(parts[n]["shape"], *parts[n]["offset"]) for n in targets]
    )
    a, b, r, t = union.bounds
    k = min((150 if fly else 51) / (r - a), (48 if fly else 45) / (t - b))
    text(x - 23, y - 29, names[actor], 10, True)
    for key in targets:
        p = parts[key]
        u, v = p["offset"]
        X = x + k * (u - (a + r) / 2)
        Y = y + k * (v - (b + t) / 2)
        draw(p["shape"], X, Y, k, "#f4dfbb")
        if key in patches:
            draw(patches[key], X, Y, k, colours[actor])
        dots = [(u, v) for u, v, _ in p["pivots"]]
        if key == "body":
            level = 6 if actor in ["sand", "pied"] else 11
            dots.extend([(a1, b1) for a1 in [-4, 4] for b1 in [-level, level]])
        else:
            dots.append(p["shape"].centroid.coords[0])
        c.setFillColor(HexColor(ink))
        for u, v in dots:
            c.circle(X + k * u, Y + k * v, 0.63, stroke=0, fill=1)
text(
    13,
    38,
    "Test removable attachment on a painted scrap. Keep all fabric on the indicated part only.",
    10,
)
text(
    13,
    30,
    "Move every hinge and check the resting angle before and after fitting the cloth.",
    10,
)
text(
    13,
    22,
    "For camera use, sample a solid patch. Patterned or sheer fabric may be hard to track.",
    10,
)
c.showPage()
c.save()
with zipfile.ZipFile(root / "Astrarium-wardrobe.zip", "w", zipfile.ZIP_DEFLATED) as z:
    for f in files:
        z.write(f, f.name if f == pdf else f.suffix[1:].upper() + "/" + f.name)
    z.writestr(
        "START-HERE.txt",
        "Full-size rod cast only. Use DXF for Cameo or SVG for Cricut. Cut one file per shape, keeping dimensions locked. Check the width and height in mm before cutting. See Costumes.pdf for the cutting and placement guide.\n\n"
        + "\n".join(f"{key:18} {w:.2f} x {h:.2f} mm" for key, (w, h) in sizes.items()),
    )
