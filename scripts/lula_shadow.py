# /// script
# dependencies = ["shapely>=2.1","ezdxf>=1.4","reportlab"]
# ///
"""One-piece cardstock Lula, based on the full span of the tabletop dragonfly."""

from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json
import ezdxf
from shapely import Point, MultiPoint, Polygon, union_all, voronoi_polygons
from shapely.affinity import scale, translate, rotate
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor

root = Path("artifacts/marionettes")
out = root / "shadow"
out.mkdir(exist_ok=True)
span = json.loads((root / "print-in-place/geometry.json").read_text())["lula"][
    "size_mm"
][0]


def oval(x, y, w, h):
    return scale(Point(x, y).buffer(1, quad_segs=16), w, h)


def hull(*parts):
    return union_all(parts).convex_hull


spine = union_all(
    [
        oval(0, 43, 15, 11),
        hull(oval(0, 30, 10, 12), oval(0, -4, 9, 10)),
        hull(oval(0, 0, 6, 7), oval(0, -60, 4, 5)),
    ]
)


def wing(fore, fine):
    end = 70 if fore else 64
    panel = hull(oval(8, 0, 5, 5), oval(end - 8, 0, 19, 10 if fore else 12))
    field = panel.buffer(-2.3)
    cells = []
    sites = [
        (x, y)
        for y in (-5, 5)
        for x in (
            range(17 + (y > 0) * 5, end + 11, 11)
            if fine
            else range(19 + (y > 0) * 8, end + 10, 19)
        )
    ]
    for tile in voronoi_polygons(MultiPoint(sites), extend_to=panel).geoms:
        window = tile.buffer(-0.95 if fine else -1.5).intersection(field)
        if window.area < 22 or window.bounds[0] < 12:
            continue
        window = window.buffer(-1.65).buffer(1.65, quad_segs=5)
        if window.area > 15:
            cells.append(window)
    wing = panel.difference(union_all(cells))
    return translate(
        rotate(wing, 12 if fore else -16, origin=(8, 0)), 0, 24 if fore else 5
    )


def make(fine):
    shells = [spine]
    holes = []
    for sign in [-1, 1]:
        for fore in [True, False]:
            shells.append(scale(wing(fore, fine), sign, 1, origin=(0, 0)))
        holes.append(oval(sign * 7, 43, 3.3, 4.5))
    shape = (
        union_all(shells)
        .difference(union_all(holes))
        .buffer(1)
        .buffer(-1)
        .simplify(0.05)
    )
    ratio = span / (2 * shape.bounds[2])
    shape = scale(shape, ratio, ratio, origin=(0, 0))
    assert shape.is_valid and shape.geom_type == "Polygon"
    assert shape.buffer(-0.8).geom_type == "Polygon" and len(
        shape.buffer(-0.8).interiors
    ) == len(shape.interiors)
    return translate(shape, -shape.bounds[0], -shape.bounds[1])


def loops(s):
    return [*s.interiors, s.exterior]


for name in ["broad", "fine"]:
    shape = make(name == "fine")
    w, h = shape.bounds[2:]
    paths = []
    doc = ezdxf.new("R2000", units=ezdxf.units.MM)
    for ring in loops(shape):
        pts = [(round(x, 4), round(y, 4)) for x, y in list(ring.coords)[:-1]]
        doc.modelspace().add_lwpolyline(pts, close=True)
        paths.append("M" + " ".join(f"{x},{h - y:.4f}" for x, y in pts) + "Z")
    path = out / (name + ".dxf")
    doc.saveas(path)
    check = ezdxf.readfile(path)
    assert not check.audit().has_errors
    cuts = list(check.modelspace())
    assert all(e.closed for e in cuts)
    regions = [e.get_points("xy") for e in cuts]
    restored = Polygon(regions[-1], regions[:-1])
    assert restored.is_valid and restored.symmetric_difference(shape).area < 0.1
    (out / (name + ".svg")).write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}mm" height="{h}mm" viewBox="0 0 {w} {h}"><path fill-rule="evenodd" fill="#16494a" d="{" ".join(paths)}"/></svg>'
    )
    print(name, w, h, len(cuts) - 1)
    c = Canvas(str(out / (name + ".pdf")), pagesize=(210 * mm, 279 * mm))
    c.setTitle("Lula | " + name + " cutwork")
    c.scale(mm, mm)
    c.setFillColor(HexColor("#16494a"))

    def label(y, s, size=10):
        c.setFont("Helvetica", size / mm)
        c.drawString(16, y, s)

    label(
        259,
        "FIRST FLIGHTS     /     ADULT WORKSHOP                                      SHADOW STUDY",
    )
    label(244, "Lula   /   " + name + " cutwork", 23)
    label(
        234,
        f"Print at actual size. Check the 50 mm line. The wingspan should measure {w:g} mm.",
    )
    c.setLineWidth(0.2)
    c.line(16, 226, 66, 226)
    for x in (16, 66):
        c.line(x, 224, x, 228)
    p = c.beginPath()
    for ring in loops(shape):
        for i, (x, y) in enumerate(ring.coords):
            (p.lineTo if i else p.moveTo)(105 - w / 2 + x, 146 - h / 2 + y)
        p.close()
    c.drawPath(p, fill=1, stroke=0, fillMode=0)
    label(70, "One-piece cardstock puppet", 15)
    for i, line in enumerate(
        [
            f"Open the {name} DXF in Silhouette Studio. Lock proportions and set the width to {w:g} mm.",
            "Check that the preview shows one outline and "
            + str(len(cuts) - 1)
            + " interior openings. Cut the openings first.",
            "Start with broad.dxf on a scrap of cardstock. Try fine.dxf only if the wing ribs lift cleanly.",
            "Tape a slim control rod to the back along the centre of the tail. Keep the openings clear.",
            "Hold Lula close behind a lit cotton screen. Tilt the rod to bank and pause over a flower.",
            "From the back row, check for four separate wings, two bright eyes and intact wing ribs.",
        ]
    ):
        label(60 - i * 7, line)
    c.save()
with ZipFile(root / "lula-shadow.zip", "w", ZIP_DEFLATED) as z:
    for stem in ["broad", "fine"]:
        for ext in ["svg", "dxf", "pdf"]:
            file = out / (stem + "." + ext)
            z.write(file, file.name)
