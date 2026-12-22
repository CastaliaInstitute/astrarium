#!/usr/bin/env python3
"""Assemble the Cassini GTDR 8 ppd interpolated Titan model from its PDS ZIP."""

from __future__ import annotations

import argparse
import gzip
import shutil
import tempfile
import zipfile
from pathlib import Path

import numpy as np
import rasterio
from affine import Affine


PRODUCTS = (
    "GTIED00N270_T077_V01",
    "GTIED00N090_T077_V01",
)


def assemble(archive: Path, output: Path) -> None:
    with tempfile.TemporaryDirectory(prefix="atlas-titan-gtdr-") as temp_name:
        temp = Path(temp_name)
        sources = []
        with zipfile.ZipFile(archive) as zf:
            for product in PRODUCTS:
                label_name = f"gtdr-data/{product}.LBL"
                image_name = f"gtdr-data/{product}.IMG.gz"
                label_path = temp / f"{product}.LBL"
                image_path = temp / f"{product}.IMG"
                label_path.write_bytes(zf.read(label_name))
                with zf.open(image_name) as compressed, gzip.GzipFile(fileobj=compressed) as image, image_path.open("wb") as dest:
                    shutil.copyfileobj(image, dest, length=8 * 1024 * 1024)
                sources.append(label_path)

        with rasterio.open(sources[0]) as first, rasterio.open(sources[1]) as second:
            if first.crs != second.crs or first.transform.a != second.transform.a or first.transform.e != second.transform.e:
                raise ValueError("GTDR hemisphere rasters must have the same CRS and pixel spacing")
            resolution_x, resolution_y = abs(first.transform.a), abs(first.transform.e)
            left = min(first.bounds.left, second.bounds.left)
            right = max(first.bounds.right, second.bounds.right)
            top = max(first.bounds.top, second.bounds.top)
            bottom = min(first.bounds.bottom, second.bounds.bottom)
            width = round((right - left) / resolution_x)
            height = round((top - bottom) / resolution_y)
            if width != first.width + second.width or height != first.height:
                raise ValueError("GTDR hemisphere extents are not contiguous full-height halves")

            nodata = np.float32(first.nodata)
            mosaic = np.full((height, width), nodata, dtype=np.float32)
            for source in (first, second):
                xoff = round((source.bounds.left - left) / resolution_x)
                yoff = round((top - source.bounds.top) / resolution_y)
                values = source.read(1).astype(np.float32, copy=False)
                mosaic[yoff:yoff + source.height, xoff:xoff + source.width] = values

            transform = Affine(resolution_x, 0, left, 0, -resolution_y, top)
            profile = first.profile.copy()
            profile.update(
                driver="GTiff", width=width, height=height, count=1,
                dtype="float32", nodata=float(nodata), transform=transform,
                compress="deflate", predictor=3, tiled=True,
                blockxsize=256, blockysize=256,
            )
            output.parent.mkdir(parents=True, exist_ok=True)
            with rasterio.open(output, "w", **profile) as dest:
                dest.write(mosaic, 1)

            valid = mosaic != nodata
            print(
                f"Wrote {output}: {width}x{height}, {int(valid.sum())} valid cells, "
                f"elevation range {float(mosaic[valid].min()):.1f}..{float(mosaic[valid].max()):.1f} m"
            )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path, help="USGS Cassini GTDR ZIP package")
    parser.add_argument("output", type=Path, help="output GeoTIFF path")
    args = parser.parse_args()
    if not args.archive.is_file():
        parser.error(f"archive does not exist: {args.archive}")
    assemble(args.archive, args.output)


if __name__ == "__main__":
    main()
