# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy","shapely>=2.0","trimesh>=4.10","scipy","networkx"]
# ///
"""Rebuild with uv run scripts/marionette_kit.py [--render] from the repo root."""

from pathlib import Path
import json
import math
import shutil
import sys
import subprocess
from html import escape
import zipfile
import numpy as np
from shapely import Polygon, Point
from shapely.affinity import translate
import trimesh as tm
from marionette_motion import motion
from marionette_layout import cast, dogs, add_rig
from itertools import combinations

folder = Path("artifacts/marionettes")
src = Path("models/marionettes")
kit = folder / "first-flights"
kit.mkdir(exist_ok=True)
shutil.copytree(src, kit / "source", dirs_exist_ok=True)
plates = kit / "plates"
plates.mkdir(exist_ok=True)
for actor in (*cast, "handle", "cord-test"):
    if "--render" in sys.argv:
        model = src / (
            "cord-test.scad" if actor == "cord-test" else "first-flights.scad"
        )
        subprocess.run(
            [
                "openscad",
                "-D",
                f'actor="{actor}"',
                "-o",
                plates / (actor + ".stl"),
                model,
            ],
            check=True,
        )


def cut(mesh, z):
    section = mesh.section([0, 0, 1], [0, 0, z])
    if section is None:
        return []
    loops = [Polygon(p[:, :2]).simplify(0.007) for p in section.discrete]
    return sorted(loops, key=lambda g: -g.area)


def svgpath(poly):
    return "M" + " ".join(f"{x:.2f},{y:.2f}" for x, y in poly.exterior.coords) + "Z"


