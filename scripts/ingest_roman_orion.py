#!/usr/bin/env python3
"""Import Roman Orion commissioning point-source catalogs (requires pyarrow)."""

import csv
import hashlib
import json
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from urllib.parse import urlencode
from urllib.request import urlopen
import xml.etree.ElementTree as ET

import pyarrow.compute as pc
import pyarrow.parquet as pq

BUCKET = "https://stpubdata.s3.amazonaws.com/"
PREFIX = "roman/public/1083/L4/r01083_p_v"
VISITS_URL = (
    "https://roman-docs.stsci.edu/files/278176899/278176932/1/"
    "1796739030505/visits_C.csv"
)
OUTPUT = Path(__file__).resolve().parents[1] / "data" / "roman-orion"
PRODUCT_PATTERN = re.compile(r"r01083_p_v(\d{14})_.*_(f\d{3})_cat\.parquet$")
FLAGS = ("warning_flags", "image_flags", "image_flags2", "psf_flags")
SELECTION = (
    "is_extended=false; all available quality flags zero; finite ICRS RA/Dec "
    "within coordinate bounds; finite positive PSF flux and uncertainty"
)


def fetch(url):
    for attempt in range(3):
        try:
            with urlopen(url, timeout=45) as response:
                return response.read()
        except OSError:
            if attempt == 2:
                raise


def inventory():
    visits = {
        row["visit_id"]: row["filters"].split("×")[0]
        for row in csv.DictReader(fetch(VISITS_URL).decode().splitlines())
    }
    products = {}
    params = {"list-type": 2, "prefix": PREFIX}
    while True:
        page = ET.fromstring(fetch(BUCKET + "?" + urlencode(params)))
        for item in page.findall("{*}Contents"):
            key = item.findtext("{*}Key")
            match = PRODUCT_PATTERN.search(key)
            if match:
                visit = "01083" + match[1]
                if visit in visits:
                    band = match[2].upper()
                    if band != visits[visit]:
                        raise ValueError(f"Unexpected filter in {key}")
                    products[key] = (visit, band, int(item.findtext("{*}Size")))
        token = page.findtext("{*}NextContinuationToken")
        if not token:
            break
        params["continuation-token"] = token
    return visits, products


def ingest(key, visit, band, size):
    url = BUCKET + key
    product = Path(key).name
    destination = OUTPUT / product
    if destination.exists():
        existing = pq.ParquetFile(destination)
        meta = existing.schema_arrow.metadata
        if (
            meta.get(b"atlas.source_url") == url.encode()
            and meta.get(b"atlas.source_size") == str(size).encode()
            and meta.get(b"atlas.selection") in (SELECTION.encode(), SELECTION.replace("all available", "all four").encode())
            and int(meta[b"atlas.selected_rows"]) == existing.metadata.num_rows
        ):
            return manifest_entry(product, visit, band, meta)

    with TemporaryDirectory(dir=OUTPUT) as temporary:
        source = Path(temporary) / "source.parquet"
        source.write_bytes(fetch(url))
        if source.stat().st_size != size:
            raise ValueError(f"Archive download size mismatch for {product}")
        catalog = pq.read_table(source)
        metadata = catalog.schema.metadata
        if (
            metadata[b"roman.meta.filename"].decode() != product
            or metadata[b"roman.meta.instrument.optical_element"] != band.encode()
            or metadata[b"roman.meta.coordinates.reference_frame"] != b"ICRS"
        ):
            raise ValueError("Unexpected Roman archive product metadata")

        selected = catalog
        if catalog.num_rows:
            keep = pc.equal(catalog["is_extended"], False)
            for flag in FLAGS:
                if flag == "image_flags2" and flag not in catalog.column_names:
                    continue
                keep = pc.and_(keep, pc.equal(catalog[flag], 0))
            for column in ("ra", "dec", "psf_flux", "psf_flux_err"):
                keep = pc.and_(keep, pc.is_finite(catalog[column]))
            for condition in (
                pc.greater_equal(catalog["ra"], 0),
                pc.less(catalog["ra"], 360),
                pc.greater_equal(catalog["dec"], -90),
                pc.less_equal(catalog["dec"], 90),
                pc.greater(catalog["psf_flux"], 0),
                pc.greater(catalog["psf_flux_err"], 0),
            ):
                keep = pc.and_(keep, condition)

            selected = catalog.filter(keep)
        if pc.count_distinct(selected["label"]).as_py() != selected.num_rows:
            raise ValueError("Expected unique source labels")
        provenance = {
            "source_url": url,
            "source_size": str(size),
            "source_sha256": hashlib.sha256(source.read_bytes()).hexdigest(),
            "input_rows": str(catalog.num_rows),
            "selected_rows": str(selected.num_rows),
            "selection": SELECTION,
            "classification": "Point-source candidates from commissioning imaging",
        }
        selected = selected.replace_schema_metadata(
            {**metadata, **{f"atlas.{key}": value for key, value in provenance.items()}}
        )
        staged = Path(temporary) / product
        pq.write_table(selected, staged, compression="zstd")
        if pq.ParquetFile(staged).metadata.num_rows != selected.num_rows:
            raise ValueError("Written catalog row count does not match the selection")
        staged.replace(destination)
    return manifest_entry(product, visit, band, selected.schema.metadata)


