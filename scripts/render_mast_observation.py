#!/usr/bin/env python3
"""Render one public HST/JWST MAST FITS product onto an Astrarium sky patch.

The renderer reads only the SCI/WHT byte ranges needed for the requested field,
uses the FITS WCS for reprojection, and registers the resulting real-pixel layer
in the PWA observation selector. No MAST preview image or generated matte is used.
"""

from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import math
import re
from pathlib import Path
import sys
import urllib.parse

import numpy as np
import requests
from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
PWA_ROOT = ROOT / "parent-pwa"
IMPORT_DIR = PWA_ROOT / "observations/imported"
MAST_DOWNLOAD = "https://mast.stsci.edu/api/v0.1/Download/file?"


def local_file_path(url: str) -> Path | None:
    parsed = urllib.parse.urlparse(url)
    if parsed.scheme != "file":
        return None
    return Path(urllib.parse.unquote(parsed.path))


def parse_value(card: str):
    raw = card[10:80].strip()
    if raw.startswith("'"):
        return raw[1:].split("'", 1)[0].strip()
    raw = raw.split("/", 1)[0].strip()
    try:
        value = float(raw.replace("D", "E"))
        return int(value) if value.is_integer() else value
    except ValueError:
        return raw


def read_header(url: str, offset: int) -> tuple[dict, int]:
    local_path = local_file_path(url)
    if local_path is not None:
        with local_path.open("rb") as source:
            source.seek(offset)
            data = source.read(131072)
    else:
        request = requests.get(url, headers={"Range": f"bytes={offset}-{offset + 131071}"}, timeout=(10, 60))
        request.raise_for_status()
        if request.status_code != 206:
            raise RuntimeError(f"MAST did not honor FITS header byte range at {offset}")
        data = request.content
    header = {}
    for block_offset in range(0, len(data), 2880):
        block = data[block_offset:block_offset + 2880]
        if len(block) != 2880:
            break
        for i in range(0, 2880, 80):
            card = block[i:i + 80].decode("ascii", "replace")
            key = card[:8].strip()
            if key == "END":
                return header, offset + block_offset + 2880
            if card[8:10] == "= ":
                header[key] = parse_value(card)
    raise RuntimeError(f"Could not find FITS END card at offset {offset}")


def hdu_data_size(header: dict) -> int:
    axes = int(header.get("NAXIS", 0))
    pixels = math.prod(int(header.get(f"NAXIS{i}", 0)) for i in range(1, axes + 1)) if axes else 0
    bitpix = abs(int(header.get("BITPIX", 8)))
    size = pixels * bitpix // 8
    return (size + int(header.get("PCOUNT", 0))) * int(header.get("GCOUNT", 1))


def image_hdu(url: str, requested: str | None = None) -> tuple[dict, int]:
    offset = 0
    first_float_image = None
    while True:
        try:
            header, data_offset = read_header(url, offset)
        except requests.HTTPError as error:
            if error.response is not None and error.response.status_code == 416:
                if requested in (None, "SCI") and first_float_image:
                    return first_float_image
                raise ValueError(f"FITS product has no {requested or 'floating image'} HDU") from error
            raise
        name = str(header.get("EXTNAME", "PRIMARY")).strip().upper()
        is_image = int(header.get("NAXIS", 0)) == 2 and int(header.get("BITPIX", 0)) in (-64, -32, 32, 16, 8, -16)
        if is_image and (requested is None or name == requested.upper()):
            return header, data_offset
        if is_image and first_float_image is None:
            first_float_image = (header, data_offset)
        offset = (data_offset + hdu_data_size(header) + 2879) // 2880 * 2880
        if offset <= 0 or offset > 10_000_000_000:
            break
    if requested in (None, "SCI") and first_float_image:
        return first_float_image
    raise ValueError(f"FITS product has no {requested or 'floating image'} HDU")


def cutout_rows(url: str, header: dict, data_offset: int, bounds: tuple[int, int, int, int]) -> np.ndarray:
    x0, y0, x1, y1 = bounds
    nx, width = int(header["NAXIS1"]), x1 - x0
    bitpix = int(header["BITPIX"])
    bytes_per_pixel = abs(bitpix) // 8
    row_bytes = nx * bytes_per_pixel
    dtype = {-64: ">f8", -32: ">f4", 32: ">i4", 16: ">i2", 8: "u1", -16: ">u2"}[bitpix]
    cut = np.empty((y1 - y0, width), dtype=np.float32)
    local_path = local_file_path(url)
    if local_path is not None:
        with local_path.open("rb") as source:
            for row, y in enumerate(range(y0, y1)):
                start = data_offset + y * row_bytes + x0 * bytes_per_pixel
                source.seek(start)
                payload = source.read(width * bytes_per_pixel)
                if len(payload) != width * bytes_per_pixel:
                    raise RuntimeError(f"Unexpected short local FITS row in {local_path}")
                cut[row] = np.frombuffer(payload, dtype=dtype)
        return cut
    # Fetch only requested columns and parallelize independent row batches.
    # This keeps wide HST skycell cutouts manageable without transferring full rows.
    batches = []
    for first_y in range(y0, y1, 128):
        last_y = min(y1, first_y + 128)
        ranges = []
        for y in range(first_y, last_y):
            start = data_offset + y * row_bytes + x0 * bytes_per_pixel
            ranges.append(f"{start}-{start + width * bytes_per_pixel - 1}")
        batches.append((first_y, last_y, ranges))

    def fetch_rows(batch):
        first_y, last_y, ranges = batch
        response = requests.get(url, headers={"Range": "bytes=" + ",".join(ranges)}, timeout=(20, 180))
        response.raise_for_status()
        if response.status_code != 206:
            raise RuntimeError(f"MAST did not honor image row ranges: {url}")
        boundary = response.headers.get("Content-Type", "").split("boundary=", 1)[-1].strip('"')
        if not boundary:
            raise RuntimeError("MAST did not return a multipart range response")
        parts = response.content.split(("--" + boundary).encode())[1:-1]
        if len(parts) != last_y - first_y:
            raise RuntimeError(f"Expected {last_y-first_y} FITS row ranges, received {len(parts)}")
        rows = np.empty((last_y - first_y, width), dtype=np.float32)
        for row, part in enumerate(parts):
            part_header, separator, payload = part.partition(b"\r\n\r\n")
            payload = payload.removesuffix(b"\r\n")
            match = re.search(rb"Content-range:\s*bytes\s+(\d+)-(\d+)", part_header, re.I)
            if not separator or not match or len(payload) != width * bytes_per_pixel:
                raise RuntimeError("Unexpected FITS cutout byte range returned by MAST")
            rows[row] = np.frombuffer(payload, dtype=dtype)
        return first_y, rows

    with ThreadPoolExecutor(max_workers=8) as pool:
        for first_y, rows in pool.map(fetch_rows, batches):
            cut[first_y - y0:first_y - y0 + rows.shape[0]] = rows
    return cut