def build(actor):
    parts = add_rig(actor)
    mesh = tm.load(plates / (actor + ".stl"))
    assert mesh.is_volume
    assert (
        mesh.bounds[0, 2] == 0
        and mesh.bounds[0, :2].min() >= 0
        and mesh.bounds[1, :2].max() <= 180
    )
    pieces = list(mesh.split(only_watertight=False))
    assert len(parts) == len(pieces)
    bodies = {}
    layouts = {}
    drills = {}
    style = {
        "mar": "#c58159",
        "sand": "#d5a66a",
        "pied": "#d3d6d3",
        "pip": "#f3d6a2",
        "mimo": "#eaa444",
        "bruno": "#bf7745",
        "lula": "#94d8d1",
        "handle": "#dbbd90",
        "cord-test": "#ebcb96",
    }
    for name, (origin, anchor, holes) in parts.items():
        obj = min(
            pieces, key=lambda m: np.linalg.norm(m.bounds.mean(axis=0)[:2] - origin)
        )
        pieces.remove(obj)
        assert obj.is_volume and obj.euler_number == 2 - 2 * len(holes), (
            name,
            obj.euler_number,
        )
        outline, *inside = cut(obj, 1.2)
        assert len(inside) == len(holes)
        for index, h in enumerate(holes):
            ring = min(inside, key=lambda a: a.centroid.distance(Point(origin + h)))
            assert (
                np.linalg.norm(np.array(ring.centroid.coords[0]) - origin - h) < 0.025
            ), (actor, name, h)
            diam = math.sqrt(4 * ring.area / math.pi)
            expected = 1.6 + 0.4 * index if actor == "cord-test" else 2.4
            assert abs(diam - expected) < 0.025
        layouts[name] = outline
        delta = anchor - origin
        bodies[name] = translate(outline, *delta)
        drills[name] = holes + anchor
        if len(parts) > 1:
            out = kit / "spares" / actor
            out.mkdir(parents=True, exist_ok=True)
            translation = obj.bounds[0].copy()
            obj.apply_translation(-translation)
            obj.export(out / (name + ".stl"))
            obj.apply_translation(translation)
        plate_color = style[actor]
        if name == "body" and actor not in ("lula", "handle", *dogs):
            plate_color = {
                "mar": "#147b79",
                "pip": "#397888",
                "bruno": "#317061",
                "mimo": "#bd5634",
            }[actor]
        detail = [
            f'<path d="{svgpath(outline)}" fill="{plate_color}" stroke="#47392e" stroke-width=".5"/>'
        ]
        for z in [2.6, 4.5, 5.6]:
            if z == 2.6 and not ("fore" in name or "hind" in name):
                continue
            if z >= obj.bounds[1, 2]:
                continue
            for polygon in cut(obj, z):
                detail.append(
                    f'<path d="{svgpath(polygon)}" fill="#63462b" opacity=".7"/>'
                )
        for ring in inside:
            detail.append(
                f'<path d="{svgpath(ring)}" fill="white" stroke="#182f33" stroke-width=".45"/>'
            )
        yield name, origin, anchor, "".join(detail)
    for kind, shapes in [("plate", layouts), ("assembly", bodies)]:
        for a, b in combinations(shapes, 2):
            assert shapes[a].distance(shapes[b]) >= 0.5, (actor, kind, a, b)
    report[actor] = dict(
        components=len(parts),
        holes=sum(len(q) for q in drills.values()),
        width_mm=round(mesh.extents[0], 1),
        height_mm=round(mesh.extents[1], 1),
    )
    if actor in ("handle", "cord-test"):
        return
    links = []
    lines = []

    def join(a, b):
        links.append((a, b))

    if actor in dogs:
        join(drills["body"][0], drills["head"][0])
        join(drills["body"][1], drills["tail"][0])
        for j in range(4):
            join(drills["body"][4 + j], drills[f"leg-{j + 1}"][0])
        lines = [
            [drills["head"][1]],
            [drills["tail"][1]],
            [drills["leg-1"][1]],
            [drills["body"][2], drills["body"][3]],
        ]
    elif actor == "lula":
        for k, side in enumerate(["left", "right"]):
            for j, wing in enumerate(["fore", "hind"]):
                for h in [0, 1]:
                    join(
                        drills["body"][2 + 4 * k + 2 * j + h],
                        drills[side + "-" + wing][h],
                    )
            lines.append([drills[side + "-fore"][2], drills[side + "-hind"][2]])
        lines.extend([[drills["body"][0]], [drills["body"][1]]])
    else:
        join(drills["head"][0], drills["body"][0])
        for k, side in enumerate(["left", "right"]):
            join(drills["body"][1 + 3 * k], drills[side + "-upper"][0])
            join(drills[side + "-upper"][1], drills[side + "-paw"][0])
            join(drills["body"][3 + 3 * k], drills[side + "-foot"][0])
        lines = [
            [drills["left-paw"][1]],
            [drills["ear"][1] if actor == "pip" else drills["right-paw"][1]],
            [drills["head"][1], drills["head"][2]],
            [drills["body"][2], drills["body"][5]],
        ]
        if actor == "pip":
            join(drills["head"][3], drills["ear"][0])
    sample = motion(actor, bodies, drills, links)
    assert sample["clearance_mm"] >= 0.5, (actor, sample["closest"])
    markers = []
    for index, line in enumerate(lines):
        for point in line:
            (parent,) = [
                part
                for part, positions in drills.items()
                if any(np.array_equal(p, point) for p in positions)
            ]
            markers.append([parent, *map(float, point), index])
    sample["marks"] = markers
    motions[actor] = sample
    unassigned = {tuple(pos) for arr in drills.values() for pos in arr}

    def segment(a, b, color, width=1.2, dash=""):
        return f'<path d="M{a[0]} {a[1]} L{b[0]} {b[1]}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round" stroke-dasharray="{dash or "none"}"/>'

    for a, b in links:
        unassigned.remove(tuple(a))
        unassigned.remove(tuple(b))
        extras.append(segment(a, b, "#13333f", 1.4))
    for k, line in enumerate(lines):
        color = inks[k]
        for a in line:
            unassigned.remove(tuple(a))
        x = [-77, 77, -20, 20][k]
        if actor in dogs:
            x = [-73, 78, -32, 8][k]
            target = (x, 80)
        elif actor == "lula":
            target = [(-90, 16), (90, 16), (0, 74), (0, -81)][k]
        else:
            target = (x, 130)
        mid = target
        if len(line) > 1 and actor != "lula":
            mid = (x * 0.26, 114 if k == 2 else 95)
            if actor in dogs:
                mid = (0, 52)
            extras.append(segment(mid, target, color, 1, "2 1"))
        for a in line:
            extras.append(segment(a, mid, color, 1, "2 1"))
        label = "LRFB"[k]
        extras.append(
            f'<circle cx="{target[0]}" cy="{target[1]}" r="5.3" fill="{color}"/><text transform="translate({target[0]},{target[1]}) scale(1 -1)" text-anchor="middle" y="1.8" font-size="5" font-weight="bold" fill="white">{label}</text>'
        )
    expected = {tuple(drills["right-paw"][1])} if actor == "pip" else set()
    assert unassigned == expected, (actor, unassigned)
    report[actor].update(joints=len(links), controls=len(lines), unused=len(expected))


