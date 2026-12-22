#!/usr/bin/env python3
"""Fetch Gaia DR3 radial velocities for the star catalog.

The output is a compact coordinate-keyed supplement to the local Gaia DR3
astrometry tiles. It is used to propagate star directions in 3D. The default
G<8 query supports the projector's bright-star catalog; a higher cutoff can
populate radial velocities for more of the browser star map.
"""
import csv
import argparse
import concurrent.futures
import os
import re
import tempfile
import time
import urllib.parse
import urllib.request

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.join(ROOT, "data", "gaia-bright-radial-velocity.csv")
TAP = "https://gea.esac.esa.int/tap-server/tap"
QUERY = ("SELECT ra,dec,parallax,pmra,pmdec,radial_velocity "
         "FROM gaiadr3.gaia_source "
         "WHERE phot_g_mean_mag < {magnitude_limit} AND radial_velocity IS NOT NULL "
         "AND ra >= {ra0} AND ra < {ra1}")


def fetch_partition(ra0, ra1, output, magnitude_limit):
    query = QUERY.format(ra0=ra0, ra1=ra1, magnitude_limit=magnitude_limit)
    body = urllib.parse.urlencode({"REQUEST": "doQuery", "LANG": "ADQL", "FORMAT": "csv",
                                   "METHOD": "ASYNCHRONOUS", "QUERY": query}).encode()
    with urllib.request.urlopen(urllib.request.Request(f"{TAP}/async", data=body, method="POST"), timeout=120) as r:
        job_url = r.headers.get("Location")
        response = r.read().decode("utf-8", "replace") if not job_url else ""
    if not job_url:
        match = re.search(r"<uws:jobId>(?:<!\[CDATA\[)?([^<\]]+)", response)
        if not match:
            raise RuntimeError("Gaia TAP response did not include a job ID")
        job_url = f"{TAP}/async/{match.group(1).strip()}"
    urllib.request.urlopen(urllib.request.Request(job_url + "/phase", data=b"PHASE=RUN",
        headers={"Content-Type": "application/x-www-form-urlencoded"}), timeout=60).close()
    started = time.time()
    while time.time() - started < 3600:
        with urllib.request.urlopen(job_url + "/phase", timeout=60) as r:
            phase = r.read().decode().strip()
        if phase == "COMPLETED":
            with urllib.request.urlopen(job_url + "/results/result", timeout=300) as r, open(output, "wb") as f:
                while chunk := r.read(1 << 20):
                    f.write(chunk)
            with open(output, newline="") as f:
                return sum(1 for _ in csv.DictReader(f))
        if phase in ("ERROR", "ABORTED"):
            raise RuntimeError(f"Gaia TAP job ended with {phase}")
        time.sleep(10)
    raise TimeoutError(f"Gaia TAP RA partition {ra0}–{ra1} exceeded one hour")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--magnitude-limit", type=float, default=8.0, help="Gaia G magnitude cutoff (default: 8)")
    parser.add_argument("--output", default=OUT, help="CSV path to write")
    args = parser.parse_args()
    if not 0.0 < args.magnitude_limit <= 14.0:
        parser.error("magnitude limit must be between 0 and 14")
    output_path = os.path.abspath(args.output)
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="gaia-rv-") as tmp:
        parts = [(ra0, ra0 + 30, os.path.join(tmp, f"ra{ra0}.csv")) for ra0 in range(0, 360, 30)]
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            futures = {pool.submit(fetch_partition, *part, args.magnitude_limit): part for part in parts}
            counts = {}
            for future in concurrent.futures.as_completed(futures):
                ra0, ra1, path = futures[future]
                counts[ra0] = future.result()
                print(f"Gaia radial velocities RA {ra0}–{ra1}: {counts[ra0]:,}", flush=True)
        temporary = output_path + ".tmp"
        with open(temporary, "w", newline="") as out:
            writer = None
            for ra0, _, path in parts:
                with open(path, newline="") as src:
                    reader = csv.DictReader(src)
                    if writer is None:
                        writer = csv.DictWriter(out, fieldnames=reader.fieldnames)
                        writer.writeheader()
                    writer.writerows(reader)
        os.replace(temporary, output_path)
        count = sum(counts.values())
        if count < 53_137:
            raise RuntimeError(f"Expected at least 53,137 rows from Gaia, received {count:,}")
        print(f"Wrote {count:,} Gaia DR3 radial velocities for G < {args.magnitude_limit:g} to {output_path}")


if __name__ == "__main__":
    main()