def cached_cutout(url: str, header: dict, offset: int, bounds: tuple[int, int, int, int], extension: str) -> np.ndarray:
    cache_dir = ROOT / "data/mast-observation-cutouts"
    identity = json.dumps({"url": url, "extension": extension, "offset": offset, "shape": [header.get("NAXIS1"), header.get("NAXIS2")], "bounds": bounds}, sort_keys=True)
    path = cache_dir / f"{hashlib.sha256(identity.encode()).hexdigest()}.npy"
    if path.is_file():
        return np.load(path, mmap_mode="r")
    result = cutout_rows(url, header, offset, bounds)
    cache_dir.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(".npy.tmp")
    with temp.open("wb") as stream:
        np.save(stream, result)
    temp.replace(path)
    return result


def wcs_matrix(header: dict) -> np.ndarray:
    if all(key in header for key in ("CD1_1", "CD1_2", "CD2_1", "CD2_2")):
        return np.array([[header["CD1_1"], header["CD1_2"]], [header["CD2_1"], header["CD2_2"]]], float)
    pc = np.array([[header.get("PC1_1", 1), header.get("PC1_2", 0)],
                   [header.get("PC2_1", 0), header.get("PC2_2", 1)]], float)
    return np.diag([header["CDELT1"], header["CDELT2"]]) @ pc


def source_pixels(header: dict, ra: np.ndarray, dec: np.ndarray):
    ra0, dec0 = math.radians(float(header["CRVAL1"])), math.radians(float(header["CRVAL2"]))
    dra = (ra - ra0 + math.pi) % (2 * math.pi) - math.pi
    cosc = np.sin(dec0) * np.sin(dec) + math.cos(dec0) * np.cos(dec) * np.cos(dra)
    safe = np.maximum(cosc, 1e-10)
    xi = np.cos(dec) * np.sin(dra) / safe * 180 / math.pi
    eta = (math.cos(dec0) * np.sin(dec) - math.sin(dec0) * np.cos(dec) * np.cos(dra)) / safe * 180 / math.pi
    delta = np.linalg.inv(wcs_matrix(header)) @ np.stack([xi.ravel(), eta.ravel()])
    sx = (float(header["CRPIX1"]) - 1 + delta[0]).reshape(ra.shape)
    sy = (float(header["CRPIX2"]) - 1 + delta[1]).reshape(dec.shape)
    return sx, sy, cosc


def output_sky_grid(center_ra: float, center_dec: float, field_width: float, width: int, height: int, field_height: float, position_angle_deg: float = 0):
    scale_x = field_width / width / 3600 * math.pi / 180
    scale_y = field_height / height / 3600 * math.pi / 180
    xx, yy = np.meshgrid(np.arange(width, dtype=np.float64), np.arange(height, dtype=np.float64))
    dx = (xx - (width - 1) / 2) * scale_x
    north = -(yy - (height - 1) / 2) * scale_y
    angle = math.radians(position_angle_deg)
    # Positive position angle rotates the sky counter-clockwise on the image:
    # north moves to the left of vertical, matching astronomical image roll.
    xi = dx * math.cos(angle) - north * math.sin(angle)
    eta = dx * math.sin(angle) + north * math.cos(angle)
    rho = np.hypot(xi, eta)
    c, safe = np.arctan(rho), np.where(rho == 0, 1.0, rho)
    ra0, dec0 = math.radians(center_ra), math.radians(center_dec)
    dec = np.arcsin(np.cos(c) * math.sin(dec0) + eta * np.sin(c) * math.cos(dec0) / safe)
    ra = ra0 + np.arctan2(xi * np.sin(c), safe * math.cos(dec0) * np.cos(c) - eta * math.sin(dec0) * np.sin(c))
    return ra, dec


def image_bounds(header: dict, ra: np.ndarray, dec: np.ndarray):
    sx, sy, cosc = source_pixels(header, ra, dec)
    nx, ny = int(header["NAXIS1"]), int(header["NAXIS2"])
    inside = (cosc > 0) & (sx >= -2) & (sx <= nx + 1) & (sy >= -2) & (sy <= ny + 1)
    if not inside.any():
        raise ValueError("Requested sky field does not intersect this FITS image")
    x0 = max(0, int(np.floor(sx[inside].min())) - 2)
    x1 = min(nx, int(np.ceil(sx[inside].max())) + 3)
    y0 = max(0, int(np.floor(sy[inside].min())) - 2)
    y1 = min(ny, int(np.ceil(sy[inside].max())) + 3)
    return (x0, y0, x1, y1)


def reproject(crop, header, bounds, ra, dec):
    sx, sy, cosc = source_pixels(header, ra, dec)
    x0, y0, _, _ = bounds
    sx, sy = sx - x0, sy - y0
    ix, iy = np.floor(sx).astype(np.int32), np.floor(sy).astype(np.int32)
    dx, dy = sx - ix, sy - iy
    valid = (cosc > 0) & (ix >= 0) & (iy >= 0) & (ix + 1 < crop.shape[1]) & (iy + 1 < crop.shape[0])
    x, y = np.clip(ix, 0, crop.shape[1] - 2), np.clip(iy, 0, crop.shape[0] - 2)
    a, b, c, d = crop[y, x], crop[y, x + 1], crop[y + 1, x], crop[y + 1, x + 1]
    values = (a * (1 - dx) + b * dx) * (1 - dy) + (c * (1 - dx) + d * dx) * dy
    valid &= np.isfinite(values) & np.isfinite(a) & np.isfinite(b) & np.isfinite(c) & np.isfinite(d)
    values[~valid] = np.nan
    return values, valid


