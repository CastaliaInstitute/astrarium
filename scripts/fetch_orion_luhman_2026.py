#!/usr/bin/env python3
"""Fetch and prepare the independent JWST Orion program 1256 re-reduction.

Zenodo record 21744957 contains separate, registered Level 3 mosaics for each
NIRCam long-wavelength filter. The compressed inputs are MD5-verified before
being expanded to local FITS files used by render_mast_observation.py.
"""
from __future__ import annotations

import argparse
import concurrent.futures
import gzip
import hashlib
import json
from pathlib import Path
import shutil
import sys
import time
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
RECORD = "https://zenodo.org/records/21744957"
DOI = "10.5281/zenodo.21744957"
FILTERS = {
    "f277": ("F277W", "e86028ab0755fde068b2a317158f07e5", [52, 0, 255]),
    "f300": ("F300M", "bd8ac38f0ebb16f7dbc5517f8af20740", [0, 0, 255]),
    "f335": ("F335M", "1559a0e3dca680763110a706a1d287df", [0, 255, 0]),
    "f360": ("F360M", "2e79647216944ace7423d339327b2c8a", [255, 255, 0]),
    "f444": ("F444W", "3410c411aba5b2ca8826a15a02ad1e4e", [255, 122, 0]),
    "f470": ("F470N", "69449b13713931da2084f12accbf2566", [255, 0, 0]),
}
FILE_SIZES = {
    "f277": 1549599145, "f300": 1545783058, "f335": 1564326775,
    "f360": 1551255114, "f444": 1624795902, "f470": 1541377232,
}


def md5(path: Path) -> str:
    value = hashlib.md5()
    with path.open("rb") as source:
        for block in iter(lambda: source.read(8 * 1024 * 1024), b""):
            value.update(block)
    return value.hexdigest()


def download(key: str, destination: Path) -> Path:
    filt, checksum, _ = FILTERS[key]
    path = destination / "downloads" / f"{key}.fits.gz"
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists() and md5(path) == checksum:
        print(f"{filt}: verified cached source", flush=True)
        return path
    total = FILE_SIZES[key]
    start = path.stat().st_size if path.exists() else 0
    if start > total:
        raise RuntimeError(f"{filt}: partial file is larger than the Zenodo source")
    if not path.exists():
        path.touch()
    chunk_size = 64 * 1024 * 1024
    parts_dir = path.parent / f".{key}-range-parts"
    parts_dir.mkdir(exist_ok=True)
    ranges = [(lo, min(total - 1, lo + chunk_size - 1)) for lo in range(start, total, chunk_size)]
    url = f"{RECORD}/files/{key}.fits.gz?download=1"

    def fetch_range(index_and_range):
        _, (lo, hi) = index_and_range
        part = parts_dir / f"{lo:012d}.part"
        expected_length = hi - lo + 1
        if part.is_file() and part.stat().st_size == expected_length:
            return part
        temp = part.with_suffix(".part.tmp")
        for attempt in range(6):
            try:
                headers = {"User-Agent": "Astrarium calibrated image reproducibility/1.0", "Range": f"bytes={lo}-{hi}"}
                request = urllib.request.Request(url, headers=headers)
                with urllib.request.urlopen(request, timeout=45) as response:
                    content_range = response.headers.get("Content-Range", "")
                    if response.status != 206 or content_range != f"bytes {lo}-{hi}/{total}":
                        raise RuntimeError(f"{filt}: invalid range response {response.status} {content_range!r}")
                    received = 0
                    with temp.open("wb") as output:
                        while True:
                            block = response.read(4 * 1024 * 1024)
                            if not block:
                                break
                            output.write(block)
                            received += len(block)
                    if received != expected_length:
                        raise RuntimeError(f"{filt}: range {lo}-{hi} returned {received} bytes")
                temp.replace(part)
                return part
            except Exception:
                if temp.exists():
                    temp.unlink()
                if attempt == 5:
                    raise
                time.sleep(min(2 ** attempt, 12))

    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        parts = list(pool.map(fetch_range, enumerate(ranges)))
    with path.open("ab") as output:
        for part in parts:
            with part.open("rb") as source:
                shutil.copyfileobj(source, output, length=8 * 1024 * 1024)
    shutil.rmtree(parts_dir)
    actual_md5 = md5(path)
    if path.stat().st_size != total or actual_md5 != checksum:
        raise RuntimeError(f"{filt}: file size/MD5 verification failed ({path.stat().st_size} bytes, {actual_md5})")
    print(f"{filt}: downloaded and MD5 verified ({path.stat().st_size:,} bytes)", flush=True)
    return path


