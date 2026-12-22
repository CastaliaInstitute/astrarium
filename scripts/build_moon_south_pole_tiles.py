#!/usr/bin/env python3
"""Build a native projected high-resolution terrain patch around the lunar south pole.

The source is the GSFC LOLA 5 m/pixel south-pole mosaic. A square projected
tile matrix avoids the extreme longitude stretching of geographic tiles near
90 degrees south. The command writes only a requested neighborhood, preserving
the source's native stereographic geometry and elevation in meters.

Requires rasterio and numpy.
"""

from __future__ import annotations

import argparse
import gzip
import json
import math
from pathlib import Path

import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.transform import from_bounds
from rasterio.warp import reproject, transform_bounds


TILE_SIZE = 256
RADIUS_KM = 1737.4
LAYER_ID = "lola-south-pole-5m-87s"
SOURCE_URL = "https://pgda.gsfc.nasa.gov/data/LOLA_5mpp/87S/ldem_87s_5mpp.tif"
CITATION = (
    "Barker et al. (2021), Improved LOLA Elevation Maps for South Pole Landing Sites; "
    "NASA GSFC PGDA South Pole LOLA DEM Mosaic, MOON_ME, DE421"
)


def projected_xy(latitude_deg: float, longitude_deg: float) -> tuple[float, float]:
    rho = 2 * RADIUS_KM * 1000 * math.tan(math.pi / 4 + math.radians(latitude_deg) / 2)
    lon = math.radians(longitude_deg)
    return rho * math.sin(lon), rho * math.cos(lon)


