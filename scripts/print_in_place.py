# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy","trimesh>=4.10","manifold3d>=3.3","scipy","networkx","shapely"]
# ///
"""Generate experimental captive joint plates from the validated cord puppets."""

from pathlib import Path
from itertools import combinations
import json
import math
import numpy as np
import trimesh as tm
from manifold3d import Manifold as M, Mesh, CrossSection as C
from marionette_layout import cast, dogs, add_rig

folder = Path("artifacts/marionettes")
src = folder / "first-flights" / "plates"
out = folder / "print-in-place"
if Path(__file__).with_name("plates").is_dir():
    src = Path(__file__).with_name("plates")
    out = Path(__file__).with_name("rebuilt")
out.mkdir(exist_ok=True)
report = {}
gap = 0.55


def slab(x, y, w, d, z, h):
    return M.cube((w, d, h)).translate((x - w / 2, y - d / 2, z))


def post(x, y, r, z, h, top=-1):
    return M.cylinder(h, r, top, 48).translate((x, y, z))


def bar(a, b, r, z, h):
    return M.hull_points(
        [
            (
                x + r * math.cos(k * math.pi / 12),
                y + r * math.sin(k * math.pi / 12),
                level,
            )
            for x, y in [a, b]
            for level in [z, z + h]
            for k in range(24)
        ]
    )


def rotate(m, pt, angle):
    x, y = pt
    return m.translate((-x, -y, 0)).rotate((0, 0, angle)).translate((x, y, 0))


def spool(p, extra):
    # Matching double tapers retain the collar both above and below the waist.
    r = 2.5 + extra
    body = post(*p, r + 1.3, 0, 1.6, r) + post(*p, r, 1.6, 0.8)
    body += post(*p, r, 2.4, 1.6, r + 1.3)
    return body + post(*p, r + 1.3, 4, 1)


def swivel(parent, child, a, p):
    axis = np.array(a) - p
    length = np.linalg.norm(axis)
    direction = axis / length
    # Short bridge joins the spool to a bed-supported pedestal on the parent.
    # Preserve the original hole centre on the moving part.
    pad = p + direction * 12.6
    base = bar(a, pad, 3.3, 0, 4) + post(*pad, 3.25, 0, 6.6)
    bridge = bar(p, pad, 2.65, 4.6, 2)
    parent = (parent + base - post(*p, 7.12, -1, 9)) + spool(p, 0) + bridge
    child = (child + post(*p, 6.5, 0, 4)) - spool(p, gap)
    child -= post(*p, 8.5, 4, 5)
    return parent, child


def load(actor):
    parts = add_rig(actor)
    pieces = list(tm.load(src / (actor + ".stl")).split(only_watertight=False))
    objects = {}
    holes = {}
    for name, (origin, anchor, drills) in parts.items():
        item = min(
            pieces, key=lambda m: np.linalg.norm(m.bounds.mean(axis=0)[:2] - origin)
        )
        pieces.remove(item)
        item.apply_translation([*(anchor - origin), 0])
        solid = M(
            Mesh(
                np.array(item.vertices, dtype=np.float32),
                np.array(item.faces, dtype=np.uint32),
            )
        )
        assert solid.volume() > 0, (actor, name, solid.status())
        holes[name] = drills + anchor
        objects[name] = solid
    return objects, holes


def prepare(actor):
    m, h = load(actor)
    links = []
    keep = []
    if actor in dogs:
        links = [("body", 0, "head", 0), ("body", 1, "tail", 0)]
        links.extend(("body", 4 + j, f"leg-{j + 1}", 0) for j in range(4))
    elif actor != "lula":
        links = [("body", 0, "head", 0)]
        for j, side in enumerate(["left", "right"]):
            links += [
                ("body", 1 + j * 3, side + "-upper", 0),
                (side + "-upper", 1, side + "-paw", 0),
                ("body", 3 + j * 3, side + "-foot", 0),
            ]
        if actor == "pip":
            links.append(("head", 3, "ear", 0))
    used = {(part, k) for a, i, b, j in links for part, k in [(a, i), (b, j)]}
    for part, drills in h.items():
        for k, point in enumerate(drills):
            if (
                (part, k) in used
                or (actor == "pip" and part == "right-paw" and k == 1)
                or (actor == "lula" and (k >= 2 if part == "body" else k < 2))
            ):
                m[part] += post(
                    *point, 1.84, 0, 4 if actor != "lula" or part == "body" else 2.4
                )
            else:
                keep.append(point)
    for a, i, b, j in links:
        m[a], m[b] = swivel(m[a], m[b], h[a][i], h[b][j])
    return m, h, links, keep