inks = ["#ad452b", "#106b6d", "#3753b2", "#963c78"]
report = {}
motions = {}
for actor in (*cast, "handle", "cord-test"):
    extras = []
    plate = []
    assembly = []
    for name, origin, anchor, part in build(actor):
        plate.append(part)
        x, y = anchor - origin
        assembly.append(f'<g transform="translate({x},{y})">{part}</g>')
    if actor in motions:
        motions[actor]["parts"] = dict(zip(add_rig(actor), assembly))
    for key, objects, view in [
        ("layout", plate, "0 -180 180 180"),
        (
            "rig",
            assembly + extras,
            "-102 -140 204 220" if actor not in ("lula", *dogs) else "-100 -90 200 180",
        ),
    ]:
        if key == "rig" and actor in ("handle", "cord-test"):
            continue
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view}" font-family="Arial,sans-serif"><g transform="scale(1 -1)">{"".join(objects)}</g></svg>'
        (kit / f"{actor}-{key}.svg").write_text(svg)
(kit / "geometry.json").write_text(json.dumps(report, indent=2))
print(report)


def audit_slice(actor, location):
    import re

    results = json.loads((location / "result.json").read_text())
    assert results["return_code"] == 0 and len(results["sliced_plates"]) == 1
    plate = results["sliced_plates"][0]
    assert not plate["warning_message"] and not any(
        "support" in tag.lower() for tag in plate["feature_type_times"]
    )
    gcode = (location / "plate_1.gcode").read_text()
    # Check each sampled layer above the entry chamfer and below the
    # thinnest part's upper surface, including the 2.4 mm dragonfly wings.
    checked = [step / 5 for step in range(4, 12)]
    for z in checked:
        layer = gcode.split(f"; Z_HEIGHT: {z:g}\n")[1].split("; Z_HEIGHT:")[0]
        starts = []
        for line in layer.splitlines():
            if line.startswith(("G1 ", "G2 ", "G3 ")):
                values = dict(re.findall(r"([XY])([-.\d]+)", line))
                if "X" in values:
                    x = float(values["X"])
                if "Y" in values:
                    y = float(values["Y"])
            if line.startswith("; FEATURE: Outer wall"):
                starts.append((x, y))
        for part, (origin, anchor, holes) in add_rig(actor).items():
            for index, hole in enumerate(holes):
                radius = 0.8 + 0.2 * index if actor == "cord-test" else 1.2
                d = np.linalg.norm(np.array(starts) - (origin + hole), axis=1)
                assert np.min(abs(d - radius - 0.21)) < 0.075, (
                    actor,
                    part,
                    z,
                    hole,
                    d.min(),
                )
    return dict(
        estimated_g=round(plate["filaments"][0]["total_used_g"], 2),
        estimated_minutes=round(plate["total_predication"] / 60, 1),
        layer_mm=round(results["layer_height"], 2),
        wall_loops=results["wall_loops"],
        infill_percent=results["sparse_infill_density"],
        outer_wall_layers_checked_mm=checked,
    )


if "--slices" in sys.argv:
    slices = Path(sys.argv[sys.argv.index("--slices") + 1])
    estimates = {actor: audit_slice(actor, slices / actor) for actor in report}
    (kit / "slicer.json").write_text(json.dumps(estimates, indent=2))

