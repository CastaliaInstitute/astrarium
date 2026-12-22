# /// script
# dependencies = ["reportlab","pillow","rectpack","scipy","scikit-image","shapely","ezdxf"]
# ///
"""Run node scripts/export_rod_art.cjs first. Geometry is measured in rig units."""

from zipfile import ZipFile, ZIP_DEFLATED
from skimage.measure import find_contours
from shapely import Polygon, Point, MultiPolygon
import ezdxf
import json
import math
from pathlib import Path
import numpy as np
from scipy.ndimage import label
from PIL import Image
from rectpack import newPacker
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor

root = Path("artifacts/marionettes")
art = root / "rod-art"
cut = root / "rod-cuts"
cut.mkdir(exist_ok=True)
files = []
notes = [
    "ASTRARIUM   |   THE SERPENT OF LIGHT",
    "",
    "Adult workshop. Use one format per sheet. Open DXF in Silhouette Studio or SVG in Design Space. Keep the shapes together and lock proportions. Verify each group size in millimetres before cutting.",
    "",
    "These are outer contours for plain cardstock. They have no registration marks. For printed colour, cut the PDF by hand. To locate pivots, lay the printed pattern over each cut piece and transfer its centre dots. Internal white areas stay intact.",
    "",
]

cast = json.loads((art / "joints.json").read_text())
density = 12
targets = dict(pip=300, bruno=320, mimo=270, mar=320, lula=280, sand=210, pied=210)
names = dict(
    pip="Pip",
    bruno="Bruno",
    mimo="Mimo",
    mar="Mar",
    lula="Lula",
    sand="Sandy dog",
    pied="Pied dog",
)
c = Canvas(str(root / "Astrarium-rod-puppets.pdf"), pagesize=(210 * mm, 279 * mm))
c.setTitle("Astrarium | The Serpent of Light | Cardstock rod puppets")
ink = "#143c40"
accent = "#944d27"


def text(x, y, msg, size=10, col=ink, bold=False):
    c.setFont("Helvetica-Bold" if bold else "Helvetica", size / mm)
    c.setFillColor(HexColor(col))
    c.drawString(x, y, msg)
    assert (
        x + c.stringWidth(msg, "Helvetica-Bold" if bold else "Helvetica", size / mm)
        < 202
    ), (msg, x)


def begin(title, tag):
    c.scale(mm, mm)
    text(12, 263, "ASTRARIUM    /    THE SERPENT OF LIGHT", 9, accent, True)
    text(150, 263, tag, 9, accent, True)
    text(12, 249, title, 23, ink, True)
    c.setStrokeColor(HexColor(ink))
    c.setLineWidth(0.25)
    c.line(148, 250, 198, 250)
    for x in [148, 198]:
        c.line(x, 249, x, 251)
    text(164, 253, "50 mm", 9)
    text(
        12,
        10,
        "Adult workshop     /     Print at 100% on A4 or US Letter.     /     Test the scale bar before cutting.",
        9,
    )


def marks(part):
    return part["marks"]


def paint(p, x, y, k, cut):
    c.saveState()
    c.translate(x, y)
    c.scale(k, k)
    if mirror:
        c.scale(-1, 1)
    c.setFillColor(HexColor("#965734"))
    for u, v, n in marks(p):
        c.circle(u, v, 3.6, stroke=0, fill=1)
    c.drawImage(
        str(p["file"]),
        p["cx"] - p["dim"] / 2,
        p["cy"] - p["dim"] / 2,
        p["dim"],
        p["dim"],
        mask="auto",
    )
    if cut:
        for u, v, n in marks(p):
            c.setFillColor(HexColor("#fff1c4"))
            c.setStrokeColor(HexColor(ink))
            c.setLineWidth(0.24)
            c.circle(u, v, 2.35, stroke=1, fill=1)
            c.setFillColor(HexColor(ink))
            c.circle(u, v, 0.48, stroke=0, fill=1)
    c.restoreState()


def bounds(parts):
    return [
        f(p["pos"][i % 2] + p["bbox"][i] for p in parts)
        for i, f in enumerate([min, min, max, max])
    ]