def wing_joint(body, wing, cy):
    # Hinge axis parallel to Y. Bridge the octagonal shaft between two
    # cheeks. A peaked bore roof keeps the upper spans short.
    def prism(points, length):
        return (
            C([points])
            .extrude(length)
            .rotate((90, 0, 0))
            .translate((20, cy + length / 2, 0))
        )

    for sign in (-1, 1):
        body += slab(15, cy + sign * 7.1, 18.4, 4, 0, 7.4)
    shaft = prism(
        [
            (-0.8, 1.8),
            (0.8, 1.8),
            (1.65, 2.65),
            (1.65, 4.15),
            (0.8, 5),
            (-0.8, 5),
            (-1.65, 4.15),
            (-1.65, 2.65),
        ],
        12,
    )
    body += shaft
    tunnel = prism(
        [
            (-2.45, 1.0),
            (2.45, 1.0),
            (2.45, 4.4),
            (0.7, 6.15),
            (-0.7, 6.15),
            (-2.45, 4.4),
        ],
        12,
    )
    wing -= slab(12, cy, 29, 28, -1, 10)
    wing += slab(24.5, cy, 10, 8.8, 0, 2.4)
    wing += slab(20, cy, 8.4, 8.8, 0, 7.4)
    return body, wing - tunnel


def wing_set(m):
    for s, side in [(-1, "left"), (1, "right")]:
        for name, cy in [("fore", 24.5), ("hind", 0.5)]:
            key = side + "-" + name

            def flip(o):
                return o if s > 0 else o.mirror((1, 0, 0))

            body, wing = wing_joint(flip(m["body"]), flip(m[key]), cy)
            m["body"], m[key] = flip(body), flip(wing)


def sampler():
    fixed, moving = swivel(
        slab(-15, 0, 11, 14, 0, 4), bar((0, 0), (16, 0), 5, 0, 4), (-14, 0), np.zeros(2)
    )
    base, flap = wing_joint(slab(6, 0, 8, 18, 0, 4), slab(33, 0, 17, 13, 0, 2.4), 0)
    return dict(
        fixed=fixed,
        moving=moving,
        base=base.translate((-20, 22, 0)),
        flap=flap.translate((-20, 22, 0)),
    )


def flap(obj, x, angle):
    return obj.translate((-x, 0, -3.4)).rotate((0, angle, 0)).translate((x, 0, 3.4))


def verify(actor, m, h, links):
    results = []
    if actor == "lula":
        for wing in list(m)[1:]:
            x = h[wing][0][0]
            for angle in range(-45, 46, 3):
                distance = flap(m[wing], x, angle).min_gap(m["body"], 1)
                results.append((distance, wing, angle))
    else:
        for a, i, b, j in links:
            lo, hi = -10, 10
            if b == "ear":
                lo, hi = -80, 5
            if b == "tail":
                lo, hi = -25, 25
            if b == "head" and actor in dogs:
                lo, hi = -5, 22
            if b.startswith("leg"):
                lo, hi = (-55, 4) if b == "leg-1" else (-3, 3)
            if b.endswith("upper") or b.endswith("paw"):
                lo, hi = (-95, 0) if b.startswith("left") else (0, 95)
            for angle in range(lo, hi + 1, 2):
                distance = rotate(m[b], h[b][j], angle).min_gap(m[a], 1)
                results.append((distance, b, angle))
    assert results and min(results)[0] >= 0.32, (actor, min(results))
    return dict(
        sampled_positions=len(results), sampled_minimum_mm=round(min(results)[0], 3)
    )


