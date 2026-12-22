#!/usr/bin/env python3
"""Fetch a probe's Sun-centered J2000 trajectory from the JPL Horizons API.

Example:
  python scripts/ingest_horizons_trajectory.py --target -31 --mission-name 'Voyager 1' \
    --start 1977-09-07 --stop 2026-10-15 --step '1 d' \
    --output player/app/src/main/assets/trajectories/voyager-1/trajectory.json

The output schema is shared with the projector's SPICE cruise trajectories
and records the API query provenance.
"""

import argparse
import json
import time
import urllib.parse
import urllib.request
from urllib.error import HTTPError
from pathlib import Path

API = "https://ssd.jpl.nasa.gov/api/horizons.api"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--target", required=True, help="Horizons target ID, e.g. -31 for Voyager 1")
    parser.add_argument("--mission-name", required=True)
    parser.add_argument("--start", required=True, help="Inclusive calendar date (TDB)")
    parser.add_argument("--stop", required=True, help="Inclusive calendar date (TDB)")
    parser.add_argument("--step", default="1 d", help="Horizons step, e.g. '1 d' or '1 h'")
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()

    params = {
        "format": "json", "COMMAND": args.target, "OBJ_DATA": "YES",
        "MAKE_EPHEM": "YES", "EPHEM_TYPE": "VECTORS", "CENTER": "@sun",
        "START_TIME": args.start, "STOP_TIME": args.stop, "STEP_SIZE": args.step,
        "TIME_TYPE": "TDB", "REF_PLANE": "FRAME", "REF_SYSTEM": "ICRF",
        "OUT_UNITS": "KM-S", "VEC_CORR": "NONE", "VEC_TABLE": "3",
        "CSV_FORMAT": "YES", "VEC_LABELS": "YES",
    }
    request = urllib.request.Request(
        API + "?" + urllib.parse.urlencode(params),
        headers={"User-Agent": "AtlasProjector/1.0 (SPICE/Horizons trajectory ingest)"},
    )
    result = None
    for attempt in range(6):
        try:
            with urllib.request.urlopen(request, timeout=120) as response:
                result = json.load(response)
            break
        except HTTPError as exc:
            if exc.code != 503 or attempt == 5:
                raise SystemExit(f"Horizons HTTP {exc.code}: {exc.reason}") from exc
            time.sleep(2 ** attempt)
    if result.get("error"):
        raise SystemExit(f"Horizons error: {result['error']}")
    text = result["result"]
    try:
        table = text.split("$$SOE", 1)[1].split("$$EOE", 1)[0]
    except IndexError as exc:
        raise SystemExit("Horizons response did not contain an ephemeris table") from exc

    samples = []
    for line in table.splitlines():
        fields = [field.strip() for field in line.split(",")]
        if len(fields) < 7:
            continue
        try:
            jd_tdb = float(fields[0])
            xyz = [float(value) for value in fields[2:5]]
        except ValueError:
            continue
        samples.append({"etSeconds": (jd_tdb - 2451545.0) * 86400.0, "positionKm": xyz})
    if len(samples) < 2:
        raise SystemExit("Horizons returned fewer than two valid trajectory samples")

    document = {
        "schemaVersion": 2,
        "missionName": args.mission_name,
        "body": "Solar System",
        "spacecraft": {"name": args.mission_name, "horizonsId": args.target},
        "coordinateFrame": "J2000_INERTIAL",
        "origin": "Sun (NAIF 10)",
        "coordinateType": "Cartesian position, km",
        "epochScale": "ET (TDB seconds past J2000)",
        "source": {
            "shortName": f"JPL Horizons target {args.target}",
            "url": "https://ssd.jpl.nasa.gov/api/horizons.api",
            "citation": "JPL Solar System Dynamics Group, Horizons system; geometric vectors, Sun-centered ICRF",
            "query": {"target": args.target, "center": "@sun", "startTDB": args.start,
                      "stopTDB": args.stop, "step": args.step, "vectorCorrection": "NONE"},
            "apiResponseHeader": text.split("$$SOE", 1)[0][-6000:],
        },
        "samples": samples,
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(document, separators=(",", ":")) + "\n")
    print(f"Wrote {len(samples)} samples ({samples[0]['etSeconds']:.3f} to {samples[-1]['etSeconds']:.3f} ET s) to {args.output}")


if __name__ == "__main__":
    main()
