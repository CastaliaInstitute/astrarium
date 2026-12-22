#!/usr/bin/env python3
"""Tile a body-fixed elevation GeoTIFF into Atlas geographic LOD tiles.

Requires rasterio and numpy. Projected inputs are transformed to the geodetic
CRS associated with their body-fixed source CRS; Earth WGS84 is never assumed.
Each input is emitted as its own source layer so local high-resolution data
can override global data by coverage. Tiles can use float32 or quantized int16.
"""

from __future__ import annotations

import argparse
import gzip
import json
import math
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
import rasterio
from affine import Affine
from rasterio.crs import CRS
from rasterio.enums import Resampling
from rasterio.transform import from_bounds
from rasterio.windows import Window
from rasterio.warp import reproject, transform_bounds


TILE_SIZE = 256


def tile_bounds(z: int, x: int, y: int) -> tuple[float, float, float, float]:
    """Geographic quadtree matrix: level 0 is two 180° x 180° tiles."""
    width, height = 1 << (z + 1), 1 << z
    west = -180.0 + 360.0 * x / width
    east = -180.0 + 360.0 * (x + 1) / width
    north = 90.0 - 180.0 * y / height
    south = 90.0 - 180.0 * (y + 1) / height
    return west, south, east, north


def tile_range(bounds: tuple[float, float, float, float], z: int):
    west, south, east, north = bounds
    width, height = 1 << (z + 1), 1 << z
    x0 = max(0, min(width - 1, math.floor((west + 180.0) / 360.0 * width)))
    x1 = max(0, min(width - 1, math.floor((east + 180.0) / 360.0 * width)))
    y0 = max(0, min(height - 1, math.floor((90.0 - north) / 180.0 * height)))
    y1 = max(0, min(height - 1, math.floor((90.0 - south) / 180.0 * height)))
    return x0, x1, y0, y1


def make_tile(src, body_crs, z: int, x: int, y: int, value_scale: float = 1.0,
              value_offset: float = 0.0) -> np.ndarray:
    west, south, east, north = tile_bounds(z, x, y)
    transform = from_bounds(west, south, east, north, TILE_SIZE, TILE_SIZE)
    out = np.full((TILE_SIZE, TILE_SIZE), np.nan, dtype=np.float32)
    reproject(
        source=rasterio.band(src, 1), destination=out,
        src_transform=src.transform, src_crs=src.crs,
        src_nodata=src.nodata, dst_transform=transform, dst_crs=body_crs,
        dst_nodata=np.nan, resampling=Resampling.bilinear,
        init_dest_nodata=True,
    )
    if value_scale != 1.0:
        np.multiply(out, value_scale, out=out, where=np.isfinite(out))
    if value_offset != 0.0:
        np.add(out, value_offset, out=out, where=np.isfinite(out))
    return out


def normalize_global_longitudes(source_path: Path, temp_path: Path) -> tuple[Path, bool]:
    """Rotate a global 0..360 cylindrical raster into the -180..180 tile domain."""
    with rasterio.open(source_path) as src:
        body_crs = src.crs if src.crs.is_geographic else src.crs.geodetic_crs
        if body_crs is None:
            return source_path, False
        left, bottom, right, top = transform_bounds(
            src.crs, body_crs, *src.bounds, densify_pts=41
        )
        is_full_global = (
            abs(top - bottom) >= 179.0 and src.width >= src.height * 1.9
            and (src.crs.is_geographic and src.bounds.right - src.bounds.left >= 350
                 or not src.crs.is_geographic and right - left < 1.0)
        )
        needs_rotation = is_full_global and (
            src.crs.is_geographic and src.bounds.left >= 0
            or not src.crs.is_geographic and right - left < 1.0
        )
        if not needs_rotation:
            return source_path, False
        if src.width % 2:
            raise ValueError(f"{source_path}: global 0..360 raster width must be even to rotate cleanly")
        half = src.width // 2
        profile = src.profile.copy()
        if src.crs.is_geographic:
            normalized_crs = src.crs
            normalized_transform = src.transform * Affine.translation(-half, 0)
        else:
            projection = src.crs.to_dict()
            if projection.get("proj") != "eqc":
                raise ValueError(f"{source_path}: wrapped projected global rasters must use equirectangular projection")
            projection["lon_0"] = 0
            normalized_crs = CRS.from_dict(projection)
            normalized_transform = src.transform
        profile.update(transform=normalized_transform, crs=normalized_crs,
                       compress="deflate", tiled=True, blockxsize=256, blockysize=256)
        with rasterio.open(temp_path, "w", **profile) as out:
            rows_per_chunk = max(1, min(512, src.height))
            for row in range(0, src.height, rows_per_chunk):
                rows = min(rows_per_chunk, src.height - row)
                right_half = src.read(window=Window(half, row, half, rows))
                left_half = src.read(window=Window(0, row, half, rows))
                out.write(right_half, window=Window(0, row, half, rows))
                out.write(left_half, window=Window(half, row, half, rows))
            out.update_tags(**src.tags())
        return temp_path, True