def sketch(actor, solids, center, keep):
    svg = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180" font-family="Arial,sans-serif"><g transform="translate(0 180) scale(1 -1)">'
    ]

    def path(section, ink):
        d = "".join(
            "M"
            + " ".join(f"{x + center[0]:.2f},{y + center[1]:.2f}" for x, y in loop)
            + "Z"
            for loop in section.to_polygons()
            if len(loop) > 2
        )
        svg.append(
            f'<path d="{d}" fill-rule="evenodd" stroke="#513d32" stroke-width=".25" fill="{ink}"/>'
        )

    for i, obj in enumerate(solids.values()):
        path(obj.slice(2), ["#b9dcd4", "#f8d490", "#efd5b9"][i % 3])
    for obj in solids.values():
        path(obj.slice(4.85), "#bb7544")
        path(obj.slice(6.3), "#807469")
    labels = (
        "BBLRF"
        if actor in dogs
        else "FBLLRR"
        if actor == "lula"
        else "FFBBLR"
        if actor != "test"
        else ""
    )
    assert len(labels) == len(keep)
    for point, label in zip(keep, labels):
        x, y = point + center
        ink = dict(L="#a13d26", R="#056b62", F="#3753b2", B="#8c336b")[label]
        svg.append(
            f'<circle cx="{x}" cy="{y}" r="4.3" fill="{ink}" stroke="white" stroke-width=".45"/><text transform="translate({x},{y}) scale(1 -1)" y="1.7" text-anchor="middle" font-size="5" fill="white">{label}</text>'
        )
    svg.append("</g></svg>")
    (out / (actor + ".svg")).write_text("".join(svg))


def audit_slices(location):
    import re

    for actor, info in report.items():
        files = location / actor
        result = json.loads((files / "result.json").read_text())
        (plate,) = result["sliced_plates"]
        assert result["return_code"] == 0 and not plate["warning_message"]
        assert not any("support" in k.lower() for k in plate["feature_type_times"])
        assert "Bridge" in plate["feature_type_times"]
        assert abs(result["layer_height"] - 0.2) < 1e-4
        code = (files / "plate_1.gcode").read_text()
        for z in [0.8, 1.2, 1.6, 2.0, 2.2]:
            layer = code.split(f"; Z_HEIGHT: {z:g}\n")[1].split("; Z_HEIGHT:")[0]
            starts = []
            x = y = None
            for line in layer.splitlines():
                if line.startswith(("G1 ", "G2 ", "G3 ")):
                    xy = dict(re.findall(r"([XY])([-.\d]+)", line))
                    if "X" in xy:
                        x = float(xy["X"])
                    if "Y" in xy:
                        y = float(xy["Y"])
                if line.startswith("; FEATURE: Outer wall"):
                    if x is not None and y is not None:
                        starts.append((x, y))
            for pt in info["controls"]:
                distance = np.linalg.norm(np.array(starts) - pt, axis=1)
                assert np.min(abs(distance - 1.41)) < 0.08, (
                    actor,
                    z,
                    pt,
                    distance.min(),
                )
            if z == 2:
                for pt in info["spool_centres"]:
                    distance = np.linalg.norm(np.array(starts) - pt, axis=1)
                    for r in [2.5 - 0.21, 2.5 + gap + 0.21]:
                        assert min(abs(distance - r)) < 0.1, (
                            actor,
                            pt,
                            r,
                            sorted(distance)[:3],
                        )
        info.update(
            estimated_g=round(plate["filaments"][0]["total_used_g"], 2),
            estimated_minutes=round(plate["total_predication"] / 60, 1),
        )


def save(actor, m, keep, hinges, spools):
    solids = []
    for name, o in m.items():
        assert len(o.decompose()) == 1, (
            actor,
            name,
            "disconnected",
            len(o.decompose()),
        )
        raw = o.to_mesh()
        mesh = tm.Trimesh(raw.vert_properties[:, :3], raw.tri_verts)
        assert mesh.is_volume, (actor, name, mesh.is_watertight)
        assert abs(mesh.bounds[0, 2]) < 0.001
        solids.append(mesh)
    d, a, b = min((m[a].min_gap(m[b], 2), a, b) for a, b in combinations(m, 2))
    print(actor, "gap", round(d, 3), a, b)
    assert d >= 0.34
    plate = tm.util.concatenate(solids)
    assert max(plate.extents[:2]) < 175, (actor, plate.extents)
    center = 90 - plate.bounds.mean(axis=0)[:2]
    plate.apply_translation([*center, 0])
    plate.export(out / (actor + ".stl"))
    reread = tm.load(out / (actor + ".stl"))
    assert reread.is_volume and len(reread.split(only_watertight=False)) == len(m)
    sketch(actor, m, center, keep)
    report[actor] = dict(
        spool_centres=[(p + center).round(2).tolist() for p in spools],
        parts=len(m),
        joints=hinges,
        minimum_gap_mm=round(d, 3),
        size_mm=plate.extents.round(2).tolist(),
        controls=[(p + center).round(2).tolist() for p in keep],
    )


