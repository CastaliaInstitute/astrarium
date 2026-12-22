#!/usr/bin/env python3
"""Attach local Gaia DR3 astrometry to the browser's HYG star map."""
import csv
import glob
import json
import math
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
PWA = os.path.join(ROOT, "parent-pwa", "stars.json")
GAIA_DIR = os.path.join(ROOT, "data", "gaia")
RV_CSVS = [os.path.join(ROOT, "data", "gaia-g10-radial-velocity.csv"),
           os.path.join(ROOT, "data", "gaia-bright-radial-velocity.csv")]
CELL_DEG = 0.25
RA_CELLS = round(360 / CELL_DEG)
MAX_SEPARATION_DEG = 0.02
MAX_MAGNITUDE_DIFFERENCE = 2.5


def load_radial_velocities():
    values = {}
    # Load the expanded G<10 set first, then let the original bright set win on duplicate keys.
    for path in RV_CSVS:
        if not os.path.isfile(path):
            continue
        with open(path, newline="") as fh:
            for row in csv.DictReader(fh):
                try:
                    values[(round(float(row["ra"]), 6), round(float(row["dec"]), 6))] = float(row["radial_velocity"])
                except (KeyError, TypeError, ValueError):
                    continue
    return values


def load_gaia_index():
    radial_velocity = load_radial_velocities()
    cells = {}
    source_count = 0
    for path in sorted(glob.glob(os.path.join(GAIA_DIR, "g0-8_*.csv")) +
                        glob.glob(os.path.join(GAIA_DIR, "g8-10_*.csv"))):
        with open(path, newline="") as fh:
            for raw in csv.DictReader(fh):
                try:
                    ra, dec, parallax, pmra, pmdec, magnitude = (
                        float(raw[name]) for name in
                        ("ra", "dec", "parallax", "pmra", "pmdec", "phot_g_mean_mag")
                    )
                except (KeyError, TypeError, ValueError):
                    continue
                if not all(math.isfinite(value) for value in (ra, dec, pmra, pmdec, magnitude)):
                    continue
                ra %= 360.0
                source = (ra, dec, parallax, pmra, pmdec, magnitude,
                          radial_velocity.get((round(ra, 6), round(dec, 6))))
                key = (math.floor(dec / CELL_DEG), math.floor(ra / CELL_DEG))
                cells.setdefault(key, []).append((source_count, source))
                source_count += 1
    return cells, source_count


def angular_separation_deg(ra1, dec1, ra2, dec2):
    d_ra = math.radians((ra2 - ra1 + 180.0) % 360.0 - 180.0)
    d_dec = math.radians(dec2 - dec1)
    dec1, dec2 = math.radians(dec1), math.radians(dec2)
    hav = math.sin(d_dec / 2) ** 2 + math.cos(dec1) * math.cos(dec2) * math.sin(d_ra / 2) ** 2
    return math.degrees(2.0 * math.asin(math.sqrt(min(1.0, max(0.0, hav)))))


def candidate_options(target, target_index, cells):
    ra_hours, dec, magnitude = map(float, target[:3])
    ra = (ra_hours * 15.0) % 360.0
    dec_cell = math.floor(dec / CELL_DEG)
    ra_cell = math.floor(ra / CELL_DEG)
    dec_radius = math.ceil(MAX_SEPARATION_DEG / CELL_DEG) + 1
    cos_dec = max(0.01, abs(math.cos(math.radians(dec))))
    ra_radius = min(RA_CELLS // 2, math.ceil(MAX_SEPARATION_DEG / (CELL_DEG * cos_dec)) + 1)
    for dy in range(-dec_radius, dec_radius + 1):
        for dx in range(-ra_radius, ra_radius + 1):
            cell = cells.get((dec_cell + dy, (ra_cell + dx) % RA_CELLS), ())
            for source_id, source in cell:
                ra2, dec2, _, _, _, gaia_magnitude, _ = source
                if abs(gaia_magnitude - magnitude) > MAX_MAGNITUDE_DIFFERENCE:
                    continue
                separation = angular_separation_deg(ra, dec, ra2, dec2)
                if separation <= MAX_SEPARATION_DEG:
                    yield separation, target_index, source_id, source


def main():
    with open(PWA) as fh:
        parent = json.load(fh)
    targets = parent.get("stars", [])
    cells, source_count = load_gaia_index()

    # Resolve close pairs by assigning the smallest-separation edges first.
    # This keeps one Gaia source from being attached to two nearby map entries.
    options = []
    for index, target in enumerate(targets):
        if index == 0:  # PWA row zero is the Sun.
            continue
        options.extend(candidate_options(target, index, cells))
    options.sort(key=lambda item: item[0])
    used_targets, used_sources = set(), set()
    attached = 0
    for _, index, source_id, row in options:
        if index in used_targets or source_id in used_sources:
            continue
        target = targets[index]
        ra, dec, parallax, pmra, pmdec, _, radial_velocity = row
        distance_pc = 1000.0 / parallax if math.isfinite(parallax) and parallax > 0.0 else 0.0
        target[0:2] = [round(ra / 15.0, 8), round(dec, 8)]
        while len(target) < 9:
            target.append(None)
        target[4:9] = [pmra, pmdec, distance_pc, 2016.0, radial_velocity]
        used_targets.add(index)
        used_sources.add(source_id)
        attached += 1

    total_matched = sum(1 for target in targets[1:]
                        if len(target) >= 9 and target[7] == 2016.0)
    radial_velocity_matched = sum(1 for target in targets[1:]
                                  if len(target) >= 9 and target[7] == 2016.0 and target[8] is not None)

    parent["astrometry"] = {
        "source": "Gaia DR3 local catalog cross-match",
        "catalogMagnitudeLimit": "G < 10",
        "epoch": "J2016.0",
        "coordinate": "ICRS",
        "matchedStars": total_matched,
        "radialVelocityMatchedStars": radial_velocity_matched,
        "newMatchesThisRun": attached,
        "totalGaiaCandidates": source_count,
        "maximumMatchSeparationDeg": MAX_SEPARATION_DEG,
        "maximumMagnitudeDifference": MAX_MAGNITUDE_DIFFERENCE,
        "radialVelocityUnits": "km/s; null when unmeasured",
    }
    temporary = PWA + ".tmp"
    with open(temporary, "w") as fh:
        json.dump(parent, fh, separators=(",", ":"))
    os.replace(temporary, PWA)
    print(f"Attached Gaia astrometry to {attached:,} of {len(targets) - 1:,} PWA map stars using {source_count:,} local candidates")


if __name__ == "__main__":
    main()