def reproject_nearest(crop, header, bounds, ra, dec):
    """Nearest-neighbor projection for integer data-quality bitmasks."""
    sx, sy, cosc = source_pixels(header, ra, dec)
    x0, y0, _, _ = bounds
    ix = np.rint(sx - x0).astype(np.int64)
    iy = np.rint(sy - y0).astype(np.int64)
    valid = (cosc > 0) & (ix >= 0) & (iy >= 0) & (ix < crop.shape[1]) & (iy < crop.shape[0])
    values = np.zeros(ra.shape, dtype=crop.dtype)
    values[valid] = crop[iy[valid], ix[valid]]
    return values, valid


def observation_url(product: dict) -> str:
    if product.get("product_url"):
        return product["product_url"]
    return MAST_DOWNLOAD + urllib.parse.urlencode({"uri": product["product_uri"]})


def render_product(product: dict, center_ra: float, center_dec: float, field: float, size: int, height: int | None = None, field_height: float | None = None, position_angle_deg: float = 0, black_percentile: float = 20, white_percentile: float = 99.8):
    url = observation_url(product)
    science_header, science_offset = image_hdu(url, "SCI")
    height = height or size
    field_height = field_height if field_height is not None else field * height / size
    ra, dec = output_sky_grid(center_ra, center_dec, field, size, height, field_height, position_angle_deg)
    science_bounds = image_bounds(science_header, ra, dec)
    science_crop = cached_cutout(url, science_header, science_offset, science_bounds, "SCI")
    science, valid = reproject(science_crop, science_header, science_bounds, ra, dec)
    weight_header = None
    weight_offset = None
    weight_bounds = None
    error_header = None
    error_offset = None
    error_bounds = None
    weight_wcs_inherited = False
    error_wcs_inherited = False
    dq_header = None
    dq_offset = None
    dq_bounds = None
    dq_wcs_inherited = False
    weight = np.ones_like(science, dtype=np.float32)
    try:
        weight_header, weight_offset = image_hdu(url, "WHT")
        wcs_keys = ("CRPIX1", "CRPIX2", "CRVAL1", "CRVAL2", "CTYPE1", "CTYPE2")
        if any(key not in weight_header for key in wcs_keys):
            if (weight_header.get("NAXIS1"), weight_header.get("NAXIS2")) == (science_header.get("NAXIS1"), science_header.get("NAXIS2")):
                weight_header = {**science_header, **weight_header}
                weight_wcs_inherited = True
            else:
                raise ValueError("WHT image has no WCS and dimensions differ from SCI")
        weight_bounds = image_bounds(weight_header, ra, dec)
        weight_crop = cached_cutout(url, weight_header, weight_offset, weight_bounds, "WHT")
        weight, weight_valid = reproject(weight_crop, weight_header, weight_bounds, ra, dec)
        valid &= weight_valid & np.isfinite(weight) & (weight > 0)
    except (ValueError, requests.HTTPError, RuntimeError):
        weight_header = None
        try:
            error_header, error_offset = image_hdu(url, "ERR")
            wcs_keys = ("CRPIX1", "CRPIX2", "CRVAL1", "CRVAL2", "CTYPE1", "CTYPE2")
            if any(key not in error_header for key in wcs_keys):
                if (error_header.get("NAXIS1"), error_header.get("NAXIS2")) == (science_header.get("NAXIS1"), science_header.get("NAXIS2")):
                    error_header = {**science_header, **error_header}
                    error_wcs_inherited = True
                else:
                    raise ValueError("ERR image has no WCS and dimensions differ from SCI")
            error_bounds = image_bounds(error_header, ra, dec)
            error_crop = cached_cutout(url, error_header, error_offset, error_bounds, "ERR")
            error, error_valid = reproject(error_crop, error_header, error_bounds, ra, dec)
            error_valid &= np.isfinite(error) & (error > 0)
            valid &= error_valid
            weight = np.where(error_valid, 1 / np.square(np.maximum(error, 1e-12)), 0).astype(np.float32)
        except (ValueError, requests.HTTPError, RuntimeError):
            error_header = None
    if str(product.get("mission", "")).upper() == "JWST":
        try:
            dq_header, dq_offset = image_hdu(url, "DQ")
            wcs_keys = ("CRPIX1", "CRPIX2", "CRVAL1", "CRVAL2", "CTYPE1", "CTYPE2")
            if any(key not in dq_header for key in wcs_keys):
                if (dq_header.get("NAXIS1"), dq_header.get("NAXIS2")) == (science_header.get("NAXIS1"), science_header.get("NAXIS2")):
                    dq_header = {**science_header, **dq_header}
                    dq_wcs_inherited = True
                else:
                    raise ValueError("DQ image has no WCS and dimensions differ from SCI")
            dq_bounds = image_bounds(dq_header, ra, dec)
            dq_crop = cached_cutout(url, dq_header, dq_offset, dq_bounds, "DQ")
            dq, dq_valid = reproject_nearest(dq_crop, dq_header, dq_bounds, ra, dec)
            # DO_NOT_USE is bit 0 (value 1). SATURATED alone is intentionally
            # retained: valid pre-saturation ramp groups can still yield SCI data.
            valid &= dq_valid & ((dq.astype(np.uint64) & 1) == 0)
        except (ValueError, requests.HTTPError, RuntimeError):
            dq_header = None
    science[~valid] = np.nan
    finite = science[valid & np.isfinite(science)]
    if finite.size == 0:
        raise ValueError("No valid science pixels in requested sky patch")
    positive = finite[finite > 0]
    if not 0 <= black_percentile < white_percentile <= 100:
        raise ValueError("Display stretch percentiles must satisfy 0 <= black < white <= 100")
    black, white = np.percentile(positive if positive.size else finite, [black_percentile, white_percentile])
    scaled = np.clip((np.nan_to_num(science, nan=black) - black) / max(float(white - black), 1e-30), 0, 1)
    stretched = np.arcsinh(8 * scaled) / np.arcsinh(8)
    stretched[~valid] = 0
    return stretched.astype(np.float32), valid, {
        "science_header": science_header,
        "science_offset": science_offset,
        "science_bounds": science_bounds,
        "weight_header": weight_header,
        "weight_offset": weight_offset,
        "weight_bounds": weight_bounds,
        "error_header": error_header,
        "error_offset": error_offset,
        "error_bounds": error_bounds,
        "dq_header": dq_header,
        "dq_offset": dq_offset,
        "dq_bounds": dq_bounds,
        "linear_science": science,
        "weight_map": np.where(valid, np.nan_to_num(weight, nan=0), 0).astype(np.float32),
        "weight_wcs_inherited": weight_wcs_inherited,
        "error_wcs_inherited": error_wcs_inherited,
        "dq_wcs_inherited": dq_wcs_inherited,
        "valid_coverage_fraction": float(valid.mean()),
        "display_stretch": {"black": float(black), "white": float(white), "black_percentile": black_percentile, "white_percentile": white_percentile, "method": f"asinh(8x), {black_percentile:g}th–{white_percentile:g}th percentile"},
    }