def package():
    import shutil
    from zipfile import ZipFile, ZIP_DEFLATED

    names = {
        "pip": "Pip",
        "bruno": "Bruno",
        "mimo": "Mimo the robot scientist",
        "lula": "Lula",
        "mar": "Mar",
        "sand": "Sandy dog",
        "pied": "Pied dog",
    }
    guide = [
        """<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>First Flights · Captive joints</title>
    <style>
    *{box-sizing:border-box}body{font:16px/1.5 system-ui;background:#e9ece3;color:#183735;margin:0}
    main{max-width:880px;margin:auto;padding:2%}section{background:#fffdf6;padding:5%;border-radius:18px;margin-bottom:20px}
    h1,h2{font:36px Georgia;margin:10px 0}h2{font-size:25px}small{letter-spacing:.13em;font-weight:bold;color:#98522c}
    a{color:#07645e;font-weight:bold}img{width:100%;max-height:400px}nav{display:flex;gap:15px;flex-wrap:wrap}
    ul,ol{padding-left:22px}li{margin-bottom:8px}aside{background:#ebe9d6;padding:14px;border-radius:10px}
    img.sample{width:38%;float:right;max-height:200px;margin:8px}b{color:#15554d}
    @page{size:A4;margin:14mm}@media print{body{font-size:11pt;background:white}section{padding:0;break-after:page}section:last-child{break-after:auto}img{max-height:100mm}nav{display:none}}
    </style><main><section><small>FIRST FLIGHTS &nbsp; / &nbsp; ADULT WORKSHOP &nbsp; / &nbsp; 01</small>
    <h1>Print the puppet in place</h1>
    <p>The mechanism prints connected. Add four working lines for string performance. This experimental design has not been physically tested. Adult operation only. Keep loose parts and cord away from young children.</p>
    <img class="sample" src="test.svg" alt="Hinge above swivel">
    <h2>Start with two joints</h2>
    <p>Print <a href="test.stl">test.stl</a> first. The two separate samples share a plate. The lower joint swivels flat like Pip’s ear. The upper hinge flaps like Lula’s wings.</p>
    <ol><li>Use the supplied orientation at 100% in millimetres. Keep the STL as one object. Do not split, rearrange shells, fill gaps or fuse the meshes.</li>
    <li>Start with PLA, a 0.4 mm nozzle, 0.2 mm layers, two walls and 15% infill. Leave supports, raft and brim off. Check the slicer preview for separate joint walls and clear gaps under the short bridges.</li>
    <li>After cooling, lift the samples by their bases. Try a small movement by hand. A fused joint, split, loose pin or dragging bridge is a failed test. Stop rather than forcing it. Check the first layer and bridge quality before printing a body.</li></ol>
    <aside>The swivel has 0.55 mm nominal radial clearance. Both joint types depend on short bridges. Successful slicing does not prove free motion. Print one small sample after any change in material or settings.</aside>
    <h2>Fit the controller</h2>
    <p>Print <a href="handle.stl">handle.stl</a> separately. Use the <a href="cord-test.stl">cord gauge</a> to try smooth 0.7–0.8 mm braided cord and a stopper knot in the middle 2.4 mm bore. Use scissors and a blunt threading needle.</p>
    <p>Hold the cross flat. L and R are its long ends as drawn. F and B are the short ends toward the front and back of the puppet. For the dogs, L is over the nose. For Lula, F goes toward the eyes.</p>
    <nav>"""
    ]
    for key, name in names.items():
        guide.append(f'<a href="#{key}">{name}</a>')
    guide.append("</nav></section>")
    for actor in cast:
        row = report[actor]
        info = (
            f"{row['estimated_minutes']:.0f} min · {row['estimated_g']:.1f} g PLA estimated"
            if "estimated_g" in row
            else "Slice on your printer for an estimate"
        )
        caption = (
            "L • left paw &nbsp; R • right paw &nbsp; F • head &nbsp; B • shoulders"
        )
        tip = "Support B first. Adjust F to centre the head. Lift each paw separately, then both together."
        if actor == "mar":
            caption = caption.replace("paw", "hand")
            tip = "Start with B and F supporting the body and head. Raise L to wave, lower it and lift R to point."
        if actor == "pip":
            caption = caption.replace("right paw", "ear tip")
            tip = "The movable ear prints folded outward. Support B and F first. Raise the ear with R. Only the left paw has a working line."
        if actor in dogs:
            caption = "L • head &nbsp; R • tail &nbsp; F • front paw &nbsp; B • back"
            tip = "Support B first. Adjust L and R until the muzzle and tail rest naturally. Keep F in front of the body. Lift the paw gently."
        if actor == "lula":
            caption = "L • left wing pair &nbsp; R • right wing pair &nbsp; F • head &nbsp; B • tail"
            tip = "Hold the body level on F and B. Raise L and R a little at a time. Lift the wings out of the page. Do not twist them in the plane of the sheet."
        guide.append(f'''<section id="{actor}"><small>CAPTIVE JOINTS &nbsp; / &nbsp; {row["joints"]} PIVOTS</small>
        <h1>{names[actor]}</h1><a href="{actor}.stl">{actor}.stl</a> · {info}
        <img src="{actor}.svg" alt="Attachment points for {names[actor]}">
        <aside>{caption}</aside>
        <h2>String only the coloured points</h2>
        <p>The grey bridges retain the pivots. Leave them intact. Cut four working lines of about 70 cm. For a repeated letter, join those holes with the ends of one 25 cm cord and tie a loop at its midpoint. Attach one working line there. At a single dot, thread the working line directly and knot underneath.</p>
        <p>Start with the cross roughly 40 cm above the highest point. Feed the lines through their matching holes and secure each with two half hitches. Keep the ends long until balanced.</p>
        <p>{tip}</p>
        <p>Work low over a table. Check for binding and loose parts before each use. Repeat the gesture 20 times and record wear or sticking. A broken captive joint may require reprinting the whole puppet.</p></section>''')
    (out / "START-HERE.html").write_text("".join(guide) + "</main></html>")
    for plate in ("handle", "cord-test"):
        shutil.copyfile(src / (plate + ".stl"), out / (plate + ".stl"))
    with ZipFile(out.with_suffix(".zip"), "w", ZIP_DEFLATED) as z:
        for f in sorted(out.iterdir()):
            if f.suffix in (".html", ".stl", ".svg", ".json"):
                z.write(f, f.name)
        for name in ("print_in_place.py", "marionette_layout.py"):
            z.write(Path(__file__).with_name(name), "source/" + name)
        for plate in src.glob("*.stl"):
            z.write(plate, "source/plates/" + plate.name)
        z.writestr(
            "source/README.txt",
            "Run uv run print_in_place.py from the source folder. Outputs go in rebuilt. Source plates are inputs only. Print the STLs at the root of the original kit for captive joints. Re-slice any changes and test them before use.",
        )


if __name__ == "__main__":
    for actor in cast:
        m, h, links, keep = prepare(actor)
        if actor == "lula":
            wing_set(m)
        tests = verify(actor, m, h, links)
        if actor == "pip":
            m["ear"] = rotate(m["ear"], h["ear"][0], -78)
            keep[-1] = h["ear"][0] + 32 * np.array(
                [math.sin(math.radians(78)), math.cos(math.radians(78))]
            )
        save(
            actor,
            m,
            keep,
            4 if actor == "lula" else len(links),
            [h[b][j] for a, i, b, j in links],
        )
        report[actor].update(tests)
    save("test", sampler(), [], 2, [np.zeros(2)])
    import sys

    if "--slices" in sys.argv:
        audit_slices(Path(sys.argv[sys.argv.index("--slices") + 1]))
    (out / "geometry.json").write_text(json.dumps(report, indent=2))
    package()