advice = {
    "pip": (
        "Pip the rabbit",
        "Match the shorter upper arms to the paw pieces. Tie the narrow end of the loose ear to the hole above the right eye. Leave the bottom hole on the right paw empty.",
        "Lift the right tip of the bar just enough to unfold the ear. Return it slowly, then lift the left paw. Adjust the ear line if the entire head follows.",
    ),
    "mimo": (
        "Mimo the robot scientist",
        "Turn the raised satchel toward you. Keep its diagonal strap clear of the arm loops. Both shoulders use the inner holes for lift.",
        "Raise one end of the handle and lower it. Lift both paw lines together below the handle. Both paws should drop without catching the satchel.",
    ),
    "bruno": (
        "Bruno the bear",
        "Match both rounded ears to the broad waistcoat. Route each paw string outside its elbow with the arm hanging freely.",
        "Lift both paw lines slowly together and let the paws settle. If the body rolls, shorten the slack shoulder branch before changing the paw length.",
    ),
    "mar": (
        "Mar the guide",
        "Paint the hat straw gold with a teal band. Use a coral stripe below the collar and ochre on the bag. Keep paint out of the holes. Thread the head bridle below the brim.",
        "Lift the left hand to greet the travellers. Pause. Let it fall, then extend the other hand toward the stonework. Keep the head level while changing hands.",
    ),
    "sand": (
        "Sandy rescue dog",
        "The folded ear faces the audience. Add a teal collar. Lay the four legs in a row with the toes toward the nose. The leg with two holes goes closest to the nose. Tie the neck and tail to the ends of the body.",
        "Support B first. Adjust L until the nose is level, then R until the tail rises. Keep the F line in front of the legs. Lift F just enough to offer one paw and lower it. Watch for cord rubbing.",
    ),
    "pied": (
        "Pied rescue dog",
        "Use charcoal and white for the upright ear and patches, with an orange collar. Put the two-hole leg nearest the nose. Point all toes left. Tie the hanging legs separately so they swing freely.",
        "Hold the back bridle steady with B. Use L for a small sniff and R for a wag. The front paw responds to F. Walk the handle forward slowly and stop. Check how long the legs take to settle.",
    ),
    "lula": (
        "Lula the dragonfly",
        "Work flat with the eyes at the top. Put the longer, narrower wings nearest the eyes. Use two independent loose loops per wing root. Both loops should have equal play.",
        "Support the head and tail first. Adjust each wing pair until level, then roll the controller gently. The two wings on each side should rise together. Check that their edges do not rub.",
    ),
}
guide = [
    """<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>First Flights • Workshop</title>
<style>
*{box-sizing:border-box}body{margin:auto;max-width:860px;padding:20px;font:16px/1.45 system-ui;color:#173238;background:#e9efeb}section{padding:5%;background:#fffcf3;border-radius:16px;margin-bottom:16px}h1{font:40px/1.15 Georgia;margin:12px 0 18px}h2{font-size:19px;margin:20px 0 6px}p{margin:6px 0 14px}small{color:#246c67;font-weight:bold;letter-spacing:.1em}table{width:100%;border-collapse:collapse}td,th{text-align:left;padding:5px;border-bottom:1px solid #d0d8d3}figure{margin:0;display:grid;grid-template-columns:1fr 1.22fr;align-items:center;gap:12px}svg{display:block;width:100%}figcaption{font-size:14px;text-align:center;color:#405955}.note{border-left:4px solid #be663f;padding-left:12px}.bar{display:grid;grid-template-columns:1fr 1fr;gap:5px}b{font-weight:700}li{margin-bottom:5px}
@media(max-width:560px){body{padding:6px;font-size:14px}h1{font-size:29px}figure{display:block}.bar{grid-template-columns:1fr}}
@page{margin:12mm;size:A4}@media print{body{background:white;padding:0;font-size:11pt}section{padding:0;break-after:page}section:last-child{break-after:auto}h1{font-size:25pt}figure svg{max-height:87mm}}
</style>
<section><small>ASTRARIUM &nbsp; / &nbsp; FIRST FLIGHTS &nbsp; / &nbsp; PROTOTYPE 03</small>
<h1>Four strings above the stage</h1>
<p>Adult workshop guide for seven flat-backed marionettes. Begin with Pip. Each puppet takes one plate and one separate handle. Print one handle per puppet that will appear at the same time.</p>
<p class="note">Adult-operated prototypes. Keep cords, loose pieces and tools away from young children. Inspect knots and edges before every rehearsal. The mechanisms have not yet been physically tested.</p>
<h2>Print a gauge first</h2>
<p>Use plates/cord-test.stl. From the clipped end, the bores are 1.6, 2.0, 2.4, 2.8 and 3.2 mm. The supplied puppets use 2.4 mm bores. Try a doubled strand of smooth 0.7–0.8 mm braided cord through the middle hole. Check that the cord moves freely and a bulky stopper knot holds. Change cord if either check fails.</p>
<h2>At the printer</h2>
<p>Print the plate files at 100% in millimetres, flat back down. Use a 0.4 mm nozzle, PLA, 0.2 mm layers, two walls and 15% infill. Slice for your own machine. The estimates below use Bambu Studio with an A1 mini and Generic PLA.</p>
<table><tr><th>Plate</th><th>Parts</th><th>PLA</th><th>Minutes</th></tr>"""
]
estfile = kit / "slicer.json"
for actor in ("cord-test", "handle", *cast):
    e = estimates.get(actor) if "--slices" in sys.argv else None
    count = report[actor]["components"]
    row = (
        f"<td>{e['estimated_g']:.1f} g</td><td>{e['estimated_minutes']:.0f}</td>"
        if e
        else "<td colspan='2'>Slice locally</td>"
    )
    guide.append(f"<tr><td>{actor}.stl</td><td>{count}</td>{row}</tr>")