def manifest_entry(product, visit, band, metadata):
    return {
        "product": product,
        "visit_id": visit,
        "filter": band,
        "source_url": metadata[b"atlas.source_url"].decode(),
        "sha256": metadata[b"atlas.source_sha256"].decode(),
        "input_rows": int(metadata[b"atlas.input_rows"]),
        "selected_rows": int(metadata[b"atlas.selected_rows"]),
    }


def main():
    visits, products = inventory()
    if not products:
        raise ValueError("No curated Orion products found")
    OUTPUT.mkdir(parents=True, exist_ok=True)
    print(f"Found {len(products)} catalogs for {len(visits)} curated visits", flush=True)
    entries = []
    failures = {}
    with ThreadPoolExecutor(max_workers=40) as executor:
        jobs = {executor.submit(ingest, key, *info): key for key, info in products.items()}
        for job in as_completed(jobs):
            try:
                entries.append(job.result())
            except Exception as error:
                failures[jobs[job]] = str(error)
                if len(failures) <= 5:
                    print(f"{jobs[job]}: {error}", flush=True)
            done = len(entries) + len(failures)
            if done % 250 == 0 or done == len(jobs):
                print(f"Processed {done}/{len(jobs)} catalogs ({len(failures)} failed)", flush=True)

    totals = {}
    for band in sorted(set(visits.values())):
        rows = [entry for entry in entries if entry["filter"] == band]
        totals[band] = {
            "catalogs": len(rows),
            "input_rows": sum(row["input_rows"] for row in rows),
            "selected_rows": sum(row["selected_rows"] for row in rows),
        }
    visit_counts = Counter(entry["visit_id"] for entry in entries)
    manifest = {
        "program": 1083,
        "dataset": "C / CAR-916.5, Orion Nebula and Trapezium",
        "visit_list": VISITS_URL,
        "selection": SELECTION,
        "counting_unit": "Catalog detections. Sources can recur across visits, filters, and skycells.",
        "catalogs_by_visit": {visit: visit_counts[visit] for visit in sorted(visits)},
        "totals_by_filter": totals,
        "failures": failures,
        "products": sorted(entries, key=lambda entry: entry["product"]),
    }
    with TemporaryDirectory(dir=OUTPUT) as temporary:
        staged = Path(temporary) / "manifest.json"
        staged.write_text(json.dumps(manifest, indent=2) + "\n")
        staged.replace(OUTPUT / "manifest.json")
    print(json.dumps(totals, indent=2))
    if failures:
        raise SystemExit(f"{len(failures)} products failed. See the manifest for details.")


if __name__ == "__main__":
    main()