def build_layer(args, source_path: Path, layer_dir: Path) -> dict:
    layer_dir.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(prefix="atlas-lon-normalize-") as temporary:
        temp_path = Path(temporary) / "normalized.tif"
        source_path, was_rotated = normalize_global_longitudes(source_path, temp_path)
        return _build_layer_from_normalized_source(args, source_path, layer_dir, was_rotated)


def _build_layer_from_normalized_source(args, source_path: Path, layer_dir: Path, was_rotated: bool) -> dict:
    with rasterio.open(source_path) as src:
        if src.count < 1 or src.crs is None:
            raise ValueError(f"{source_path}: expected a georeferenced elevation raster")
        body_crs = src.crs if src.crs.is_geographic else src.crs.geodetic_crs
        if body_crs is None or not body_crs.is_geographic:
            raise ValueError(f"{source_path}: CRS {src.crs} has no geographic body-fixed CRS")
        if was_rotated:
            left, bottom, right, top = -180.0, -90.0, 180.0, 90.0
        else:
            left, bottom, right, top = src.bounds
        if src.crs != body_crs and not was_rotated:
            left, bottom, right, top = transform_bounds(
                src.crs, body_crs, left, bottom, right, top, densify_pts=41
            )
        wraps_antimeridian = False
        if not was_rotated:
            if right - left >= 359.999:
                left, right = -180.0, 180.0
            else:
                left = ((left + 180.0) % 360.0) - 180.0
                right = ((right + 180.0) % 360.0) - 180.0
                wraps_antimeridian = left > right
        bounds = (left, max(-90.0, bottom), right, min(90.0, top))
        if args.coverage_lon_lat is not None:
            override = tuple(args.coverage_lon_lat)
            west, south, east, north = override
            if not (-180.0 <= west < east <= 180.0 and -90.0 <= south < north <= 90.0):
                raise ValueError("--coverage-lon-lat must be west south east north in -180..180/ -90..90")
            bounds = override
            wraps_antimeridian = False
        if (not wraps_antimeridian and bounds[0] >= bounds[2]) or bounds[1] >= bounds[3]:
            raise ValueError(f"{source_path}: bounds do not overlap the geographic tile matrix")
        bounds_parts = (
            [(bounds[0], bounds[1], 180.0, bounds[3]),
             (-180.0, bounds[1], bounds[2], bounds[3])]
            if wraps_antimeridian else [bounds]
        )

        layer_dir.mkdir(parents=True, exist_ok=True)
        tile_count = 0
        suffix = "i16" if args.tile_dtype == "int16" else "f32"
        for z in range(args.min_level, args.max_level + 1):
            tile_coords = set()
            for part in bounds_parts:
                x0, x1, y0, y1 = tile_range(part, z)
                tile_coords.update((x, y) for y in range(y0, y1 + 1)
                                   for x in range(x0, x1 + 1))
            for x, y in sorted(tile_coords, key=lambda coordinate: (coordinate[1], coordinate[0])):
                    out = layer_dir / str(z) / str(x) / f"{y}.{suffix}.gz"
                    out.parent.mkdir(parents=True, exist_ok=True)
                    if args.resume and out.exists():
                        expected = TILE_SIZE * TILE_SIZE * (2 if args.tile_dtype == "int16" else 4)
                        try:
                            with gzip.open(out, "rb") as stream:
                                if len(stream.read(expected + 1)) == expected:
                                    tile_count += 1
                                    continue
                        except OSError:
                            pass
                        out.unlink(missing_ok=True)
                    tile = make_tile(src, body_crs, z, x, y,
                                     args.input_scale_to_output, args.input_offset_to_output)
                    if not np.isfinite(tile).any():
                        continue
                    with gzip.open(out, "wb", compresslevel=6) as stream:
                        if args.tile_dtype == "int16":
                            valid = tile[np.isfinite(tile)]
                            if valid.size and (valid.min() < -32767 or valid.max() > 32767):
                                raise ValueError(f"{source_path}: elevation range exceeds int16 meters; use --tile-dtype float32")
                            encoded = np.full(tile.shape, -32768, dtype="<i2")
                            encoded[np.isfinite(tile)] = np.rint(tile[np.isfinite(tile)]).astype("<i2")
                            stream.write(encoded.tobytes())
                        else:
                            stream.write(tile.astype("<f4", copy=False).tobytes())
                    tile_count += 1

        return {
            "id": args.layer_id,
            "name": args.layer_name,
            "source": args.source_uri or str(source_path),
            "citation": args.citation,
            "license": args.license,
            "horizontalCrs": body_crs.to_string(),
            "sourceCrs": src.crs.to_string(),
            "coordinateFrame": args.coordinate_frame,
            "sourceLongitudeConvention": args.source_longitude_convention or (
                "0..360 rotated to -180..180" if was_rotated else
                "-180..180, coverage crosses antimeridian" if wraps_antimeridian else "-180..180"
            ),
            "verticalDatum": args.vertical_datum,
            "referenceRadiusKm": args.reference_radius_km,
            "units": args.units,
            "inputScaleToOutput": args.input_scale_to_output,
            "inputOffsetToOutput": args.input_offset_to_output,
            "sourceResolution": [abs(src.transform.a), abs(src.transform.e)],
            "sourceNodata": src.nodata,
            "coverageLonLat": list(bounds),
            "tileFormat": f"gzip-{args.tile_dtype}-le-row-major-north-to-south",
            "sampleType": args.tile_dtype,
            "sampleScale": 1.0,
            "sampleOffset": 0.0,
            "sampleNoData": -32768 if args.tile_dtype == "int16" else "NaN",
            "tileSize": TILE_SIZE,
            "minLevel": args.min_level,
            "maxLevel": args.max_level,
            "tileCount": tile_count,
            "urlTemplate": f"{args.layer_id}/{{z}}/{{x}}/{{y}}.{suffix}.gz",
        }


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("input", type=Path, help="body-fixed geographic elevation GeoTIFF")
    p.add_argument("output", type=Path, help="output directory for terrain tiles")
    p.add_argument("--body", required=True, help="body name, e.g. Mars")
    p.add_argument("--layer-id", required=True)
    p.add_argument("--layer-name", required=True)
    p.add_argument("--citation", required=True)
    p.add_argument("--source-uri", help="canonical source asset URL or catalog identifier")
    p.add_argument("--license", default="unknown")
    p.add_argument("--vertical-datum", required=True)
    p.add_argument("--coordinate-frame", default="IAU_BODY_FIXED",
                   help="orientation frame for horizontal coordinates, e.g. MOON_PA_DE421")
    p.add_argument("--source-longitude-convention",
                   help="override longitude convention metadata, e.g. 0..360 east-positive")
    p.add_argument("--reference-radius-km", type=float,
                   help="radial reference surface radius for these elevations, when applicable")
    p.add_argument("--units", default="m")
    p.add_argument("--input-scale-to-output", type=float, default=1.0,
                   help="multiply source values by this factor before quantization; output unit is --units")
    p.add_argument("--input-offset-to-output", type=float, default=0.0,
                   help="add this value after scaling source values; useful when source stores radius, not elevation")
    p.add_argument("--min-level", type=int, default=0)
    p.add_argument("--max-level", type=int, default=8)
    p.add_argument("--coverage-lon-lat", nargs=4, type=float, metavar=("WEST", "SOUTH", "EAST", "NORTH"),
                   help="override the geographic coverage bounds (e.g. for a polar-projection footprint)")
    p.add_argument("--tile-dtype", choices=("float32", "int16"), default="float32")
    p.add_argument("--resume", action="store_true", help="reuse valid tiles already present in the output layer")
    args = p.parse_args()
    if not math.isfinite(args.input_scale_to_output) or not math.isfinite(args.input_offset_to_output):
        p.error("input value conversion scale and offset must be finite")
    if not 0 <= args.min_level <= args.max_level <= 16:
        p.error("levels must satisfy 0 <= min-level <= max-level <= 16")

    body_dir = args.output / args.body.lower().replace(" ", "-")
    layer = build_layer(args, args.input, body_dir / args.layer_id)
    manifest_path = body_dir / "manifest.json"
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    manifest = {"body": args.body, "tileMatrix": "geographic-lonlat", "layers": []}
    if manifest_path.exists():
        manifest = json.loads(manifest_path.read_text())
        manifest.setdefault("layers", [])
        manifest["layers"] = [x for x in manifest["layers"] if x.get("id") != args.layer_id]
    manifest["layers"].append(layer)
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")
    print(f"Wrote {layer['tileCount']} tiles and {manifest_path}")


if __name__ == "__main__":
    main()
