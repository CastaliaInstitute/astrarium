# /// script
# dependencies=["trimesh>=4.10","numpy","shapely>=2","networkx","scipy"]
# ///
"""Compare nominal hole centres to outer wall paths on interior layers."""

import json
import re
import sys
import math
from pathlib import Path
import trimesh as tm
from shapely import Polygon

root = Path("artifacts/marionettes")
dest = Path(sys.argv[1])
holes = {
    k: v["centres"]
    for k, v in json.loads((root / "filament-cast/inventory.json").read_text()).items()
}
stats = json.loads((root / "first-flights/geometry.json").read_text())
for f in sorted((root / "combined").glob("*.stl")):
    section = tm.load(f).section([0, 0, 1], [0, 0, 1.2])
    circles = [Polygon(line[:, :2]) for line in section.discrete]
    holes[f.stem] = [
        (p.centroid.x, p.centroid.y, 1.2) for p in circles if 4.3 < p.area < 4.7
    ]
    assert len(holes[f.stem]) == stats[f.stem]["holes"] + 4


def check(folder, actor):
    data = json.loads((folder / "result.json").read_text())
    (plate,) = data["sliced_plates"]
    assert data["return_code"] == 0 and not plate["warning_message"]
    code = (folder / "plate_1.gcode").read_text()
    width = float(re.search(r"; outer_wall_line_width = ([.\d]+)", code)[1])
    count = 0
    for layer in code.split("; Z_HEIGHT: ")[1:]:
        z = float(layer.splitlines()[0])
        if not 0.6 <= z <= (2.2 if actor in stats and actor != "test" else 1.6):
            continue
        walls = []
        x = y = None
        outer = False
        for line in layer.splitlines():
            if line.startswith("; FEATURE:"):
                outer = line.startswith("; FEATURE: Outer wall")
            if line.startswith(("G1 ", "G2 ", "G3 ")):
                pos = dict(re.findall(r"([XY])([-.\d]+)", line))
                x = float(pos.get("X", x or 0))
                y = float(pos.get("Y", y or 0))
            if outer and x is not None and y is not None:
                walls.append((x, y))
        for u, v, r in holes[actor]:
            gap = min(abs(math.hypot(u - x, v - y) - r - width / 2) for x, y in walls)
            assert gap < 0.08, (actor, z, u, v, r, gap)
            count += 1
    assert count >= len(holes[actor]) * 3
    return [
        round(plate["filaments"][0]["total_used_g"], 2),
        round(plate["total_predication"] / 60, 1),
        count,
    ]


report = {}
for size in sys.argv[2:]:
    report[size] = {k: check(dest / size / k, k) for k in holes}
    print(size, sum(x[2] for x in report[size].values()))
(dest / "summary.json").write_text(json.dumps(report, indent=2))