def portrait(parts, x, y, w, h):
    x0, y0, x1, y1 = bounds(parts)
    k = min(w / (x1 - x0), h / (y1 - y0))
    for p in sorted(parts, key=lambda p: p["pos"][2]):
        paint(
            p,
            x + w / 2 + k * (p["pos"][0] - (x0 + x1) / 2) * (-1 if mirror else 1),
            y + h / 2 + k * (p["pos"][1] - (y0 + y1) / 2),
            k,
            False,
        )


for id, parts in cast.items():
    lookup = {p["name"]: p for p in parts}
    for i, p in enumerate(parts):
        p["marks"] = []
        parent = lookup.get(p["parent"])
        p["pos"] = np.array([p["x"], p["y"], p["z"]]) + (parent["pos"] if parent else 0)
        if parent:
            p["marks"].append((0, 0, i))
            parent["marks"].append((p["x"], p["y"], i))
    for p in parts:
        p["file"] = art / (id + "-" + p["name"] + ".png")
        with Image.open(p["file"]) as im:
            a = np.asarray(im.getchannel("A")) >= 112
        d = p["dim"] = len(a) / density
        for u, v, n in marks(p):
            X = round((u - p["cx"] + d / 2) * density)
            Y = round((d / 2 - v + p["cy"]) * density)
            r = round(3.6 * density)
            assert min(X, Y, len(a) - X, len(a) - Y) > r
            grid = np.arange(-r, r + 1)
            a[Y - r : Y + r + 1, X - r : X + r + 1] |= (
                grid[:, None] ** 2 + grid**2 <= r**2
            )
        labels, num = label(a)
        sizes = sorted(np.bincount(labels.ravel())[1:], reverse=True)
        assert len(sizes) == 1 or sizes[1] < 12, (id, p["name"], sizes[:6])
        curves = find_contours(a, 0.5)
        outer = max(
            (
                Polygon(
                    [
                        (x / density + p["cx"] - d / 2, d / 2 + p["cy"] - y / density)
                        for y, x in ring
                    ]
                )
                for ring in curves
            ),
            key=lambda g: g.area,
        )
        p["outline"] = outer.simplify(0.11)
        assert p["outline"].is_valid
        for u, v, n in marks(p):
            assert p["outline"].contains(Point(u, v).buffer(3.2))
        Y, X = np.nonzero(a)
        p["bbox"] = [
            X.min() / density + p["cx"] - d / 2,
            d / 2 + p["cy"] - (Y.max() + 1) / density,
            (X.max() + 1) / density + p["cx"] - d / 2,
            d / 2 + p["cy"] - Y.min() / density,
        ]
    assert sorted(n for p in parts for _, _, n in marks(p)) == sorted(
        list(range(1, len(parts))) * 2
    )
