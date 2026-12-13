#!/usr/bin/env python3
"""Bundle Voyager 1 and close-approach JPL Horizons vectors for offline playback."""
import argparse
import csv
from datetime import date, timedelta
import json
import time
from urllib.error import HTTPError, URLError
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import urlopen

API = "https://ssd.jpl.nasa.gov/api/horizons.api"
START = "1977-09-07"
FIRST_TRACK = "1977-09-05 14:00"  # First minute boundary within Horizons coverage (TDB).
AU_KM = 149597870.7


def vectors(target, start, stop, step):
    params = {
        "format": "text", "COMMAND": f"'{target}'", "EPHEM_TYPE": "VECTORS",
        "CENTER": "'500@10'", "START_TIME": f"'{start}'", "STOP_TIME": f"'{stop}'",
        "STEP_SIZE": f"'{step}'", "OUT_UNITS": "KM-S", "VEC_TABLE": "2",
        "REF_PLANE": "ECLIPTIC", "REF_SYSTEM": "ICRF", "VEC_CORR": "NONE",
        "CSV_FORMAT": "YES", "VEC_LABELS": "NO", "OBJ_DATA": "NO",
    }
    for attempt in range(4):
        try:
            with urlopen(f"{API}?{urlencode(params)}", timeout=60) as response:
                text = response.read().decode()
            break
        except (HTTPError, URLError, TimeoutError) as error:
            if attempt == 3 or isinstance(error, HTTPError) and error.code not in (429, 500, 502, 503, 504):
                raise RuntimeError(f"Horizons request for {target} {start} to {stop} failed") from error
            time.sleep(2 ** (attempt + 1))
    if "$$SOE" not in text or "$$EOE" not in text:
        raise RuntimeError(f"Horizons did not return vectors for {target}: {text[-600:]}")
    table = text.split("$$SOE", 1)[1].split("$$EOE", 1)[0].strip().splitlines()
    return [[round(float(row[0]), 8), *(round(float(value), 7) for value in row[2:8])]
            for row in csv.reader(table)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot", type=date.fromisoformat, help="Date of the archive snapshot")
    args = parser.parse_args()
    until = args.snapshot + timedelta(days=18)
    jobs = {
        "probe": ("-31", START, until, "15 d"),
        "probeDeparture": ("-31", FIRST_TRACK, START, "5 m"),
        "earthDeparture": ("399", FIRST_TRACK, START, "5 m"),
        "recent": ("-31", args.snapshot - timedelta(days=30), until, "1 d"),
        "earth": ("399", START, until, "8 d"),
        "probeJupiter": ("-31", "1979-02-22", "1979-03-18", "2 h"),
        "jupiter": ("599", "1979-02-22", "1979-03-18", "2 h"),
        "probeSaturn": ("-31", "1980-10-30", "1980-11-26", "2 h"),
        "saturn": ("699", "1980-10-30", "1980-11-26", "2 h"),
    }
    trajectories = {}
    for name, query in jobs.items():
        trajectories[name] = vectors(*query)
        print(f"{name}: {len(trajectories[name])} vectors", flush=True)
    for key in ("probeDeparture", "recent", "probeJupiter", "probeSaturn"):
        fine = trajectories.pop(key)
        trajectories["probe"] = ([row for row in trajectories["probe"] if row[0] < fine[0][0]]
                                 + fine + [row for row in trajectories["probe"] if row[0] > fine[-1][0]])
    early_earth = trajectories.pop("earthDeparture")
    trajectories["earth"] = early_earth + [row for row in trajectories["earth"] if row[0] > early_earth[-1][0]]
    assert all(a[0] < b[0] for rows in trajectories.values() for a, b in zip(rows, rows[1:]))
    record = {
        "snapshot": args.snapshot.isoformat(), "end": until.isoformat(), "target": "-31",
        "source": "NASA/JPL Horizons", "frame": "Sun-centered geometric vectors, ICRF J2000 ecliptic",
        "columns": ["JD TDB", "x km", "y km", "z km", "vx km/s", "vy km/s", "vz km/s"],
        "tracks": trajectories,
    }
    target = Path(__file__).resolve().parents[1] / "parent-pwa/voyage/assets/spacecraft/voyager1.json"
    target.write_text(json.dumps(record, separators=(",", ":")) + "\n")
    print({name: len(rows) for name, rows in trajectories.items()})


if __name__ == "__main__":
    main()
