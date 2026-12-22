# /// script
# dependencies = ["shapely>=2","trimesh>=4.10","numpy","scipy","networkx","manifold3d","reportlab"]
# ///
"""Optional gravity-assisted hangers for the full-size rod puppets."""

import math
import json
from pathlib import Path
import numpy as np
import trimesh as tm
from shapely import Point, Polygon, LineString, box, union_all
from shapely.affinity import translate, rotate
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.units import mm
from reportlab.lib.colors import HexColor

root = Path("artifacts/marionettes")
out = root / "balance"
out.mkdir(exist_ok=True)
audit = {}


def cut(shape, holes):
    for x, y, r in holes:
        assert shape.contains(Point(x, y).buffer(r + 1.5)), (actor, x, y, r)
        shape = shape.difference(Point(x, y).buffer(r, quad_segs=12))
    return shape


def export(name, shape, holes, bosses=()):
    flat = cut(shape, holes)
    obj = tm.creation.extrude_polygon(flat, 1.8, engine="manifold")
    if bosses:
        # Front face of boss is proud of the original 1.8 mm torso.
        pads = [
            tm.creation.extrude_polygon(
                cut(Point(x, y).buffer(5), [(x, y, 1.2)]),
                6.2 if actor == "mar" else 2.6,
                engine="manifold",
            ).apply_translation([0, 0, 1.6])
            for x, y in bosses
        ]
        obj = tm.boolean.union([obj, *pads], engine="manifold")
    if max(obj.extents) > 169:
        for angle in range(2, 180, 2):
            rotated = obj.copy().apply_transform(
                tm.transformations.rotation_matrix(math.radians(angle), [0, 0, 1])
            )
            if max(rotated.extents) <= 169:
                obj = rotated
                break
    assert obj.is_volume and max(obj.extents) < 170, (name, obj.extents)
    obj.apply_translation(
        [90 - obj.bounds[:, 0].mean(), 90 - obj.bounds[:, 1].mean(), 0]
    )
    file = out / (actor + "-" + name + ".stl")
    obj.export(file)
    saved = tm.load(file)
    assert (
        saved.is_volume
        and len(saved.split()) == 1
        and saved.euler_number == 2 * (1 - len(holes))
    ), file
    assert saved.bounds[0, 2] == 0
    return flat


def tag(x, y, msg, size=10, bold=False):
    face = "Helvetica-Bold" if bold else "Helvetica"
    pdf.setFont(face, size / mm)
    pdf.setFillColor(HexColor("#163f41"))
    assert x + pdf.stringWidth(msg, face, size / mm) < 204, msg
    pdf.drawString(x, y, msg)


def draw(shape, color):
    path = pdf.beginPath()
    for ring in [shape.exterior, *shape.interiors]:
        for i, (x, y) in enumerate(ring.coords):
            (path.lineTo if i else path.moveTo)(*paper(x, y))
        path.close()
    pdf.setFillColor(HexColor(color))
    pdf.setStrokeColor(HexColor("#174546"))
    pdf.setLineWidth(0.26)
    pdf.drawPath(path, fillMode=0, fill=1, stroke=1)