begin("The travelling cast", "ASSEMBLY GUIDE")
for i, (id, parts) in enumerate(cast.items()):
    mirror = id in ["bruno", "mar", "pied"]
    x = 12 + (i % 4) * 47
    y = 175 - (i // 4) * 65
    portrait(parts, x, y, 43, 53)
    text(x, y - 5, names[id], 10, ink, True)
text(12, 88, "Building the first paper rehearsal", 15, ink, True)
for i, line in enumerate(
    [
        "1   Print one character on matte cardstock. Cut the outside contours, keeping the round tabs.",
        "     Leave the white spaces inside the wings and clothes intact for a first colour performance.",
        "2   Lay the pieces face up. Match each small centre dot with its partner on the adjoining piece.",
        "     Heads and arms sit in front. Wings, tails, thighs and the loose ear sit behind. Layer the",
        "     forearms over the upper arms and the boots over the thighs. Alternate the dogs’ legs.",
        "3   An adult can pierce each pair of dots and sew a loose thread pivot. Reinforce the back",
        "     with paper tape first. Check each joint swings freely, then secure and trim the thread.",
        "4   Tape a flat control stick behind the torso. Add a second stick to a hand, tail or wing.",
        "     Keep sticks clear of the moving pieces. Adults operate the prototype and check for tears.",
    ]
):
    text(12, 78 - 7 * i, line)
c.showPage()
for id, parts in cast.items():
    mirror = id in ["bruno", "mar", "pied"]
    x0, y0, x1, y1 = bounds(parts)
    k = targets[id] / (
        (y1 - y0) if id in ["pip", "bruno", "mimo", "mar"] else (x1 - x0)
    )
    # Share the exact profiles, scale and pivot pairs with the filament kit.
    direction = -1 if mirror else 1
    (art / f"{id}-profiles.json").write_text(
        json.dumps(
            [
                dict(
                    name=p["name"],
                    parent=p["parent"],
                    layer=int(p["pos"][2]),
                    offset=[p["pos"][0] * direction * k, p["pos"][1] * k],
                    profile=[
                        [direction * u * k, v * k]
                        for u, v in p["outline"].exterior.coords[:-1]
                    ],
                    pivots=[[direction * u * k, v * k, n] for u, v, n in marks(p)],
                )
                for p in parts
            ]
        )
    )
    packer = newPacker(rotation=False)
    for i, p in enumerate(parts):
        left, b, r, t = p["bbox"]
        if mirror:
            left, r = -r, -left
        p["offset"] = (-left, -b)
        packer.add_rect(
            math.ceil((r - left) * k) + 4, math.ceil((t - b) * k) + 10, rid=i
        )
    packer.add_bin(186, 217, count=4)
    packer.pack()
    assert len(packer.rect_list()) == len(parts), (id, packer.rect_list())
    packer.validate_packing()
    print(id, len(parts), len(packer), round(k, 3))
    for idx, page in enumerate(packer):
        begin(names[id], f"SHEET   {idx + 1}   /   {len(packer)}")
        text(
            12,
            239,
            f"{targets[id]} mm assembled "
            + ("height" if id in ["pip", "bruno", "mimo", "mar"] else "width")
            + "    /    Keep the round tabs. Pierce only the dark centre dots.",
            9,
        )
        shapes = []
        for rect in page:
            p = parts[rect.rid]
            x = 12 + rect.x
            y = 17 + rect.y
            dx, dy = p["offset"]
            paint(p, x + 2 + dx * k, y + 8 + dy * k, k, True)
            shapes.append(
                Polygon(
                    [
                        (x + 2 + (dx + (-u if mirror else u)) * k, y + 8 + (dy + v) * k)
                        for u, v in p["outline"].exterior.coords
                    ]
                )
            )
            name = (
                p["name"]
                .replace("-", " ")
                .replace("foot", "thigh")
                .replace("paw", "hand")
            )
            if mirror:
                name = (
                    name.replace("left", "tmp")
                    .replace("right", "left")
                    .replace("tmp", "right")
                )
            text(x + 1, y + 3, name, 7.5, accent, True)
        group = MultiPolygon(shapes)
        assert group.is_valid
        x0, y0, x1, y1 = group.bounds
        width, height = round(x1 - x0, 3), round(y1 - y0, 3)
        key = f"{id}-{idx + 1}"
        paths = []
        doc = ezdxf.new("R2000", units=ezdxf.units.MM)
        for shape in shapes:
            pts = [
                (round(x - x0, 3), round(y - y0, 3))
                for x, y in list(shape.exterior.coords)[:-1]
            ]
            doc.modelspace().add_lwpolyline(pts, close=True)
            paths.append("M" + " ".join(f"{x},{height - y:.3f}" for x, y in pts) + "Z")
        svg = cut / (key + ".svg")
        svg.write_text(
            f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}mm" height="{height}mm" viewBox="0 0 {width} {height}"><path d="{" ".join(paths)}"/></svg>'
        )
        dxf = cut / (key + ".dxf")
        doc.saveas(dxf)
        verify = ezdxf.readfile(dxf)
        assert not verify.audit().has_errors
        restored = MultiPolygon(
            [Polygon(e.get_points("xy")) for e in verify.modelspace() if e.closed]
        )
        assert restored.is_valid and len(restored.geoms) == len(shapes)
        assert np.allclose(restored.bounds, [0, 0, width, height])
        files.extend([svg, dxf])
        notes.append(
            f"{key:<12} {width:7.2f} x {height:7.2f} mm   {len(shapes)} piece{'' if len(shapes) == 1 else 's'}"
        )
        c.showPage()
c.save()
with ZipFile(root / "Astrarium-rod-puppets.zip", "w", ZIP_DEFLATED) as archive:
    archive.writestr("START-HERE.txt", "\n".join(notes))
    archive.write(root / "Astrarium-rod-puppets.pdf", "Astrarium-rod-puppets.pdf")
    for f in files:
        archive.write(f, f.suffix[1:].upper() + "/" + f.name)