guide.append("""</table><h2>At the bench</h2>
<p>Set out scissors, a blunt threading needle and about 5 m of cord per character. Start with 12 cm per joint loop, 25 cm per paired bridle, and four 70 cm working lines. Leave the ends long until balance is set. Fit the <a href="source/expedition-costumes.svg">optional full-size expedition costumes</a> before balancing. Colours in the drawings show separate parts and details.</p></section>
<section><small>WORKSHOP &nbsp; / &nbsp; ASSEMBLY</small><h1>String the controller</h1>
<svg viewBox="0 0 360 151"><path d="M52 76H308M180 24V128" stroke="#d8ac71" stroke-width="31" stroke-linecap="round"/>""")
for x, y, char, ink in zip([52, 308, 180, 180], [76, 76, 24, 128], "LRFB", inks):
    guide.append(
        f'<circle cx="{x}" cy="{y}" r="12" fill="{ink}"/><text x="{x}" y="{y + 4}" font-size="12" text-anchor="middle" fill="white">{char}</text>'
    )
guide.append("""</svg><p>Hold the cross flat, as seen from above. L and R are the left and right ends in the drawing. F is the front short arm, over the puppet’s face. B is the back short arm. For Lula, F points toward her eyes, B toward the tail. For dogs, L is over the nose and R over the tail.</p>
<h2>1 &nbsp; Join the dark solid pairs</h2>
<p>Lay parts face-up in the arrangement on the right of the character sheet. For each short dark connector, thread from the back of one part through the front of its neighbour, then tie the ends together behind them. Use the full-size sheet for placement. Leave each joint loose enough to swing. Use a square knot backed by an extra half hitch. Check each joint swings before continuing.</p>
<h2>2 &nbsp; Follow the coloured lines</h2>
<p>A fork is a bridle. Tie the two ends of a single 25 cm cord through the two marked holes with bulky stopper knots. Find the midpoint and tie a small loop there with both strands together. Attach one long line to that loop. For a single endpoint, run the long line directly through its hole and tie a stopper underneath.</p>
<h2>3 &nbsp; Balance low over a table</h2>
<p>Feed each long line up through its matching hole in the controller. Wrap it around the end and secure with two half hitches. Support the body first with B. Set the bar about 40 cm above the highest part. For upright figures, adjust F until the neck clears the torso. Add L and R with slight slack. For dogs, use L for the head, R for the tail and F for the paw. For Lula, tension F and B together before attaching the wings. Secure the free ends before lifting.</p>
<p class="note">Dashed paths show connections, not literal string angles. Keep the shoulder bridle behind the head and the head bridle in front. At crossings, the lines pass freely without knots. The head can tilt and settle. A precise mechanical nod would require a rigid neck pivot.</p></section>""")
for actor, (name, tip, test) in advice.items():
    labels = (
        ["left wing pair", "right wing pair", "head", "tail"]
        if actor == "lula"
        else [
            "left paw",
            "ear tip" if actor == "pip" else "right paw",
            "head bridle",
            "shoulder bridle",
        ]
    )
    if actor in dogs:
        labels = ["head", "tail", "front paw", "back bridle"]
    if actor == "mar":
        labels[:2] = ["left hand", "right hand"]
    motions[actor].update(name=name, labels=labels, tip=test)
    # Each internal SVG unit corresponds to one millimetre on the printed mat.
    art = (
        (kit / f"{actor}-rig.svg")
        .read_text()
        .split('font-family="Arial,sans-serif">', 1)[1]
        .removesuffix("</svg>")
    )
    origin = 135 if actor in (*dogs, "lula") else 164
    mat = f"""<!doctype html><html lang="en"><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>{escape(name)} · full-size layout</title>
    <style>
    @page{{size:auto;margin:7mm}}
    body{{margin:0;font:15px system-ui;text-align:center;color:#193b39}}
    svg{{width:min(192mm,100%);display:block;margin:auto}}
    @media print{{nav{{display:none}}svg{{width:192mm;height:250mm}}}}
    </style>
    <nav><a href="START-HERE.html">Assembly guide</a> · Print at 100% on A4 or US Letter.</nav>
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 250" font-family="Arial,sans-serif" fill="#193b39">
    <text x="3" y="9" font-size="4">FIRST FLIGHTS   /   ADULT WORKSHOP</text>
    <text x="3" y="20" font-size="8" font-weight="bold">{escape(name)}</text>
    <path d="M138 8v6m0 -3h50m0 -3v6" stroke="#193b39" stroke-width=".45"/>
    <text x="163" y="20" font-size="4" text-anchor="middle">Check 50 mm</text>
    <g transform="translate(96,{origin})">{art}</g>
    <text x="3" y="242" font-size="3.6">Set parts face up over the outlines. Join solid pairs first. Dashed lines lead to the controller.</text>
    <text x="3" y="248" font-size="3.6">Adjust the spacing until each joint swings freely. Keep loose cords and parts away from children.</text>
    </svg></html>"""
    (kit / f"{actor}-mat.html").write_text(mat)
    guide.append(
        f"<section><small>FIRST FLIGHTS &nbsp; / &nbsp; {report[actor]['joints']} JOINT LOOPS &nbsp; / &nbsp; 4 CONTROLS</small><h1>{escape(name)}</h1><p>{tip}</p><figure>"
    )
    for suffix, label in [("layout", "Print plate"), ("rig", "Joint and control map")]:
        guide.append(
            "<div>"
            + (kit / f"{actor}-{suffix}.svg").read_text()
            + f"<figcaption>{label}</figcaption></div>"
        )
    guide.append(
        f'</figure><h2><a href="{actor}-mat.html">Full-size layout</a> · Match the lines</h2><div class="bar">'
    )
    for char, col, label in zip("LRFB", inks, labels):
        guide.append(f'<div><b style="color:{col}">{char}</b> &nbsp; {label}</div>')
    guide.append(f"""</div><h2><a href="rehearse.html#{actor}">First rehearsal</a></h2><p>{test}</p><h2>Bench record</h2>
    <p>Build time ______ min &nbsp; Print time ______ min &nbsp; Actual mass ______ g</p>
    <p>Repeat the gesture 20 times. Note tangles, wear, slipping knots, unexpected twists and failure to settle. Then remove one working line and refit it without taking the body apart.</p><p>Notes <span style="display:inline-block;width:76%;border-bottom:1px solid #84908a"></span></p><p>Replacement parts are in spares/{actor}/. Left and right follow the drawing. Each spare retains its original size and bed orientation.</p></section>""")
(kit / "START-HERE.html").write_text("".join(guide) + "</html>")
template = Path(__file__).with_name("marionette_rehearsal.html").read_text()
(kit / "rehearse.html").write_text(
    template.replace(
        "__RIG_DATA__", json.dumps(motions, separators=(",", ":"))
    ).replace("__INKS__", json.dumps(inks))
)
with zipfile.ZipFile(folder / "first-flights.zip", "w", zipfile.ZIP_DEFLATED) as z:
    for item in sorted(kit.rglob("*")):
        if (
            item.is_file()
            and not item.name.startswith(".")
            and (item != estfile or "--slices" in sys.argv)
        ):
            z.write(item, item.relative_to(kit))
