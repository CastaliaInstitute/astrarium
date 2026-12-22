"""Produce the model workshop kit from the two sets of Bambu Studio slice reports."""

from pathlib import Path
import json
import sys
import zipfile

root = Path("artifacts/nautilus-model")
small, large = map(Path, sys.argv[1:3])
stats = {}
tiles = [f"{letter}{n}" for letter in "ABCD" for n in "12"]
for key in [*tiles, "seat-test", "nautilus", "nautilus-flight", "flight-handle"]:
    group = large if key in tiles or key == "seat-test" else small
    results = json.loads((group / key / "result.json").read_text())
    (item,) = results["sliced_plates"]
    assert not item["warning_message"] and results["return_code"] == 0
    assert not any(
        "support" in feature.lower() for feature in item["feature_type_times"]
    )
    stats[key] = {
        "g": item["filaments"][0]["total_used_g"],
        "min": item["total_predication"] / 60,
    }
grams = sum(stats[k]["g"] for k in tiles)
minutes = sum(stats[k]["min"] for k in tiles)
print("Tabletop hull only:", round(grams, 1), "g", round(minutes / 60, 1), "h")
(root / "estimates.json").write_text(json.dumps(stats, indent=2))


def row(key, name):
    sub = "cabin/" if key in tiles + ["seat-test"] else ""
    s = stats[key]
    return f'<tr><td><a href="{sub}{key}.stl">{key}</a></td><td>{name}</td><td>{s["g"]:.1f}</td><td>{s["min"]:.0f}</td></tr>'


names = [
    "Aft engine",
    "Rear seat and perch",
    "Front seat and controls",
    "Nose and windscreen",
]
header = "<table><tr><th>STL</th><th>Part</th><th>PLA g</th><th>Min</th></tr>"
guide = f"""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nautilus · Bench guide</title>
<style>
body{{background:#e1ebe7;color:#193936;margin:auto;max-width:810px;font:16px/1.5 system-ui}}
section{{padding:5%;background:#fffdf6;margin:18px 0}}h1,h2{{font:34px Georgia;margin:14px 0}}h2{{font-size:23px}}
a{{color:#155e60}}small{{letter-spacing:.13em}}img{{float:right;width:44%;margin-left:18px;border-radius:10px}}
table{{width:100%;border-collapse:collapse;font-size:14px}}th,td{{text-align:left;padding:5px;border-bottom:1px solid #d1ddd4}}
aside{{clear:both;padding:12px;background:#e0f0e7}}li{{margin:6px 0}}.grid{{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-bottom:14px}}.grid b{{text-align:center;color:#fcf7e4;background:#1d6969;padding:12px 2px}}.grid b:nth-child(4n+1){{background:#845333}}.grid b:nth-child(4n){{background:#ae642f}}
@media(max-width:520px){{img{{float:none;width:100%;margin:0}}td{{padding:3px}}table{{font-size:13px}}}}
@page{{size:A4;margin:13mm}}@media print{{section{{margin:0;padding:0;break-after:page}}body{{background:white;font-size:11pt}}section:last-child{{break-after:auto}}}}
</style>
<section><small>FIRST FLIGHTS &nbsp; / &nbsp; ADULT WORKSHOP</small><h1>Nautilus · Boarding the crew</h1>
<img src="crew.jpg" alt="The assembled ship with the seven puppet models">
<p><a href="index.html">Rotate the model</a> · <a href="crew.glb">Open the cabin GLB</a></p>
<p>The tabletop cutaway is 562 × 316 mm. The hull adapts Nautilus to the size of the flat print-in-place cast. Allow extra space above the seated crew for Pip’s ear and lifting out the figures.</p>
<h2>Try one seat first</h2>
<p>Print <a href="cabin/seat-test.stl">seat-test.stl</a> at 100% in millimetres. It contains a narrow seat section and two samples of the puzzle joint. Try the two tabs vertically. Lower Pip feet first into the seat, legs straight, with the narrow saddle between them. The torso should rest on the saddle without pressing on a hinge. Stop if anything binds.</p>
<aside>Prototype for adult operation. The physical fit and stability have not been tested. Keep small parts and strings away from children. Leave the large cabin on a level table. Do not lift it by its panels or suspend it.</aside>
<h2>Prepare the plates</h2>
<p>Keep each file flat as supplied. Estimates use an A1 mini profile, PLA, 0.4 mm nozzle, 0.2 mm layers, two walls, 15% infill and no supports. Slice for your printer. The eight hull sections total about {grams:.0f} g and {minutes / 60:.1f} hours, excluding tests and puppets. Mark each plate ID underneath after cooling.</p>
{header}{row("seat-test", "Seat and tab sample")}{"".join(row(k, names[i // 2]) for i, k in enumerate(tiles))}</table></section>
<section><small>FIRST FLIGHTS &nbsp; / &nbsp; LAYOUT</small><h1>Build from tail to nose</h1>
<p>View from above with the engines on the left and the windscreen on the right. Keep the flat bases on the table. Lower each matching opening over the flared tab. Start with row 1. Add row 2 in order, aligning both edges before lowering each section.</p>
<div class="grid"><b>A2</b><b>B2 · Mar</b><b>C2 · Pip</b><b>D2</b><b>A1</b><b>B1 · Mimo</b><b>C1 · Bruno</b><b>D1</b></div>
<p>Use the seven captive-joint figures in the passengers folder. The figures sit upright with their feet in the wells. The flat knees do not bend forward. Keep lines, knots and felt outside the slots. Unrigged figures are easiest to fit.</p>
<ol><li>Face all four seated puppets toward the windshield. Set their arms at their sides. Put Mimo and Mar on the raised rear seats. Add Bruno and Pip at the helm.</li>
<li>Lower the sandy dog along the outer edge of row 1 and the pied dog along row 2, feet down and faces outward. Align the dog bodies between the paired rails.</li>
<li>Lay Lula belly down between the guides behind the raised seats. Point her eyes toward the nose and spread her wings. The perch is a rest, not a locking fixture.</li></ol>
<h2>For the flying miniature</h2>
<img src="rig.jpg" alt="Four threads rising to the hand controller">
<p>Use the miniature for transitions, then return to the tabletop for boarding. Choose the solid display model or print the flight model and matching separate handle. Both are approximately 153 mm long with a flattened belly, reinforced aerial and fixed engines.</p>
<p>For the flight version use four equal lengths of cord with stopper knots under the hull. Align the wide end of the handle with the tail. Pass each cord through its matching hole, then tie off and balance just above the table. Check every knot before lifting. Use only the miniature with the controller.</p>
{header}{row("nautilus", "Display miniature")}{row("nautilus-flight", "Suspended miniature")}{row("flight-handle", "Flight controller")}</table>
<p><a href="nautilus.glb">Full-size digital ship</a> · The flight configuration measures 30.48 m from tail to nose. The STL miniature is adapted at approximately 1:200. Colours in the viewer suggest a paint scheme.</p></section></html>"""
(root / "START-HERE.html").write_text(guide)
with zipfile.ZipFile(root / "Nautilus.zip", "w", zipfile.ZIP_DEFLATED) as archive:
    for p in sorted(root.rglob("*")):
        if p.is_file() and p.suffix in (
            ".json",
            ".html",
            ".stl",
            ".glb",
            ".jpg",
            ".txt",
        ):
            archive.write(p, p.relative_to(root))
    for key in ["bruno", "pip", "lula", "mar", "mimo", "sand", "pied", "test"]:
        archive.write(
            root.parent / "marionettes" / "print-in-place" / (key + ".stl"),
            "passengers/" + key + ".stl",
        )
