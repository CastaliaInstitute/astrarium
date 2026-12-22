#!/usr/bin/env python3
"""Match Gaia bright-star astrometry to the bundled HYG 3D star field."""
import json
import math
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SKY = os.path.join(ROOT, "player", "app", "src", "main", "assets", "sky")
BASE = os.path.join(ROOT, "player", "catalog-source", "stars3d.json")
GAIA = os.path.join(SKY, "stars.json")
OUT = os.path.join(SKY, "gaia3d-motion.json")
MAX_SEPARATION_DEG = 0.5


def unit(ra_hours, dec_degrees):
    ra, dec = math.radians(ra_hours * 15.0), math.radians(dec_degrees)
    return (math.cos(dec) * math.cos(ra), math.cos(dec) * math.sin(ra), math.sin(dec))


def main():
    with open(BASE) as f:
        base = json.load(f)["stars"]
    with open(GAIA) as f:
        gaia = json.load(f)["stars"]
    distances = []
    directions = []
    for row in base:
        x, y, z = map(float, row[:3])
        distance = math.sqrt(x * x + y * y + z * z)
        distances.append(distance)
        directions.append((x / distance, y / distance, z / distance) if distance > 0 else (0.0, 0.0, 0.0))

    pairs = []
    limit = math.cos(math.radians(MAX_SEPARATION_DEG))
    for row in gaia:
        if len(row) < 8 or not (row[4] or row[5]) or row[6] <= 0:
            continue
        vector = unit(row[0], row[1])
        best_index, best_dot = -1, limit
        for index, (direction, distance) in enumerate(zip(directions, distances)):
            if distance <= 0 or distance >= 50_000 or not 0.5 <= distance / row[6] <= 2.0:
                continue
            dot = sum(a * b for a, b in zip(vector, direction))
            if dot > best_dot:
                best_index, best_dot = index, dot
        if best_index >= 0:
            pairs.append((best_dot, best_index, row))

    pairs.sort(reverse=True, key=lambda item: item[0])
    assigned = set()
    matches = []
    for _, index, row in pairs:
        if index in assigned:
            continue
        assigned.add(index)
        # Gaia catalog coordinates are RA hours, matching stars.json's storage convention.
        matches.append([index, row[0], row[1], row[2], row[3], row[4], row[5], row[6], row[7],
                        row[8] if len(row) > 8 else None])
    document = {
        "schemaVersion": 1,
        "source": "Gaia DR3 bright-star catalog matched to HYG 3D stars",
        "referenceEpoch": "J2016.0",
        "coordinate": "ICRS",
        "maximumMatchSeparationDeg": MAX_SEPARATION_DEG,
        "distanceRatioRange": [0.5, 2.0],
        "radialVelocityUnits": "km/s; null when unmeasured",
        "matches": matches,
    }
    with open(OUT, "w") as f:
        json.dump(document, f, separators=(",", ":"))
    print(f"Matched {len(matches)} Gaia stars into the HYG 3D catalog: {OUT}")


if __name__ == "__main__":
    main()