def expand(key: str, source_dir: Path, fits_dir: Path) -> dict:
    filt, checksum, palette = FILTERS[key]
    compressed = source_dir / "downloads" / f"{key}.fits.gz"
    fits_path = fits_dir / f"{key}.fits"
    fits_dir.mkdir(parents=True, exist_ok=True)
    if not compressed.is_file() or md5(compressed) != checksum:
        raise RuntimeError(f"Missing or unverified compressed source for {filt}: {compressed}")
    if not fits_path.is_file() or fits_path.stat().st_mtime < compressed.stat().st_mtime:
        temp = fits_path.with_suffix(".fits.tmp")
        print(f"{filt}: expanding gzip FITS", flush=True)
        with gzip.open(compressed, "rb") as source, temp.open("wb") as output:
            shutil.copyfileobj(source, output, length=8 * 1024 * 1024)
        temp.replace(fits_path)
    uri = fits_path.resolve().as_uri()
    return {
        "mission": "JWST", "instrument": "NIRCAM/IMAGE", "filter": filt,
        "target_name": "TRAPEZIUM-CLUSTER-P1", "calibration_level": 3,
        "product_uri": f"zenodo:{DOI}/{key}.fits.gz", "product_url": uri,
        "product_filename": fits_path.name, "product_path": str(fits_path.resolve()),
        "source_archive_url": RECORD, "source_download_url": f"{RECORD}/files/{key}.fits.gz?download=1",
        "source_md5": checksum, "data_rights": "CC-BY-4.0",
        "palette_rgb": palette,
        "blocking_filter": "F444W" if filt == "F470N" else None,
        "instrument_filter_configuration": "F444W blocking filter + F470N pupil filter" if filt == "F470N" else None,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", type=Path, default=ROOT / "data/orion-luhman-2026")
    parser.add_argument("--filters", nargs="+", choices=FILTERS, default=list(FILTERS), help="Filter file keys to fetch and expand")
    parser.add_argument("--prepare-only", action="store_true", help="Skip downloads and expand already downloaded, verified files")
    args = parser.parse_args()
    data_dir = args.data_dir.resolve()
    if not args.prepare_only:
        with concurrent.futures.ThreadPoolExecutor(max_workers=min(6, len(args.filters))) as pool:
            futures = [pool.submit(download, key, data_dir) for key in args.filters]
            for future in concurrent.futures.as_completed(futures):
                future.result()
    with concurrent.futures.ThreadPoolExecutor(max_workers=min(2, len(args.filters))) as pool:
        products = list(pool.map(lambda key: expand(key, data_dir, data_dir / "fits"), args.filters))
    manifest = {
        "schema": "astrarium-calibrated-observation-candidates-v1",
        "target": "Orion Nebula M42 — independent 2026 re-reduction",
        "observation_label_prefix": "Orion M42 · 2026 independent re-reduction",
        "center_icrs_deg": [83.8088, -5.3872],
        "search_radius_arcsec": 180,
        "mission_filter": "jwst",
        "source": f"JWST/NIRCam program 1256 independent re-reduction; Zenodo DOI {DOI}",
        "source_archive_url": RECORD,
        "source_doi": DOI,
        "source_description": "Registration of individual exposures improved; unsaturated data extended to brighter levels using suppress_one_group=False.",
        "data_rights": "CC-BY-4.0",
        "products": products,
    }
    manifest_path = data_dir / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")
    print(f"Prepared {len(products)} products in {manifest_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