def tile_bounds(bounds: tuple[float, float, float, float], z: int, x: int, y: int):
    left, bottom, right, top = bounds
    n = 1 << z
    span = (right - left) / n
    west = left + x * span
    east = west + span
    north = top - y * span
    south = north - span
    return west, south, east, north


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--center-latitude", type=float, default=-89.0)
    parser.add_argument("--center-longitude", type=float, default=0.0)
    parser.add_argument("--half-width-km", type=float, default=10.0,
                        help="projected half-width around the destination")
    parser.add_argument("--max-level", type=int, default=8)
    parser.add_argument("--resume", action="store_true")
    args = parser.parse_args()
    if not -90 <= args.center_latitude <= -87:
        parser.error("center latitude must be within the source mosaic (-90..-87 degrees)")
    if not -180 <= args.center_longitude <= 180:
        parser.error("center longitude must be in -180..180 degrees")
    if not 0 <= args.max_level <= 12:
        parser.error("max-level must be in 0..12")
    if not math.isfinite(args.half_width_km) or args.half_width_km <= 0:
        parser.error("half-width-km must be positive")

    product = args.output / "moon" / LAYER_ID
    product.mkdir(parents=True, exist_ok=True)
    with rasterio.open(args.input) as src:
        if src.count != 1 or src.crs is None or src.crs.is_geographic:
            raise ValueError("expected one projected single-band south-polar elevation raster")
        body_crs = src.crs.geodetic_crs
        if body_crs is None:
            raise ValueError("south-polar source has no body-fixed geographic CRS")
        radius = args.half_width_km * 1000
        cx, cy = projected_xy(args.center_latitude, args.center_longitude)
        patch = (cx - radius, cy - radius, cx + radius, cy + radius)
        source_bounds = (src.bounds.left, src.bounds.bottom, src.bounds.right, src.bounds.top)
        if (patch[0] < source_bounds[0] or patch[1] < source_bounds[1] or
                patch[2] > source_bounds[2] or patch[3] > source_bounds[3]):
            raise ValueError("requested patch falls outside source mosaic")
        geographic_bounds = transform_bounds(src.crs, body_crs, *patch, densify_pts=81)

        z = args.max_level
        x0, y0, x1, y1 = 0, 0, 0, 0
        global_bounds = source_bounds
        n = 1 << z
        span = (global_bounds[2] - global_bounds[0]) / n
        x0 = max(0, min(n - 1, math.floor((patch[0] - global_bounds[0]) / span)))
        x1 = max(0, min(n - 1, math.floor(math.nextafter((patch[2] - global_bounds[0]) / span, -math.inf))))
        y0 = max(0, min(n - 1, math.floor((global_bounds[3] - patch[3]) / span)))
        y1 = max(0, min(n - 1, math.floor(math.nextafter((global_bounds[3] - patch[1]) / span, -math.inf))))
        count = 0
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                left, bottom, right, top = tile_bounds(global_bounds, z, x, y)
                tile_transform = from_bounds(left, bottom, right, top, TILE_SIZE, TILE_SIZE)
                tile = np.full((TILE_SIZE, TILE_SIZE), np.nan, dtype=np.float32)
                reproject(
                    source=rasterio.band(src, 1), destination=tile,
                    src_transform=src.transform, src_crs=src.crs,
                    src_nodata=src.nodata, dst_transform=tile_transform,
                    dst_crs=src.crs, dst_nodata=np.nan,
                    resampling=Resampling.bilinear, init_dest_nodata=True,
                )
                if not np.isfinite(tile).any():
                    continue
                if args.resume:
                    out = product / str(z) / str(x) / f"{y}.i16.gz"
                    if out.exists():
                        try:
                            with gzip.open(out, "rb") as stream:
                                if len(stream.read(TILE_SIZE * TILE_SIZE * 2 + 1)) == TILE_SIZE * TILE_SIZE * 2:
                                    count += 1
                                    continue
                        except OSError:
                            pass
                        out.unlink(missing_ok=True)
                valid = tile[np.isfinite(tile)]
                if valid.min() < -32767 or valid.max() > 32767:
                    raise ValueError("source elevations exceed signed 16-bit meters")
                encoded = np.full(tile.shape, -32768, dtype="<i2")
                encoded[np.isfinite(tile)] = np.rint(valid).astype("<i2")
                out = product / str(z) / str(x) / f"{y}.i16.gz"
                out.parent.mkdir(parents=True, exist_ok=True)
                with gzip.open(out, "wb", compresslevel=6) as stream:
                    stream.write(encoded.tobytes())
                count += 1

        layer = {
            "id": LAYER_ID,
            "name": "LOLA south-pole mosaic · 5 m/pixel · 87–90°S",
            "source": SOURCE_URL,
            "citation": CITATION,
            "license": "NASA GSFC planetary data product; no separate license statement on product page",
            "coordinateFrame": "MOON_ME_DE421",
            "projection": {
                "type": "south-polar-stereographic",
                "centralMeridianDeg": 0.0,
                "radiusKm": RADIUS_KM,
                "projectedBoundsMeters": list(global_bounds),
            },
            "horizontalCrs": body_crs.to_string(),
            "sourceCrs": src.crs.to_string(),
            "sourceResolution": [abs(src.transform.a), abs(src.transform.e)],
            "sourceNodata": "NaN",
            "coverageLonLat": list(geographic_bounds),
            "coverageProjectedMeters": list(patch),
            "verticalDatum": "Surface height in meters relative to 1737.4 km lunar reference radius; MOON_ME, DE421",
            "referenceRadiusKm": RADIUS_KM,
            "units": "m",
            "tileFormat": "gzip-int16-le-row-major-north-to-south",
            "sampleType": "int16",
            "sampleScale": 1.0,
            "sampleOffset": 0.0,
            "sampleNoData": -32768,
            "tileSize": TILE_SIZE,
            "tileScheme": "projected-square",
            "minLevel": z,
            "maxLevel": z,
            "tileCount": count,
            "urlTemplate": f"{LAYER_ID}/{{z}}/{{x}}/{{y}}.i16.gz",
        }
        manifest_path = args.output / "moon" / "manifest.json"
        manifest_path.parent.mkdir(parents=True, exist_ok=True)
        if manifest_path.exists():
            manifest = json.loads(manifest_path.read_text())
        else:
            manifest = {"body": "Moon", "tileMatrix": "geographic-lonlat", "layers": []}
        layers = [l for l in manifest.get("layers", []) if l.get("id") != LAYER_ID]
        layers.append(layer)
        manifest["layers"] = layers
        temp = manifest_path.with_suffix(".json.tmp")
        temp.write_text(json.dumps(manifest, indent=2) + "\n")
        temp.replace(manifest_path)
        print(f"Wrote {count} projected tiles to {product} and updated {manifest_path}")


if __name__ == "__main__":
    main()