pdf = Canvas(str(out / "Balance.pdf"), pagesize=(210 * mm, 279 * mm))
pdf.setTitle("Astrarium | Balance trials")
pdf.setAuthor("Astrarium")
for actor in ["pip", "mimo", "bruno", "mar", "sand", "pied", "lula"]:
    dog = actor in ["sand", "pied"]
    fly = actor == "lula"
    data = {
        p["name"]: p
        for p in json.loads((root / "rod-art" / (actor + "-profiles.json")).read_text())
    }
    parts = {k: translate(Polygon(p["profile"]), *p["offset"]) for k, p in data.items()}
    bx, by = data["body"]["offset"]
    ties = [(x, by + y, 1.0) for x in [-4, 4] for y in ([-6, 6] if dog else [-11, 11])]
    holder = box(-8, by - 15, 8, by + 15)
    projections = []
    eyes = []
    record = {}
    if fly:
        holder = union_all(
            [
                box(-7, -14, 7, 9),
                LineString([(0, 0), (0, 76)]).buffer(4.35),
                box(-10, 60, 10, 78),
            ]
        )
        for sign in (-1, 1):
            holder = holder.union(Point(sign * 4, 11).buffer(2.85))
            hind = data["left-hind" if sign < 0 else "right-hind"]["offset"]
            holder = holder.difference(Point(hind).buffer(7.15))
        for side, s in [("left", -1), ("right", 1)]:
            for wing, y in [("fore", 73), ("hind", 65)]:
                key = side + "-" + wing
                eye = (s * 5, y)
                eyes.append(eye)
                tip = parts[key].centroid.coords[0]
                axis = data[key]["offset"]
                length = math.dist(tip, eye)
                force = np.subtract(eye, tip) / length
                arm = np.subtract(tip, axis)
                moment = arm[0] * force[1] - arm[1] * force[0]
                assert arm[0] * moment > 0
                record[key] = dict(
                    eye=eye,
                    wing=tip,
                    span=round(length, 1),
                    tension_ratio=round(arm[0] / moment, 2),
                )
    else:
        for key in ["head", "tail"] if dog else ["head"]:
            p = data[key]
            axis = p["offset"]
            holes = [(x + axis[0], y + axis[1], 1.2) for x, y, _ in p["pivots"]]
            if key == "tail":
                hx, hy = Polygon(p["profile"]).representative_point().coords[0]
                holes.append((hx + axis[0], hy + axis[1], 1))
            blank = cut(parts[key], holes)
            weighted = [blank]
            if actor == "pip":
                ear = parts["ear"]
                hx, hy = data["ear"]["offset"]
                weighted.append(cut(ear, [(hx, hy, 1.2), (*ear.centroid.coords[0], 1)]))
            area = sum(s.area for s in weighted)
            cx, cy = [
                sum(getattr(s.centroid, d) * s.area for s in weighted) / area
                for d in ["x", "y"]
            ]
            valid = [
                (cx, y)
                for y in np.arange(cy + 6, blank.bounds[3], 0.5)
                if blank.contains(Point(cx, y).buffer(5.9))
                and parts["body"].distance(Point(cx, y)) > 6
            ]
            assert valid, (actor, key, cx, cy)
            pivot = valid[-1]
            eyes.append(pivot)
            way = [axis]
            if key == "tail":
                sign = 1 if actor == "sand" else -1
                way += [
                    (axis[0] + 16 * sign, axis[1] + 16),
                    (pivot[0] - 6 * sign, pivot[1] - 13),
                ]
            holder = union_all([holder, LineString([(0, by), *way, pivot]).buffer(5.2)])
            result = export(key, parts[key], holes + [(pivot[0], pivot[1], 1.2)])
            near = ["leg-2", "leg-4"] if dog else ["left-upper", "right-upper"]
            close = min(
                rotate(result, a, origin=pivot).distance(parts[n])
                for n in near
                for a in range(-8, 9)
            )
            if actor == "mar":
                # Mar's braid crosses her sleeve. The 7.8 mm pad lifts it in front
                # of the 1.8 mm body + upper arm + forearm, all measured from support.
                assert min(Point(pivot).distance(parts[n]) for n in near) > 10
            else:
                assert close > 1, (actor, key, close)
            projections.append(result)
            balance = [result, *weighted[1:]]
            dx = sum((s.centroid.x - pivot[0]) * s.area for s in balance) / sum(
                s.area for s in balance
            )
            beneath = sum((pivot[1] - s.centroid.y) * s.area for s in balance) / sum(
                s.area for s in balance
            )
            assert abs(dx) < 0.01 and beneath >= 6
            record[key] = dict(
                axis=axis,
                pivot=pivot,
                below_mm=round(beneath, 1),
                original_above_mm=round(cy - axis[1], 1),
            )
    # Check the struts do not occupy the same plane as rear appendages.
    for name in (
        ["leg-1", "leg-3"]
        if dog
        else ["left-foot", "right-foot"]
        if not fly
        else ["left-fore", "left-hind", "right-fore", "right-hind"]
    ):
        span = {"leg-1": 32, "leg-3": 0, "left-foot": 4, "right-foot": 4}.get(name, 12)
        gap = min(
            rotate(parts[name], a, origin=data[name]["offset"]).distance(holder)
            for a in range(-span, span + 1)
        )
        assert gap > 0.65, (actor, name, gap)
    support = export(
        "support", holder, ties + [(x, y, 1.2) for x, y in eyes], [] if fly else eyes
    )
    audit[actor] = record
    print(actor, record)
    pdf.scale(mm, mm)
    tag(
        13,
        261,
        "ASTRARIUM     /     ADULT ROD WORKSHOP                                   BALANCE TRIAL",
        10,
        True,
    )
    tag(
        13,
        246,
        {"sand": "Sandy dog", "pied": "Pied dog"}.get(actor, actor.title()),
        22,
        True,
    )
    tag(
        13,
        236,
        "Use with the full-size filament cast. Front view, reduced for assembly. Dimensions in millimetres.",
        9,
    )
    shapes = [support, parts["body"], *projections]
    if fly:
        shapes += list(parts.values())[1:]
    if actor == "pip":
        shapes.append(parts["ear"])
    x0, y0, x1, y1 = union_all(shapes).bounds
    k = min(155 / (x1 - x0), 122 / (y1 - y0))

    def paper(x, y):
        return 105 + k * (x - (x0 + x1) / 2), 165 + k * (y - (y0 + y1) / 2)

    draw(support, "#73b4a6")
    draw(parts["body"], "#e1e9e1")
    if actor == "pip":
        draw(parts["ear"], "#ffedcc")
    for p in projections:
        draw(p, "#ffedcc")
    if fly:
        for name, row in record.items():
            draw(parts[name], "#ffedcc")
        for row in record.values():
            pdf.setStrokeColor(HexColor("#ab562f"))
            pdf.setLineWidth(0.6)
            pdf.line(*paper(*row["eye"]), *paper(*row["wing"]))
    pdf.setFillColor(HexColor("#17564e"))
    for x, y, r in ties:
        pdf.circle(*paper(x, y), 1, stroke=0, fill=1)
    for x, y in eyes:
        pdf.circle(*paper(x, y), 1.8, stroke=0, fill=1)
    tag(13, 94, "Support alone", 10, True)
    k = min(54 / (x1 - x0), 68 / (y1 - y0))
    x0, y0, x1, y1 = support.bounds
    k = min(54 / (x1 - x0), 62 / (y1 - y0))

    def paper(x, y):
        return 41 + k * (x - (x0 + x1) / 2), 53 + k * (y - (y0 + y1) / 2)

    draw(support, "#73b4a6")
    pdf.setFillColor(HexColor("#17564e"))
    for x, y in eyes:
        pdf.circle(*paper(x, y), 1.3, stroke=0, fill=1)
    tag(75, 93, "Thread spans" if fly else "Higher pivot", 11, True)
    lines = [
        "Align the four central holes behind the torso and lash",
        "through both layers to the control stick.",
    ]
    if fly:
        lines += [
            "Keep the existing wings. Run a separate line behind",
            "each wing to the support on its side. Start with",
            "the spans below, then adjust before tying off.",
            "Upper pair   %.1f mm     Lower pair   %.1f mm"
            % (record["left-fore"]["span"], record["left-hind"]["span"]),
            "Leave extra thread for knots. Lift to open, then let",
            "gravity take up slack. Do not force a wing down.",
        ]
    else:
        lines += [
            "Point the raised pads toward the audience. Replace",
            "the moving pieces shown in cream. Tie each at its",
            "new upper hole only. Leave the old low joint free.",
        ]
        if actor == "pip":
            lines += [
                "For the balance trial, tack the ear to the head in",
                "the pose shown with removable tape.",
            ]
        if actor == "mar":
            lines += [
                "The deeper pivot pad lets the braid pass in front",
                "of the sleeve. Check that the cord stays clear.",
            ]
        if dog:
            lines += ["The second raised pad supports the tail."]
        for name, row in record.items():
            lines += [
                name.title() + " centre of mass below pivot   %.1f mm" % row["below_mm"]
            ]
    for i, line in enumerate(lines):
        tag(75, 84 - i * 7, line, 10)
    tag(
        13,
        11,
        "Uniform unpainted material assumed. Check the balance again after adding thread and paint.",
        9,
    )
    pdf.showPage()
pdf.save()
(out / "balance.json").write_text(json.dumps(audit, indent=2))
