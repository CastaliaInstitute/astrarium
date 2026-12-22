#!/usr/bin/env python3
"""Download and tile DLR's regional Dawn LAMO elevation models for Ceres."""

from __future__ import annotations

import subprocess
import sys
import tempfile
import urllib.request
import json
from pathlib import Path

import rasterio


BASE = "https://dawngis.dlr.de/data/Ceres/dtm/LAMO"
PRODUCTS = (
    "AhunaMons/AhunaMons.dtm.tif",
    "Ernutet/Ernutet.dtm.tif",
    "Haulani/Haulani.dtm.tif",
    "Ikapati/Ikapati.dtm.tif",
    "Kupalo/Kupalo.dtm.tif",
    "Yalode/Yalode.dtm.tif",
)
EXPECTED_POSTING_M = 32.0431542


def validate_source(path: Path) -> None:
    with rasterio.open(path) as dataset:
        radius = dataset.crs.to_wkt().lower()
        if dataset.count != 1 or dataset.nodata is None:
            raise ValueError(f"{path.name}: expected a single-band elevation raster with nodata")
        if "ceres" not in radius or "470000" not in radius:
            raise ValueError(f"{path.name}: unexpected Ceres coordinate reference frame")
        if any(abs(abs(value) - EXPECTED_POSTING_M) > 0.01 for value in dataset.res):
            raise ValueError(f"{path.name}: unexpected pixel posting {dataset.res}")
        if dataset.dtypes[0] != "int16":
            raise ValueError(f"{path.name}: unexpected storage type {dataset.dtypes[0]}")


def download(url: str, path: Path) -> None:
    request = urllib.request.Request(url, headers={"User-Agent": "Atlas planetary terrain ingestion"})
    with urllib.request.urlopen(request, timeout=60) as response, path.open("wb") as output:
        while chunk := response.read(8 * 1024 * 1024):
            output.write(chunk)


def main() -> None:
    root = Path(__file__).resolve().parents[1]
    builder = root / "scripts" / "build_terrain_tiles.py"
    for relative in PRODUCTS:
        url = f"{BASE}/{relative}"
        name = Path(relative).parts[0]
        layer_id = f"dawn-lamo-{name.lower()}-dtm-32m"
        manifest_path = root / "data" / "terrain" / "ceres" / "manifest.json"
        if manifest_path.is_file():
            manifest = json.loads(manifest_path.read_text())
            existing = next((layer for layer in manifest["layers"] if layer["id"] == layer_id), None)
            if existing:
                existing_tiles = sum(1 for _ in (manifest_path.parent / layer_id).rglob("*.i16.gz"))
                if existing_tiles == existing["tileCount"]:
                    print(f"Already installed {layer_id} ({existing_tiles} tiles)", flush=True)
                    continue
        with tempfile.TemporaryDirectory(prefix=f"atlas-ceres-{name.lower()}-") as temp:
            source = Path(temp) / Path(relative).name
            print(f"Downloading {url}", flush=True)
            download(url, source)
            validate_source(source)
            command = [
                sys.executable, str(builder), str(source), str(root / "data" / "terrain"),
                "--body", "Ceres", "--layer-id", layer_id,
                "--layer-name", f"Dawn FC LAMO DTM · {name} · 32 m",
                "--citation", f"DLR Dawn Team, Ceres LAMO {name} DTM; credit requested by DLR",
                "--source-uri", url,
                "--license", "DLR source; cite and credit DLR",
                "--vertical-datum", "Heights above DLR reference sphere radius 470000 m; planetocentric",
                "--coordinate-frame", "CERES_DLR_LAMO_IAU",
                "--reference-radius-km", "470",
                "--min-level", "7", "--max-level", "8", "--tile-dtype", "int16",
                "--resume",
            ]
            subprocess.run(command, check=True, cwd=root)


if __name__ == "__main__":
    main()