def compose_rgb(rendered):
    common = np.logical_and.reduce([valid for _, valid, _ in rendered])
    if not common.any():
        raise ValueError("Selected filters have no valid sky coverage")
    rgb_channels = []
    stretches = []
    for pixels, valid, details in rendered:
        # render_product already applies the calibrated per-filter asinh stretch.
        # Do not stretch again: that turns background noise into a visible veil.
        channel = np.clip(pixels, 0, 1).copy()
        channel[~valid] = 0
        rgb_channels.append(channel)
        stretches.append({**details["display_stretch"], "method": "single asinh stretch; RGB channel mapped without a second stretch"})
    rgb = np.stack(rgb_channels, axis=2)
    rgb[~common] = 0
    return Image.fromarray(np.clip(rgb * 255, 0, 255).astype(np.uint8), "RGB"), common, stretches


def compose_palette(rendered, palette, gain=0.9, layer_gains=None):
    """Add calibrated filter layers using explicit published false-color RGB values."""
    output_valid = np.logical_or.reduce([valid for _, valid, _ in rendered])
    if not output_valid.any():
        raise ValueError("Selected filters have no common valid sky coverage")
    rgb = np.zeros((*rendered[0][0].shape, 3), dtype=np.float32)
    stretches = []
    layer_gains = layer_gains or [1.0] * len(rendered)
    for (pixels, valid, details), color, layer_gain in zip(rendered, palette, layer_gains):
        # Masks are filter-specific: a saturated core in one band must not erase
        # valid measurements from the other bands at the same sky position.
        layer = np.where(valid, np.clip(pixels, 0, 1), 0) * layer_gain
        for channel in range(3):
            rgb[:, :, channel] += layer * (color[channel] / 255)
        stretches.append({**details["display_stretch"], "display_gain": float(layer_gain), "method": "single asinh stretch; per-filter display gain; filter color added using published RGB palette"})
    rgb[~output_valid] = 0
    # A common smooth shoulder prevents six additive bands from clipping broad
    # nebular regions to white while preserving their relative filter colors.
    rgb = -np.expm1(-gain * rgb)
    return Image.fromarray(np.clip(rgb * 255, 0, 255).astype(np.uint8), "RGB"), output_valid, stretches


def coadd_hubble_filter(rendered):
    numerator = np.zeros(rendered[0][0].shape, dtype=np.float64)
    denominator = np.zeros_like(numerator)
    for _, valid, info in rendered:
        weights = info["weight_map"]
        numerator += np.nan_to_num(info["linear_science"], nan=0) * weights
        denominator += weights
    valid = denominator > 0
    if not valid.any():
        raise ValueError("Hubble filter tiles have no valid coverage")
    linear = np.zeros_like(numerator, dtype=np.float32)
    linear[valid] = (numerator[valid] / denominator[valid]).astype(np.float32)
    values = linear[valid]
    positive = values[values > 0]
    # IR images have a broad, low-surface-brightness nebular component. A high
    # black point hides that structure, while a very high white point lets a
    # few saturated stars suppress the rest of the field.
    black_percentile, white_percentile = 2, 99.4
    black, white = np.percentile(positive if positive.size else values, [black_percentile, white_percentile])
    scaled = np.clip((linear - black) / max(float(white - black), 1e-30), 0, 1)
    stretched = np.arcsinh(8 * scaled) / np.arcsinh(8)
    stretched[~valid] = 0
    return stretched.astype(np.float32), valid, {"black": float(black), "white": float(white), "black_percentile": black_percentile, "white_percentile": white_percentile, "method": "weighted SCI coadd; asinh(8x), 2nd–99.4th percentile"}, denominator


def compose_hubble_infrared(
    rendered,
    short_count,
    short_gain=0.927,
    long_red_gain=1.138,
    long_green_gain=0.95,
    short_gamma=0.94,
    long_red_gamma=0.78,
    long_green_gamma=0.66,
):
    """Coadd matching HST tiles, then map F110W blue and F160W yellow."""
    short, short_valid, short_stretch, short_weight = coadd_hubble_filter(rendered[:short_count])
    long, long_valid, long_stretch, long_weight = coadd_hubble_filter(rendered[short_count:])
    common = short_valid & long_valid
    if not common.any():
        raise ValueError("F110W and F160W have no common valid sky coverage")
    rgb = np.stack([
        np.clip(np.power(long, long_red_gamma) * long_red_gain, 0, 1),
        np.clip(np.power(long, long_green_gamma) * long_green_gain, 0, 1),
        np.clip(np.power(short, short_gamma) * short_gain, 0, 1),
    ], axis=2)
    rgb[~common] = 0
    image = Image.fromarray(np.clip(rgb * 255, 0, 255).astype(np.uint8), "RGB")
    mapping = [
        {"filter": "F110W", "display_color": "blue", "display_gain": {"blue": short_gain}, "display_gamma": {"blue": short_gamma}, "display_stretch": short_stretch, "tile_coverage_fraction": float(short_valid.mean())},
        {"filter": "F160W", "display_color": "yellow", "display_gain": {"red": long_red_gain, "green": long_green_gain}, "display_gamma": {"red": long_red_gamma, "green": long_green_gamma}, "display_stretch": long_stretch, "tile_coverage_fraction": float(long_valid.mean())},
    ]
    return image, common, mapping


