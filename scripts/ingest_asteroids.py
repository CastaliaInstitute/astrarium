#!/usr/bin/env python3
"""Build a local SQLite asteroid catalog from NASA/JPL SBDB."""

import argparse
from contextlib import closing
from datetime import datetime, timezone
import json
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
from urllib.parse import urlencode
from urllib.request import urlopen


API = "https://ssd-api.jpl.nasa.gov/sbdb_query.api"
COLUMNS = (
    ("spkid", "INTEGER PRIMARY KEY"),
    ("pdes", "TEXT NOT NULL"),
    ("name", "TEXT"),
    ("kind", "TEXT"),
    ("class", "TEXT"),
    ("epoch", "REAL"),
    ("equinox", "TEXT"),
    ("a", "REAL"),
    ("e", "REAL"),
    ("i", "REAL"),
    ("om", "REAL"),
    ("w", "REAL"),
    ("ma", "REAL"),
    ("H", "REAL"),
    ("diameter", "REAL"),
    ("albedo", "REAL"),
    ("GM", "REAL"),
    ("density", "REAL"),
    ("orbit_id", "TEXT"),
    ("condition_code", "TEXT"),
)


def ingest(database, batch_size, limit):
    fields = [name for name, _ in COLUMNS]
    schema = ", ".join(f"{name} {type_}" for name, type_ in COLUMNS)
    placeholders = ", ".join("?" for _ in fields)
    database.execute(f"CREATE TABLE asteroids ({schema})")
    database.execute("CREATE TABLE metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL)")
    offset = 0
    total = None
    last_id = 0
    started = datetime.now(timezone.utc).isoformat()
    while total is None or offset < min(total, limit or total):
        size = min(batch_size, limit - offset) if limit else batch_size
        params = {
            "sb-kind": "a",
            "sort": "spkid",
            "full-prec": "true",
            "fields": ",".join(fields),
            "limit": size,
            "limit-from": offset,
        }
        with urlopen(f"{API}?{urlencode(params)}", timeout=180) as response:
            page = json.load(response)

        if page["signature"]["version"] != "1.0" or page["fields"] != fields:
            raise ValueError("Unexpected SBDB response schema")
        page_total = int(page["count"])
        if total is not None and page_total != total:
            raise ValueError("SBDB count changed during ingestion. Rerun to refresh the catalog.")
        total = page_total
        rows = page["data"]
        if len(rows) != min(size, total - offset):
            raise ValueError(f"Unexpected SBDB page length at offset {offset}")
        for row in rows:
            spkid = int(row[0])
            if spkid <= last_id:
                raise ValueError(f"SBDB returned an out-of-order or duplicate SPK ID: {spkid}")
            last_id = spkid

        database.executemany(f"INSERT INTO asteroids VALUES ({placeholders})", rows)
        offset += len(rows)
        print(f"Ingested {offset:,} of {min(total, limit or total):,}", flush=True)

    database.execute("CREATE INDEX asteroids_designation ON asteroids (pdes)")
    database.execute("CREATE INDEX asteroids_name ON asteroids (name COLLATE NOCASE)")
    database.executemany("INSERT INTO metadata VALUES (?, ?)", {
        "source": API,
        "api_version": "1.0",
        "started_utc": started,
        "available_count": str(total),
        "imported_count": str(offset),
        "epoch_unit": "Julian day TDB",
        "reference_system": "Heliocentric IAU76/80 ecliptic at equinox",
    }.items())
    database.commit()


def positive_int(value):
    number = int(value)
    if number < 1:
        raise argparse.ArgumentTypeError("must be a positive integer")
    return number


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=Path("data/asteroids.sqlite"))
    parser.add_argument("--batch-size", type=positive_int, default=25000)
    parser.add_argument("--limit", type=positive_int, help="Import only the first N objects by SPK ID")
    args = parser.parse_args()

    args.output.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=args.output.parent) as temp_dir:
        temporary = Path(temp_dir) / args.output.name
        with closing(sqlite3.connect(temporary)) as database:
            ingest(database, args.batch_size, args.limit)
        temporary.replace(args.output)
    print(f"Catalog saved to {args.output}")


if __name__ == "__main__":
    main()
