# /// script
# dependencies=["trimesh>=4.10","scipy","shapely","networkx"]
# ///
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import sys
import math
import json
import re
import trimesh as tm
from shapely import Polygon

folder = Path("artifacts/marionettes/balance")
plates = list(sorted(folder.glob("*.stl")))
assert len(plates) == 15
scores = {}
for plate in plates:
    loc = Path(sys.argv[1]) / plate.stem
    report = json.loads((loc / "result.json").read_text())
    assert report["return_code"] == 0
    (result,) = report["sliced_plates"]
    assert not result["warning_message"] and not any(
        "support" in tag.lower() for tag in result["feature_type_times"]
    )
    obj = tm.load(plate)
    assert (
        obj.is_volume and obj.bounds[0, :2].min() > 4 and obj.bounds[1, :2].max() < 176
    )
    gcode = (loc / "plate_1.gcode").read_text().split("; Z_HEIGHT: ")[1:]
    assert len(gcode) == round(obj.extents[2] * 5)
    checked = 0
    for i, layer in enumerate(gcode[1:], 1):
        start = []
        x = y = None
        outer = False
        for line in layer.splitlines():
            if line.startswith("; FEATURE:"):
                outer = line.startswith("; FEATURE: Outer wall")
            if line.startswith(("G1 ", "G2 ", "G3 ")):
                values = dict(re.findall(r"([XY])([-.\d]+)", line))
                if "X" in values:
                    x = float(values["X"])
                if "Y" in values:
                    y = float(values["Y"])
            if (
                outer
                and (
                    line.startswith("G1 E") or line.startswith("; FEATURE: Outer wall")
                )
                and None not in (x, y)
            ):
                start.append((x, y))
        holes = [
            Polygon(q[:, :2])
            for q in obj.section([0, 0, 1], [0, 0, 0.2 * i + 0.1]).discrete
            if Polygon(q[:, :2]).area < 5
        ]
        assert holes
        for hole in holes:
            u, v = hole.centroid.coords[0]
            r = round(math.sqrt(hole.area / math.pi), 1)
            assert (
                min(abs(math.hypot(x - u, y - v) - r - 0.21) for x, y in start) < 0.08
            ), (plate, i, u, v)
            checked += 1
    scores[plate.stem] = dict(
        sampled_bore_layers=checked,
        grams=round(result["filaments"][0]["total_used_g"], 2),
        minutes=round(result["total_predication"] / 60, 1),
    )
print(sum(s["sampled_bore_layers"] for s in scores.values()))
guide = """ASTRARIUM   /   Optional balance trials for the full-size filament rod puppets

This supplement fits the 1.8 mm thick full-size rod cast. It does not fit the tabletop miniature or the print-in-place marionettes. Adults assemble and operate these prototypes. Keep tools, cords and loose pieces away from children.

Begin with Mimo. Print mimo-support and mimo-head at 100% in mm on the supplied flat faces. Use the existing torso and limbs. Skip the original head. Set the support behind the torso with the raised pad facing forward. Stack the four centre holes and lash both layers to the main stick. Pass a loose thread pivot through the new upper head hole and the raised pad. Tie stopper knots wider than the bores. Keep the old low neck holes unconnected. Joining both would lock the head. Check that knots do not pull through and trim thread ends.

For each other upright figure use its own support and head. Pip's ear must be held in the illustrated pose for this calculation. Tack the ear in place with removable tape during the balance trial. For either dog replace both head and tail, mounting both in front of the matching support pads. Keep leg 1 and 3 behind the body and 2 and 4 in front. Use the upper suspension holes, leaving the previous head and tail pivots free. The free holes can be used for short control loops. The old holes are not the new pivot locations.

Lula uses only lula-support plus her original body and wings. First tie four independent threads to the support before it goes behind the body. Route them along the back to each existing wing tie. Keep a clear path around the pivots. The diagram gives straight-line spans. Allow slack for threading and adjust before tying off. Do not tension both ends rigidly. Gravity can lower a wing only until the line is taut.

Bench test before painting. Hold the support upright. Nudge a supported piece a few degrees to each side and let go. Observe rubbing, tipping and the angle at rest. Repeat 20 times and once again with paint, cloth and thread fitted. Check for cracks, loose knots and interference. If motion binds, stop and inspect it. Record failures and material. The calculations assume uniform density and ideal pivots. Actual colour layers, knots, friction and filament can change the balance. Physical tests are pending.

Estimates use generic PLA, A1 mini, 0.4 mm nozzle and 0.2 mm layers. Use an appropriate profile and re-slice for bamboo-filled filament.
"""
for name, s in scores.items():
    guide += f"{name:18} {s['grams']:5.1f} g   {s['minutes']:5.1f} min\n"
with ZipFile(folder.parent / "Astrarium-balance.zip", "w", ZIP_DEFLATED) as z:
    z.writestr("START-HERE.txt", guide)
    z.writestr("slicer-checks.json", json.dumps(scores, indent=2))
    for f in plates + [folder / "Balance.pdf", folder / "balance.json"]:
        z.write(f, f.name)
