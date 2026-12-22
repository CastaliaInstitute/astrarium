"""Verify the sliced layer paths with the bore centres from print_rod_cast."""

from zipfile import ZipFile, ZIP_DEFLATED
import json
import sys
import math
import re
from pathlib import Path

p = Path("artifacts/marionettes/filament-cast")
summary = {}
for key, item in json.loads((p / "inventory.json").read_text()).items():
    folder = Path(sys.argv[1]) / key
    report = json.loads((folder / "result.json").read_text())
    assert report["return_code"] == 0 and round(report["layer_height"], 3) == 0.2, key
    (plate,) = report["sliced_plates"]
    assert not plate["warning_message"] and not any(
        "support" in tag.lower() for tag in plate["feature_type_times"]
    ), key
    layers = (folder / "plate_1.gcode").read_text().split("; Z_HEIGHT: ")[1:]
    assert len(layers) == 9, (key, len(layers))
    for layer in layers[1:]:
        walls = []
        x = y = None
        outer = False
        for line in layer.splitlines():
            if line.startswith("; FEATURE:"):
                outer = line.startswith("; FEATURE: Outer wall")
            if line.startswith(("G1 ", "G2 ", "G3 ")):
                vals = dict(re.findall(r"([XY])([-.\d]+)", line))
                if "X" in vals:
                    x = float(vals["X"])
                if "Y" in vals:
                    y = float(vals["Y"])
            if (
                outer
                and (
                    line.startswith("G1 E") or line.startswith("; FEATURE: Outer wall")
                )
                and None not in (x, y)
            ):
                walls.append((x, y))
        for u, v, r in item["centres"]:
            error = min(abs(math.hypot(u - x, v - y) - r - 0.21) for x, y in walls)
            assert error < 0.08, (key, layer[:5], u, v, r, error)
    summary[key] = [
        round(plate["filaments"][0]["total_used_g"], 2),
        round(plate["total_predication"] / 60, 1),
    ]
print(
    len(summary),
    sum(x[0] for k, x in summary.items() if k != "test"),
    sum(x[1] for k, x in summary.items() if k != "test"),
    summary["test"],
)
(p / "slices.json").write_text(json.dumps(summary, indent=2))

report = [
    "ASTRARIUM   /   FULL-SIZE FILAMENT ROD PUPPETS",
    "",
    "Adult-operated workshop prototypes for The Serpent of Light. These are separate flat pieces joined with cord, with the same outer contours as the paper cast. They do not fit the smaller tabletop Nautilus. This edition is for colour performance in front of a projection screen. Paint interior details such as the dragonfly wing windows. The only through-holes are for pivots and ties.",
    "",
    "1   Try plates/test.stl first. It includes a spare Pip upper arm, a hand with forearm and a rectangular rod tie sample. The upper arm has two 2.4 mm pivots. Join one to the round end of the forearm, leaving the 2 mm hole near the hand for the control. Check that both pivot and tie holes pass your thread.",
    "2   Print at 100% in mm with the flat face down. Use the plate files once each for a full character. The parts folder contains individual replacements. The editable OpenSCAD sources have the original pivot coordinates, so centre them on the bed if exporting again. Re-slice after changing any dimensions. Use a profile suitable for your specific filament and nozzle.",
    "3   Open Joint-map.pdf and match each numbered pivot on the diagram to the same point on the adjoining part. Use the separate full-colour sheets for visual reference. In the filenames, paw means forearm and hand, foot means thigh, shin includes the boot. The dog legs run from nose to tail. Each profile has a plain back. Orient the parts to match the diagram before painting.",
    "4   Use strong soft thread, a blunt needle, scissors and smooth flat control sticks. Lay the head and arms over the body. Put the moving ear, wings, thighs and tail behind. Layer the shin over the thigh and the forearm over the upper arm. Alternate the legs of each dog. Join each matching pair through both holes with thread and stopper knots wider than the bores. Leave enough play for motion. Check knots cannot pull through and trim the ends.",
    "Layer order, seen from the front. Keep the thighs behind the torso, the shins in front of the thighs, and the forearms in front of the upper arms. For both dogs, place legs 1 and 3 behind the body and legs 2 and 4 in front. Keep the head in front and tail behind. Left and right wings on Lula share a single layer behind the body.",
    "Balance check. An upright head can tip under its own weight because the neck pivot is low. For a first rehearsal extend the main stick behind the head and secure the back of the head to it with removable tape, keeping the ear hinge clear. This temporarily fixes the head. If releasing the tape to try a nod, support the head separately and check for tipping first.",
    "5   Lash a narrow, flat stick to the back using both pairs of central tie holes. Secure against slipping. Use a second stick with a short thread loop through an orange attachment point. Pick a hand for a wave, the ear for listening, a dog paw or tail for greeting, or a wing for hovering. A single rod does not drive all the hinges. Keep unused tie points clear.",
    "6   Try each gesture 20 times over a table. Check for loose knots, rubbing, droop, splitting and wear before and after painting. Replace a worn line and retest. Record actual time, material and problems. Thin bamboo-filled prints and knots have not been tested on a physical printer. Keep loose parts and tools away from children.",
    "",
    "SLICER ESTIMATES   /   A1 mini, 0.4 mm nozzle, 0.2 mm layers, Generic PLA. Excludes painting and assembly. These estimates do not describe a bamboo blend.",
    "",
]
for name, (grams, minutes) in summary.items():
    report.append(f"{name:<12} {grams:6.2f} g    {minutes:6.1f} min")
(p / "START-HERE.txt").write_text("\n".join(report))
with ZipFile(p.parent / "Astrarium-filament-cast.zip", "w", ZIP_DEFLATED) as z:
    for f in sorted(p.rglob("*")):
        if f.is_file():
            z.write(f, f.relative_to(p))
    z.write(p.parent / "Astrarium-rod-puppets.pdf", "Colour-reference.pdf")

with ZipFile(p.parent / "Astrarium-boots.zip", "w", ZIP_DEFLATED) as z:
    for actor in ["pip", "mimo", "bruno", "mar"]:
        for side in ["left", "right"]:
            f = p / "parts" / f"{actor}-{side}-shin.stl"
            z.write(f, f.name)
    z.writestr(
        "START-HERE.txt",
        "For the full-size rod puppets only. Replace both shin pieces of each affected character. Match the position of the original knee holes. The heel and pivot are unchanged. Use the colour reference for orientation. No changes to the tabletop ship cast.",
    )
