# /// script
# dependencies = ["shapely>=2"]
# ///
"""Planar motion envelope for the adult, thread-pivot rod cast."""

from pathlib import Path
import json
import math
import itertools
import sys
from shapely import Polygon
from shapely.affinity import affine_transform

art = Path("artifacts/marionettes/rod-art")


def layer(key):
    if key == "body" or key.endswith("-shin") or key == "ear":
        return 0
    if key == "head" or key.endswith("-upper") or key in ("leg-2", "leg-4"):
        return 1
    if key.endswith("-paw"):
        return 2
    return -1


def angle(actor, key, phase):
    side = -1 if key.startswith("left") else 1
    flip = -1 if actor in ("bruno", "mar", "pied") else 1
    lift = math.sin(phase * math.pi)
    if actor == "lula":
        return side * lift * (14 if key.endswith("fore") else -12)
    if actor in ("sand", "pied"):
        return flip * {
            "head": -10 * lift,
            "tail": 18 * math.sin(phase * 4 * math.pi),
            "leg-1": -32 * lift,
        }.get(key, 0)
    if key == "head":
        return flip * lift * (-8 if actor != "bruno" else 6)
    if key == "ear":
        return -26 * lift
    if key.endswith("-upper") or key.endswith("-paw"):
        if side < 0 and actor in ("pip", "mar"):
            return 0
        if key.endswith("-upper"):
            return (
                side
                * flip
                * lift
                * {"pip": 45, "mimo": 64, "bruno": 80, "mar": 85}[actor]
            )
        return (
            side
            * flip
            * lift
            * (34 + 16 * math.sin(phase * math.pi * 5) if actor == "mar" else 18)
        )
    if key.endswith("-foot"):
        return side * flip * 4 * lift
    return 0


def pose(actor, parts, f):
    result = {}
    for name, p in parts.items():
        a = math.radians(angle(actor, name, f))
        x, y = p["offset"]
        parent = p["parent"]
        if parent:
            px, py, r, _ = result[parent]
            dx = x - parts[parent]["offset"][0]
            dy = y - parts[parent]["offset"][1]
            x = px + dx * math.cos(r) - dy * math.sin(r)
            y = py + dx * math.sin(r) + dy * math.cos(r)
            a += r
        shape = affine_transform(
            p["shape"], [math.cos(a), -math.sin(a), math.sin(a), math.cos(a), x, y]
        )
        result[name] = x, y, a, shape
    return result


if __name__ == "__main__":
    if len(sys.argv) > 1:
        art = Path(sys.argv[1])
    fail = []
    for actor in ["pip", "mimo", "bruno", "mar", "lula", "sand", "pied"]:
        parts = {
            p["name"]: p
            for p in json.loads((art / (actor + "-profiles.json")).read_text())
        }
        for p in parts.values():
            p["shape"] = Polygon(p["profile"])
        pairs = [
            (a, b) for a, b in itertools.combinations(parts, 2) if layer(a) == layer(b)
        ]
        worst = {}
        for step in range(121):
            points = pose(actor, parts, step / 120)
            for a, b in pairs:
                pa, pb = points[a][-1], points[b][-1]
                gap = pa.distance(pb)
                worst[a, b] = min(worst.get((a, b), (float("inf"),)), (gap, step))
        print(
            actor,
            sorted((round(d, 2), a, b, i) for (a, b), (d, i) in worst.items())[:3],
        )
        fail.extend((actor, a, b, d, i) for (a, b), (d, i) in worst.items() if d < 1)
    assert not fail, fail