def safe_slug(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug or "mast-observation"


def update_import_index(entry: dict):
    IMPORT_DIR.mkdir(parents=True, exist_ok=True)
    index_path = IMPORT_DIR / "index.json"
    if index_path.exists():
        index = json.loads(index_path.read_text())
    else:
        index = {"schema": "astrarium-imported-observations-v1", "observations": []}
    rows = [row for row in index["observations"] if row.get("id") != entry["id"]]
    rows.append(entry)
    index["observations"] = rows
    index_path.write_text(json.dumps(index, indent=2) + "\n")

    sw_path = ROOT / "parent-pwa/sw.js"
    sw = sw_path.read_text()
    match = re.search(r"const SHELL = (\[.*?\]);", sw)
    if not match:
        raise RuntimeError("Could not locate service-worker precache list")
    import ast
    shell = ast.literal_eval(match.group(1))
    assets = ["./observations/imported/index.json", "./" + entry["image"]]
    if entry.get("reference"):
        assets.append("./" + entry["reference"]["image"])
    for url in assets:
        if url not in shell:
            shell.append(url)
    sw = sw[:match.start(1)] + json.dumps(shell, separators=(",", ":")) + sw[match.end(1):]
    sw = re.sub(r"atlas-shell-v(\d+)", lambda m: f"atlas-shell-v{int(m.group(1)) + 1}", sw)
    sw_path.write_text(sw)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", type=Path, required=True, help="Candidate manifest from query_mast_observations.py")
    selection = parser.add_mutually_exclusive_group(required=True)
    selection.add_argument("--product-index", type=int, help="Zero-based product index for a single-filter grayscale render")
    selection.add_argument("--blue-index", type=int, help="Blue channel product index; requires --green-index and --red-index")
    selection.add_argument("--palette-filter", action="append", help="Published false-color filter, as PRODUCT_INDEX:R,G,B; repeat once per filter")
    selection.add_argument("--hubble-ir", action="store_true", help="Two-filter Hubble infrared mapping; requires --short-index (F110W) and --long-index (F160W)")
    parser.add_argument("--short-index", type=int, action="append", help="Shorter wavelength product index for --hubble-ir (F110W → blue); repeat for adjacent tiles")
    parser.add_argument("--long-index", type=int, action="append", help="Longer wavelength product index for --hubble-ir (F160W → yellow); repeat for adjacent tiles")
    parser.add_argument("--green-index", type=int, help="Green channel product index for an RGB composite")
    parser.add_argument("--red-index", type=int, help="Red channel product index for an RGB composite")
    parser.add_argument("--center-ra", type=float, help="Output center RA in degrees (defaults to manifest target)")
    parser.add_argument("--center-dec", type=float, help="Output center Dec in degrees (defaults to manifest target)")
    parser.add_argument("--field-arcsec", type=float, default=120, help="Output field width in arcseconds")
    parser.add_argument("--size", type=int, default=1800, help="Output image width in pixels")
    parser.add_argument("--height", type=int, help="Optional rectangular output height; defaults to --size")
    parser.add_argument("--field-height-arcsec", type=float, help="Optional output field height; defaults to pixel-scale-matched --field-arcsec")
    parser.add_argument("--position-angle-deg", type=float, default=0, help="Rotate output field counter-clockwise; 0 is north-up for the sky grid")
    parser.add_argument("--palette-gain", type=float, default=0.9, help="Common compressive gain for additive palette composites")
    parser.add_argument("--palette-filter-gain", type=float, action="append", help="Per-filter display gain for palette composites; repeat in selected-filter order")
    parser.add_argument("--palette-black-percentile", type=float, default=1, help="Lower percentile for each palette-filter stretch; preserve diffuse emission with smaller values")
    parser.add_argument("--palette-white-percentile", type=float, default=99.8, help="Upper percentile for each palette-filter stretch")
    parser.add_argument("--f110w-blue-gain", type=float, default=0.927, help="Display gain for Hubble IR F110W blue channel")
    parser.add_argument("--f110w-blue-gamma", type=float, default=0.94, help="Power curve for stretched F110W values mapped to blue")
    parser.add_argument("--f160w-yellow-gain", type=float, default=1.138, help="Display gain for Hubble IR F160W red channel")
    parser.add_argument("--f160w-green-gain", type=float, default=0.95, help="Display gain for Hubble IR F160W green channel")
    parser.add_argument("--f160w-red-gamma", type=float, default=0.78, help="Power curve for stretched F160W values mapped to red")
    parser.add_argument("--f160w-green-gamma", type=float, default=0.66, help="Power curve for stretched F160W values mapped to green")
    parser.add_argument("--output-dir", type=Path, default=IMPORT_DIR)
    args = parser.parse_args()
    manifest = json.loads(args.manifest.read_text())
    products = manifest.get("products", [])
    palette = None
    palette_labels = None
    if args.palette_filter:
        try:
            parsed_palette = []
            for value in args.palette_filter:
                parts = value.split(":")
                if len(parts) == 2:
                    index, color = int(parts[0]), tuple(int(c) for c in parts[1].split(","))
                    label = None
                elif len(parts) == 3:
                    index, label, color = int(parts[0]), parts[1], tuple(int(c) for c in parts[2].split(","))
                else:
                    raise ValueError
                parsed_palette.append((index, label, color))
            if len(parsed_palette) < 2 or any(len(color) != 3 or any(c < 0 or c > 255 for c in color) for _, _, color in parsed_palette):
                raise ValueError
            palette = [color for _, _, color in parsed_palette]
            palette_labels = [label for _, label, _ in parsed_palette]
            indices = [index for index, _, _ in parsed_palette]
        except (ValueError, IndexError):
            parser.error("--palette-filter must be PRODUCT_INDEX:R,G,B or PRODUCT_INDEX:FILTER_LABEL:R,G,B; repeat per filter")
    elif args.hubble_ir:
        if not args.short_index or not args.long_index or len(args.short_index) != len(args.long_index):
            parser.error("--hubble-ir requires --short-index and --long-index")
        indices = [*args.short_index, *args.long_index]
    elif args.product_index is not None:
        indices = [args.product_index]
    else:
        indices = [args.blue_index, args.green_index, args.red_index]
    if args.product_index is None and not args.hubble_ir and not args.palette_filter and (args.green_index is None or args.red_index is None):
        parser.error("RGB rendering requires --blue-index, --green-index, and --red-index")
    if any(i < 0 or i >= len(products) for i in indices):
        parser.error(f"product indices must be between 0 and {len(products) - 1}")
    selected = [products[i] for i in indices]
    if palette_labels is not None:
        palette_labels = [label or (selected[i].get("filter") or "image") for i, label in enumerate(palette_labels)]
    center = manifest["center_icrs_deg"]
    ra = args.center_ra if args.center_ra is not None else float(center[0])
    dec = args.center_dec if args.center_dec is not None else float(center[1])
    height = args.height or args.size
    field_height = args.field_height_arcsec if args.field_height_arcsec is not None else args.field_arcsec * height / args.size
    if not 0 <= ra < 360 or not -90 <= dec <= 90 or args.field_arcsec <= 0 or field_height <= 0 or args.size < 32 or height < 32:
        parser.error("invalid output center, field size, or dimensions")
    composite = args.product_index is None
    hubble_ir = bool(args.hubble_ir)
    product = selected[0]
    filter_name = product.get("filter") or "image"
    if hubble_ir:
        short_count = len(args.short_index)
        if not all(p.get("filter") == "F110W" for p in selected[:short_count]) or not all(p.get("filter") == "F160W" for p in selected[short_count:]):
            parser.error("--hubble-ir expects F110W as short and F160W as long")
        filter_name = "F110W / F160W"
        label = "Hubble WFC3/IR Pillars (F110W blue · F160W yellow)"
        product_id = safe_slug(f"{manifest.get('target','target')}-hubble-wfc3ir-f110w-f160w")
    elif composite and palette is not None:
        filter_name = " / ".join(palette_labels)
        prefix = manifest.get("observation_label_prefix")
        label = f"{prefix} · " if prefix else ""
        label += f"{product.get('mission')} {product.get('instrument')} {len(selected)}-filter color composite ({filter_name})"
        product_id = safe_slug(f"{manifest.get('target','target')}-{product.get('mission')}-{filter_name}-palette-rgb")
    elif composite:
        channel_names = ("blue", "green", "red")
        channel_products = dict(zip(channel_names, selected))
        filter_name = " / ".join((channel_products[c].get("filter") or "image") for c in ("blue", "green", "red"))
        label = f"{product.get('mission')} {product.get('instrument')} RGB ({filter_name})"
        product_id = safe_slug(f"{manifest.get('target','target')}-{product.get('mission')}-{filter_name}-rgb")
    else:
        label = f"{product.get('mission')} {product.get('instrument')} {filter_name}"
        product_id = safe_slug(f"{manifest.get('target','target')}-{product.get('mission')}-{filter_name}-{product.get('product_filename','product')}")
    image_name = f"{product_id}.png"
    args.output_dir.mkdir(parents=True, exist_ok=True)
    if palette is not None and (not math.isfinite(args.palette_gain) or args.palette_gain <= 0 or not 0 <= args.palette_black_percentile < args.palette_white_percentile <= 100):
        parser.error("palette gain must be positive and percentiles must satisfy 0 <= black < white <= 100")
    palette_filter_gains = args.palette_filter_gain or [1.0] * len(selected)
    if palette is not None and (len(palette_filter_gains) != len(selected) or any(not math.isfinite(value) or value < 0 for value in palette_filter_gains)):
        parser.error("provide one finite, nonnegative --palette-filter-gain per selected palette filter")
    black_percentile = args.palette_black_percentile if palette is not None else 20
    white_percentile = args.palette_white_percentile if palette is not None else 99.8
    rendered = [render_product(p, ra, dec, args.field_arcsec, args.size, height, field_height, args.position_angle_deg, black_percentile, white_percentile) for p in selected]
    if hubble_ir:
        if min(args.f110w_blue_gain, args.f160w_yellow_gain, args.f160w_green_gain) < 0 or min(args.f110w_blue_gamma, args.f160w_red_gamma, args.f160w_green_gamma) <= 0:
            parser.error("Hubble IR display gains must be nonnegative and gamma values must be positive")
        image, common, channel_metadata = compose_hubble_infrared(
            rendered,
            short_count,
            args.f110w_blue_gain,
            args.f160w_yellow_gain,
            args.f160w_green_gain,
            args.f110w_blue_gamma,
            args.f160w_red_gamma,
            args.f160w_green_gamma,
        )
        channels_by_filter = {"F110W": selected[:short_count], "F160W": selected[short_count:]}
        for channel in channel_metadata:
            tile_products = channels_by_filter[channel["filter"]]
            channel["product_uris"] = [source_product.get("product_uri") for source_product in tile_products]
            channel["instrument"] = tile_products[0].get("instrument")
            channel["valid_coverage_fraction"] = channel["tile_coverage_fraction"]
        coverage = float(common.mean())
        first_info = rendered[0][2]
        info = {"science_header": first_info["science_header"], "science_offset": first_info["science_offset"], "science_bounds": first_info["science_bounds"], "weight_header": first_info["weight_header"], "weight_wcs_inherited": first_info["weight_wcs_inherited"], "error_header": first_info["error_header"], "dq_header": first_info["dq_header"], "valid_coverage_fraction": coverage, "display_stretch": {"method": "WHT-weighted calibrated SCI coadds; per-filter asinh stretches followed by explicit display power curves and gains"}, "channels": channel_metadata}
    elif composite and palette is not None:
        image, common, channel_stretches = compose_palette(rendered, palette, args.palette_gain, palette_filter_gains)
        coverage = float(common.mean())
        channel_metadata = [{"filter": label, "source_filter": p.get("filter"), "blocking_filter": "F444W" if label == "F470N" and "F444W" in str(p.get("filter", "")) else None, "instrument_filter_configuration": "F444W blocking filter + F470N pupil filter" if label == "F470N" and "F444W" in str(p.get("filter", "")) else None, "product_uri": p.get("product_uri"), "instrument": p.get("instrument"), "palette_rgb": list(color), "valid_coverage_fraction": details["valid_coverage_fraction"], "display_stretch": stretch} for p, label, color, (_, _, details), stretch in zip(selected, palette_labels, palette, rendered, channel_stretches)]
        first_info = rendered[0][2]
        info = {"science_header": first_info["science_header"], "science_offset": first_info["science_offset"], "science_bounds": first_info["science_bounds"], "weight_header": first_info["weight_header"], "weight_wcs_inherited": first_info["weight_wcs_inherited"], "error_header": first_info["error_header"], "dq_header": first_info["dq_header"], "valid_coverage_fraction": coverage, "common_filter_coverage_fraction": float(np.logical_and.reduce([valid for _, valid, _ in rendered]).mean()), "display_stretch": {"method": "additive per-filter asinh layers with filter-specific invalid-pixel masks, per-filter gains, and exponential highlight compression", "palette_gain": args.palette_gain, "palette_filter_gains": palette_filter_gains, "black_percentile": black_percentile, "white_percentile": white_percentile}, "channels": channel_metadata}
    elif composite:
        image, common, channel_stretches = compose_rgb(rendered)
        coverage = float(common.mean())
        channel_metadata = [{"channel": c, "product_uri": p.get("product_uri"), "filter": p.get("filter"), "instrument": p.get("instrument"), "valid_coverage_fraction": details["valid_coverage_fraction"], "display_stretch": stretch} for c, p, (_, _, details), stretch in zip(("blue", "green", "red"), selected, rendered, channel_stretches)]
        info = {"science_header": rendered[0][2]["science_header"], "science_offset": rendered[0][2]["science_offset"], "science_bounds": rendered[0][2]["science_bounds"], "weight_header": rendered[0][2]["weight_header"], "weight_wcs_inherited": rendered[0][2]["weight_wcs_inherited"], "error_header": rendered[0][2]["error_header"], "dq_header": rendered[0][2]["dq_header"], "valid_coverage_fraction": coverage, "display_stretch": {"method": "per-filter asinh stretch; channels mapped blue/green/red as selected"}, "channels": channel_metadata}
    else:
        pixels, valid, info = rendered[0]
        image = Image.fromarray(np.repeat((pixels * 255).astype(np.uint8)[:, :, None], 3, axis=2), "RGB")
        image_array = np.asarray(image).copy()
        image_array[~valid] = 0
        image = Image.fromarray(image_array)
    image_path = args.output_dir / image_name
    image.save(image_path, optimize=True)
    try:
        image_rel = str(image_path.resolve().relative_to(PWA_ROOT.resolve()))
    except ValueError as error:
        raise ValueError("--output-dir must be inside parent-pwa so the static app can serve the image") from error
    source_products = []
    wcs_keys = ("CRPIX1", "CRPIX2", "CRVAL1", "CRVAL2", "CD1_1", "CD1_2", "CD2_1", "CD2_2", "CDELT1", "CDELT2", "PC1_1", "PC1_2", "PC2_1", "PC2_2", "CTYPE1", "CTYPE2")
    for source_product, (_, _, source_info) in zip(selected, rendered):
        science_header = source_info["science_header"]
        weight_header = source_info["weight_header"]
        error_header = source_info["error_header"]
        dq_header = source_info["dq_header"]
        source_products.append({
            "product_uri": source_product.get("product_uri"),
            "product_url": observation_url(source_product),
            "product_filename": source_product.get("product_filename"),
            "instrument": source_product.get("instrument"),
            "filter": source_product.get("filter"),
            "source_archive_url": source_product.get("source_archive_url"),
            "source_download_url": source_product.get("source_download_url"),
            "source_md5": source_product.get("source_md5"),
            "data_rights": source_product.get("data_rights"),
            "blocking_filter": source_product.get("blocking_filter"),
            "instrument_filter_configuration": source_product.get("instrument_filter_configuration"),
            "science_hdu": science_header.get("EXTNAME", "PRIMARY"),
            "science_data_offset_bytes": source_info["science_offset"],
            "science_cutout_xyxy": list(source_info["science_bounds"]),
            "science_wcs": {key: science_header[key] for key in wcs_keys if key in science_header},
            "weight_hdu": weight_header.get("EXTNAME", "PRIMARY") if weight_header else None,
            "weight_data_offset_bytes": source_info["weight_offset"],
            "weight_cutout_xyxy": list(source_info["weight_bounds"]) if source_info["weight_bounds"] else None,
            "weight_wcs_inherited_from_science": source_info["weight_wcs_inherited"],
            "weight_map_used": weight_header is not None,
            "error_hdu": error_header.get("EXTNAME", "ERR") if error_header else None,
            "error_data_offset_bytes": source_info["error_offset"],
            "error_cutout_xyxy": list(source_info["error_bounds"]) if source_info["error_bounds"] else None,
            "error_wcs_inherited_from_science": source_info["error_wcs_inherited"],
            "error_map_used": error_header is not None,
            "dq_hdu": dq_header.get("EXTNAME", "DQ") if dq_header else None,
            "dq_data_offset_bytes": source_info["dq_offset"],
            "dq_cutout_xyxy": list(source_info["dq_bounds"]) if source_info["dq_bounds"] else None,
            "dq_wcs_inherited_from_science": source_info["dq_wcs_inherited"],
            "dq_do_not_use_mask_applied": dq_header is not None,
            "dq_mask_flags": {"DO_NOT_USE": 1} if dq_header is not None else {},
            "valid_coverage_fraction": source_info["valid_coverage_fraction"],
        })
    try:
        manifest_path = str(args.manifest.resolve().relative_to(ROOT.resolve()))
    except ValueError:
        # Candidate manifests may be supplied from a temporary or external
        # workspace. Keep their absolute source path in the reproduction record.
        manifest_path = str(args.manifest.resolve())
    meta = {
        "schema": "astrarium-imported-calibrated-observation-v1" if manifest.get("source_archive_url") else "astrarium-imported-mast-observation-v1",
        "id": product_id,
        "name": label,
        "mission": product.get("mission"),
        "instrument": product.get("instrument"),
        "filter": filter_name,
        "target_name": manifest.get("target"),
        "target_center_icrs_deg": [ra, dec],
        "field_arcsec": args.field_arcsec,
        "field_height_arcsec": field_height,
        "position_angle_deg": args.position_angle_deg,
        "output_dimensions": [args.size, height],
        "product_uri": product.get("product_uri"),
        "source_product_uris": [p.get("product_uri") for p in selected],
        "source_products": source_products,
        "reproduction": {
            "manifest_path": manifest_path,
            "manifest_sha256": hashlib.sha256(args.manifest.read_bytes()).hexdigest(),
            "renderer_path": str(Path(__file__).resolve().relative_to(ROOT.resolve())),
            "renderer_sha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
            "command_line": [sys.executable, str(Path(__file__).resolve()), *sys.argv[1:]],
            "center_icrs_deg": [ra, dec],
            "field_arcsec": args.field_arcsec,
            "field_height_arcsec": field_height,
            "position_angle_deg": args.position_angle_deg,
            "output_dimensions": [args.size, height],
        },
        "product_url": observation_url(product),
        "data_rights": product.get("data_rights") or manifest.get("data_rights"),
        "source_archive_url": manifest.get("source_archive_url"),
        "source_doi": manifest.get("source_doi"),
        "source_description": manifest.get("source_description"),
        "source_level": f"Calibrated public {product.get('mission')} FITS science data",
        "science_hdu": info["science_header"].get("EXTNAME", "PRIMARY"),
        "weight_map_used": info["weight_header"] is not None,
        "error_map_used": info["error_header"] is not None,
        "quality_map_hdu": "WHT" if info["weight_header"] is not None else "ERR" if info["error_header"] is not None else None,
        "dq_do_not_use_mask_applied": info["dq_header"] is not None,
        "dq_mask_flags": {"DO_NOT_USE": 1} if info["dq_header"] is not None else {},
        "weight_wcs_inherited_from_science": info["weight_wcs_inherited"],
        "source_cutout_xyxy": list(info["science_bounds"]),
        "science_data_offset": info["science_offset"],
        "valid_coverage_fraction": info["valid_coverage_fraction"],
        **({"common_filter_coverage_fraction": info["common_filter_coverage_fraction"]} if "common_filter_coverage_fraction" in info else {}),
        "unit": info["science_header"].get("BUNIT"),
        "wcs": {k: info["science_header"][k] for k in ("CRPIX1", "CRPIX2", "CRVAL1", "CRVAL2", "CD1_1", "CD1_2", "CD2_1", "CD2_2", "CDELT1", "CDELT2", "PC1_1", "PC1_2", "PC2_1", "PC2_2", "CTYPE1", "CTYPE2") if k in info["science_header"]},
        "display_stretch": info["display_stretch"],
        "render_mode": "hubble-ir-two-band" if hubble_ir else "rgb-composite" if composite else "single-filter-grayscale",
        "channels": info.get("channels"),
        "image": image_rel,
        "limits": (["F110W is mapped to blue and F160W to yellow, following the ESA/Hubble infrared image.", "Each calibrated filter is independently stretched; this is not photometric color.", "Only calibrated SCI pixels are rendered; WHT > 0 is applied when available."] if hubble_ir else ["Palette RGB channel assignment is a display mapping, not a telescope's native color image.", "Each calibrated filter is independently stretched; this is not photometric color.", "Filter-specific invalid pixels are omitted per filter; valid measurements from other selected filters remain visible.", "Only calibrated SCI pixels are rendered; WHT or ERR quality data are used when available.", "Locations invalid or below the display black point in every selected filter remain dark; no synthetic pixels are inserted."] if composite and palette is not None else ["RGB channel assignment is a display mapping, not a telescope's native color image.", "Each channel is stretched independently.", "Only calibrated SCI pixels are rendered; WHT > 0 is applied when available."] if composite else ["Single-filter grayscale render; not an RGB telescope composite.", "Only calibrated SCI pixels are rendered; WHT > 0 is applied when a WHT extension is available."]),
    }
    metadata_path = args.output_dir / f"{product_id}.json"
    metadata_path.write_text(json.dumps(meta, indent=2) + "\n")
    if args.output_dir.resolve() == IMPORT_DIR.resolve():
        update_import_index({
            "id": product_id,
            "label": label,
            "mission": product.get("mission"),
            "instrument": product.get("instrument"),
            "filter": filter_name,
            "image": image_rel,
            "metadata": str(metadata_path.resolve().relative_to((ROOT / "parent-pwa").resolve())),
            "center_icrs_deg": [ra, dec],
            "field_arcsec": args.field_arcsec,
            "field_height_arcsec": field_height,
            "position_angle_deg": args.position_angle_deg,
            "valid_coverage_fraction": info["valid_coverage_fraction"],
            "render_mode": meta["render_mode"],
            "channels": meta.get("channels"),
            "source_archive_url": manifest.get("source_archive_url"),
            "source_doi": manifest.get("source_doi"),
            "data_rights": product.get("data_rights") or manifest.get("data_rights"),
        })
    print(f"Rendered {label} over {args.field_arcsec:g}×{field_height:g} arcsec at {args.size}×{height}; valid coverage {info['valid_coverage_fraction']:.1%}")
    print(f"Image: {image_path.resolve().relative_to(ROOT)}")
    print(f"Metadata: {metadata_path.resolve().relative_to(ROOT)}")


if __name__ == "__main__":
    main()
