# /// script
# dependencies=["trimesh>=4.10","numpy","shapely>=2","networkx","scipy"]
# ///
"""Nest one character around the controller and check the printed outlines in a local slice."""

from pathlib import Path
from itertools import combinations
import numpy as np
import trimesh as tm
from shapely import Polygon, union_all
import re
import json
import sys

root = Path("artifacts/marionettes/first-flights")
actor = sys.argv[1]
stats = json.loads((root / "geometry.json").read_text())[actor]
out = root.parent / "combined" / (actor + ".stl")
out.parent.mkdir(exist_ok=True)
layout = {
    "head": (8, 61),
    "body": (108, 64),
    "left-foot": (8, 135),
    "right-foot": (40, 135),
    "left-upper": (73, 137),
    "left-paw": (90, 137),
    "right-upper": (110, 137),
    "right-paw": (127, 137),
    "ear": (150, 127),
    "handle": (18, 8),
}
if actor != "pip":
    del layout["ear"]
if actor == "bruno":
    layout.update(
        {
            "body": (104, 64),
            "left-upper": (68, 135),
            "left-paw": (89, 135),
            "right-upper": (114, 135),
            "right-paw": (134, 135),
            "left-foot": (8, 130),
            "right-foot": (40, 130),
        }
    )
if actor == "mar":
    layout.update(
        {
            "head": (6, 59),
            "left-foot": (72, 129),
            "right-foot": (102, 129),
            "left-upper": (131, 129),
            "right-upper": (149, 129),
            "left-paw": (8, 7),
            "right-paw": (133, 7),
        }
    )
if actor in ("sand", "pied"):
    layout = {
        "handle": (18, 8),
        "body": (10, 87),
        "head": (106, 67),
        "tail": (117, 134),
        **{f"leg-{i + 1}": (10 + i * 23, 130) for i in range(4)},
    }
if actor == "lula":
    layout = {
        "handle": (18, 8),
        "body": (30, 88),
        "left-fore": (11, 124),
        "right-fore": (96, 124),
        "left-hind": (11, 149),
        "right-hind": (96, 149),
    }
pieces = []
centres = []
for name, (x, y) in layout.items():
    source = root / (
        "plates/handle.stl" if name == "handle" else f"spares/{actor}/{name}.stl"
    )
    m = tm.load(source)
    if (actor, name) in (("mar", "head"), ("lula", "body")) or (
        actor == "mar" and name.endswith("paw")
    ):
        m.apply_transform(tm.transformations.rotation_matrix(np.pi / 2, [0, 0, 1]))
    m.apply_translation([x, y, 0] - m.bounds[0])
    assert m.is_volume and m.bounds[1, :2].max() <= 175.1
    pieces.append(m)
    circles = [
        Polygon(line[:, :2]) for line in m.section([0, 0, 1], [0, 0, 1.2]).discrete
    ]
    holes = [p for p in circles if 4.3 < p.area < 4.7]
    assert len(holes) == 1 - m.euler_number // 2, name
    centres.extend(np.array(p.centroid.coords[0]) for p in holes)
assert len(centres) == stats["holes"] + 4
footprints = [
    union_all(
        [Polygon(t[:, :2]) for t in m.triangles if abs(Polygon(t[:, :2]).area) > 1e-8]
    )
    for m in pieces
]
for a, b in combinations(footprints, 2):
    assert a.distance(b) >= 2.5, (a.bounds, b.bounds, a.distance(b))
tm.util.concatenate(pieces).export(out)
loaded = tm.load(out)
assert loaded.is_volume and len(loaded.split()) == stats["components"] + 1
assert np.isclose(
    loaded.volume,
    sum(tm.load(root / f"plates/{name}.stl").volume for name in (actor, "handle")),
)
print(actor, len(pieces), len(centres), loaded.bounds)
if len(sys.argv) > 2:
    sliced = Path(sys.argv[2])
    result = json.loads((sliced / "result.json").read_text())
    plate = result["sliced_plates"][0]
    assert result["return_code"] == 0 and not plate["warning_message"]
    assert not any("support" in t.lower() for t in plate["feature_type_times"])
    code = (sliced / "plate_1.gcode").read_text()
    for z in range(4, 12 if actor == "lula" else 18):
        layer = code.split(f"; Z_HEIGHT: {z / 5:g}\n")[1].split("; Z_HEIGHT:")[0]
        starts = []
        pos = {}
        for line in layer.splitlines():
            if line.startswith(("G1 ", "G2 ", "G3 ")):
                pos.update(dict(re.findall(r"([XY])([-.\d]+)", line)))
            if line.startswith("; FEATURE: Outer wall"):
                starts.append([float(pos[k]) for k in "XY"])
        for c in centres:
            assert (
                min(abs(np.linalg.norm(np.array(starts) - c, axis=1) - 1.41)) < 0.075
            ), (z, c)
    print(
        plate["filaments"][0]["total_used_g"],
        plate["total_predication"],
        "seconds, bore checks passed",
    )
