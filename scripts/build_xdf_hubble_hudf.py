#!/usr/bin/env python3
"""Range-read and render nine calibrated Hubble XDF filters over the HUDF."""

from __future__ import annotations

import json
import math
from pathlib import Path
import re

import numpy as np
import requests
from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "parent-pwa/observations/hudf12"
BASE = "https://mast.stsci.edu/api/v0.1/Download/file?uri=mast:HLSP/xdf/"
CENTER_RA, CENTER_DEC = 53.1624583333333, -27.7914
FIELD_ARCSEC, OUTPUT_SIZE = 120.0, 1800
FILTERS = {
    "F435W": ("acswfc", "60mas"),
    "F606W": ("acswfc", "60mas"),
    "F775W": ("acswfc", "60mas"),
    "F814W": ("acswfc", "60mas"),
    "F850LP": ("acswfc", "60mas"),
    "F105W": ("wfc3ir", "60mas"),
    "F125W": ("wfc3ir", "60mas"),
    "F140W": ("wfc3ir", "60mas"),
    "F160W": ("wfc3ir", "60mas"),
}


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


def read_header(url: str) -> tuple[dict, int, int]:
    response = requests.get(url, headers={"Range": "bytes=0-131071"}, timeout=(10, 60))
    response.raise_for_status()
    if response.status_code != 206:
        raise RuntimeError(f"MAST did not honor FITS-header range request: {url}")
    total_match = re.search(r"/(\d+)\s*$", response.headers.get("Content-Range", ""))
    total_size = int(total_match.group(1)) if total_match else None
    data = response.content
    header = {}
    for block_offset in range(0, len(data), 2880):
        block = data[block_offset:block_offset + 2880]
        if len(block) < 2880:
            break
        for i in range(0, 2880, 80):
            card = block[i:i + 80].decode("ascii", "replace")
            key = card[:8].strip()
            if key == "END":
                return header, block_offset + 2880, total_size
            if card[8:10] == "= ":
                header[key] = parse_value(card)
    raise RuntimeError(f"Could not find FITS END card: {url}")


def fits_product(filter_name: str, product_type: str) -> tuple[str, str]:
    instrument, scale = FILTERS[filter_name]
    filename = f"hlsp_xdf_hst_{instrument}-{scale}_hudf_{filter_name.lower()}_v1_{product_type}.fits"
    return filename, BASE + filename


def read_row_cutout(url: str, h: dict, offset: int, bounds: tuple[int, int, int, int]) -> np.ndarray:
    x0, y0, x1, y1 = bounds
    nx = int(h["NAXIS1"])
    width = x1 - x0
    row_bytes = nx * 4
    cut = np.empty((y1 - y0, width), np.float32)
    session = requests.Session()
    rows_per_request = 32
    for first in range(y0, y1, rows_per_request):
        last = min(y1, first + rows_per_request)
        ranges = []
        for y in range(first, last):
            start = offset + y * row_bytes + x0 * 4
            ranges.append(f"{start}-{start + width * 4 - 1}")
        response = session.get(url, headers={"Range": "bytes=" + ",".join(ranges)}, timeout=(10, 60))
        response.raise_for_status()
        if response.status_code != 206:
            raise RuntimeError(f"MAST did not honor XDF image byte ranges: {url}")
        boundary = response.headers.get("Content-Type", "").split("boundary=", 1)[-1].strip('"')
        if not boundary:
            raise RuntimeError("MAST did not return multipart row ranges")
        parts = response.content.split(("--" + boundary).encode())[1:-1]
        if len(parts) != last - first:
            raise RuntimeError(f"Expected {last-first} rows, received {len(parts)}")
        for row, part in enumerate(parts):
            header, separator, payload = part.partition(b"\r\n\r\n")
            payload = payload.removesuffix(b"\r\n")
            match = re.search(rb"Content-range:\s*bytes\s+(\d+)-(\d+)", header, re.I)
            if not separator or not match or len(payload) != width * 4:
                raise RuntimeError("Malformed MAST multipart row response")
            cut[first - y0 + row] = np.frombuffer(payload, dtype=">f4")
    return cut


def wcs_matrix(h: dict) -> np.ndarray:
    if all(k in h for k in ("CD1_1", "CD1_2", "CD2_1", "CD2_2")):
        return np.array([[h["CD1_1"], h["CD1_2"]], [h["CD2_1"], h["CD2_2"]]], float)
    return np.diag([h["CDELT1"], h["CDELT2"]]) @ np.array(
        [[h.get("PC1_1", 1), h.get("PC1_2", 0)], [h.get("PC2_1", 0), h.get("PC2_2", 1)]], float
    )


def output_sky_grid() -> tuple[np.ndarray, np.ndarray]:
    n = OUTPUT_SIZE
    scale = FIELD_ARCSEC / n / 3600 * math.pi / 180
    xx, yy = np.meshgrid(np.arange(n, dtype=np.float64), np.arange(n, dtype=np.float64))
    xi, eta = (xx - (n - 1) / 2) * scale, -(yy - (n - 1) / 2) * scale
    rho = np.hypot(xi, eta)
    c, safe = np.arctan(rho), np.where(rho == 0, 1.0, rho)
    ra0, dec0 = math.radians(CENTER_RA), math.radians(CENTER_DEC)
    dec = np.arcsin(np.cos(c) * math.sin(dec0) + eta * np.sin(c) * math.cos(dec0) / safe)
    ra = ra0 + np.arctan2(xi * np.sin(c), safe * math.cos(dec0) * np.cos(c) - eta * math.sin(dec0) * np.sin(c))
    return ra, dec


def source_pixels(h: dict, ra: np.ndarray, dec: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    ra0, dec0 = math.radians(h["CRVAL1"]), math.radians(h["CRVAL2"])
    dra = (ra - ra0 + math.pi) % (2 * math.pi) - math.pi
    cosc = np.sin(dec0) * np.sin(dec) + math.cos(dec0) * np.cos(dec) * np.cos(dra)
    safe = np.maximum(cosc, 1e-10)
    xi = np.cos(dec) * np.sin(dra) / safe * 180 / math.pi
    eta = (math.cos(dec0) * np.sin(dec) - math.sin(dec0) * np.cos(dec) * np.cos(dra)) / safe * 180 / math.pi
    delta = np.linalg.inv(wcs_matrix(h)) @ np.stack([xi.ravel(), eta.ravel()])
    sx = (h["CRPIX1"] - 1 + delta[0]).reshape(ra.shape)
    sy = (h["CRPIX2"] - 1 + delta[1]).reshape(dec.shape)
    return sx, sy


def reproject(crop: np.ndarray, bounds: tuple[int, int, int, int], h: dict, ra: np.ndarray, dec: np.ndarray):
    sx, sy = source_pixels(h, ra, dec)
    x0, y0, x1, y1 = bounds
    sx, sy = sx - x0, sy - y0
    ix, iy = np.floor(sx).astype(np.int32), np.floor(sy).astype(np.int32)
    dx, dy = sx - ix, sy - iy
    valid = (ix >= 0) & (iy >= 0) & (ix + 1 < crop.shape[1]) & (iy + 1 < crop.shape[0])
    x, y = np.clip(ix, 0, crop.shape[1] - 2), np.clip(iy, 0, crop.shape[0] - 2)
    a, b = crop[y, x], crop[y, x + 1]
    c, d = crop[y + 1, x], crop[y + 1, x + 1]
    values = (a * (1 - dx) + b * dx) * (1 - dy) + (c * (1 - dx) + d * dx) * dy
    valid &= np.isfinite(values) & np.isfinite(a) & np.isfinite(b) & np.isfinite(c) & np.isfinite(d)
    values[~valid] = np.nan
    return values, valid


def stretch(values: np.ndarray) -> tuple[np.ndarray, dict]:
    finite = values[np.isfinite(values)]
    positive = finite[finite > 0]
    # HST drizzle mosaics are background-subtracted and contain many valid
    # low positive fluxes in the HUDF. A 20th-percentile black point clips
    # nearly all of that population. Keep the low positive tail while
    # excluding negative sky residuals.
    black, white = np.percentile(positive, [2, 99.8])
    x = np.clip((np.nan_to_num(values, nan=black) - black) / max(float(white - black), 1e-30), 0, 1)
    result = np.arcsinh(8 * x) / np.arcsinh(8)
    return result, {"black": float(black), "white": float(white), "black_percentile_positive_sci": 2,
                    "white_percentile_positive_sci": 99.8, "asinh_scale": 8}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    ra, dec = output_sky_grid()
    layers, valids, products = {}, {}, {}
    for filt in FILTERS:
        sci_name, sci_url = fits_product(filt, "sci")
        wht_name, wht_url = fits_product(filt, "wht")
        h, sci_offset, sci_total = read_header(sci_url)
        wh, wht_offset, wht_total = read_header(wht_url)
        if h.get("BITPIX") != -32 or h.get("NAXIS") != 2 or wh.get("BITPIX") != -32 or wh.get("NAXIS") != 2:
            raise RuntimeError(f"Unexpected FITS layout for {filt}")
        sx, sy = source_pixels(h, ra, dec)
        nx, ny = int(h["NAXIS1"]), int(h["NAXIS2"])
        inside = (sx >= -2) & (sx <= nx + 1) & (sy >= -2) & (sy <= ny + 1)
        if not inside.any():
            raise RuntimeError(f"HUDF sky footprint does not overlap XDF {filt}")
        x0 = max(0, int(np.floor(sx[inside].min())) - 2)
        x1 = min(nx, int(np.ceil(sx[inside].max())) + 3)
        y0 = max(0, int(np.floor(sy[inside].min())) - 2)
        y1 = min(ny, int(np.ceil(sy[inside].max())) + 3)
        bounds = (x0, y0, x1, y1)
        sci = read_row_cutout(sci_url, h, sci_offset, bounds)
        wht = read_row_cutout(wht_url, wh, wht_offset, bounds)
        values, valid = reproject(sci, bounds, h, ra, dec)
        weights, valid_weights = reproject(wht, bounds, wh, ra, dec)
        valid &= valid_weights & np.isfinite(weights) & (weights > 0)
        values[~valid] = np.nan
        layers[filt], display_stretch = stretch(values)
        valids[filt] = valid
        Image.fromarray(np.clip(layers[filt] * 255, 0, 255).astype(np.uint8), "L").save(
            OUT / f"hudf-xdf-{filt.lower()}-aligned.png", optimize=True
        )
        products[filt] = {
            "science_filename": sci_name,
            "science_url": sci_url,
            "weight_filename": wht_name,
            "weight_url": wht_url,
            "archive": "MAST XDF HLSP",
            "instrument": "ACS/WFC" if "acs" in sci_name else "WFC3/IR",
            "unit": h.get("BUNIT", "ELECTRONS/S"),
            "source_bytes": {"science": sci_total, "weight": wht_total},
            "retrieval": "target cutout fetched as HTTP byte ranges; full FITS files not downloaded",
            "source_cutout_xyxy": list(bounds),
            "science_cutout_bytes": int(sci.nbytes),
            "weight_cutout_bytes": int(wht.nbytes),
            "coverage_mask": "reprojected inverse-variance WHT > 0",
            "valid_coverage_fraction": float(valid.mean()),
            "display_stretch": display_stretch,
            "wcs": {k: h[k] for k in ("CRPIX1", "CRPIX2", "CRVAL1", "CRVAL2", "CD1_1", "CD1_2", "CD2_1", "CD2_2", "CTYPE1", "CTYPE2") if k in h},
        }
        print(f"XDF {filt}: {valid.mean():.1%} valid footprint; {sci.nbytes + wht.nbytes:,} cutout bytes", flush=True)

    # Use NASA's published HUDF 2014 filter-to-color groups for the nine XDF bands
    # available here; the four ultraviolet bands in the 2014 image are absent.
    groups = {
        "red": ("F125W", "F140W", "F160W"),
        "green": ("F775W", "F814W", "F850LP", "F105W"),
        "blue": ("F435W", "F606W"),
    }
    channel_layers = {}
    channel_coverage = {}
    for channel, filters in groups.items():
        values = np.stack([layers[f] for f in filters])
        masks = np.stack([valids[f] for f in filters])
        counts = masks.sum(axis=0)
        channel_coverage[channel] = counts > 0
        channel_layers[channel] = np.divide(
            (values * masks).sum(axis=0), counts,
            out=np.zeros_like(values[0]), where=counts > 0,
        )
    # Bands can have tiny, different WHT holes. Use the other calibrated
    # filters in that wavelength group at those pixels instead of painting
    # black holes into the composite. Keep all per-filter layers masked to
    # their own source coverage.
    common = np.logical_and.reduce(list(channel_coverage.values()))
    rgb = np.stack([channel_layers["red"], channel_layers["green"], channel_layers["blue"]], axis=2)
    rgb = np.arcsinh(1.6 * rgb) / np.arcsinh(1.6)
    rgb = np.power(np.clip(rgb, 0, 1), 0.68)
    rgb[~common] = 0
    Image.fromarray(np.clip(rgb * 255, 0, 255).astype(np.uint8), "RGB").save(OUT / "hudf-xdf-composite.png", optimize=True)
    metadata = {
        "id": "hudf-xdf",
        "name": "Hubble eXtreme Deep Field / HUDF",
        "target_center_icrs_deg": [CENTER_RA, CENTER_DEC],
        "field_arcsec": FIELD_ARCSEC,
        "output_dimensions": [OUTPUT_SIZE, OUTPUT_SIZE],
        "pixel_scale_arcsec": FIELD_ARCSEC / OUTPUT_SIZE,
        "mission": "Hubble Space Telescope",
        "data_source": "MAST XDF HLSP, ACS/WFC and WFC3/IR",
        "source_level": "Calibrated, registered science mosaics and inverse-variance weight maps",
        "filters": products,
        "composite_mapping": "NASA HUDF 2014 filter-to-color groups restricted to the nine available XDF bands: F435W/F606W blue; F775W/F814W/F850LP/F105W green; F125W/F140W/F160W red. HUDF 2014 also includes four unavailable UV filters in blue.",
        "common_weight_coverage_fraction": float(common.mean()),
        "channel_weight_coverage_fractions": {key: float(mask.mean()) for key, mask in channel_coverage.items()},
        "composite_coverage_method": "Within each wavelength group, average only calibrated filters with positive reprojected WHT at each pixel; composite is black only where an entire color group has no valid coverage.",
        "official_reference": "https://archive.stsci.edu/prepds/xdf/",
        "limits": [
            "The XDF adds nine registered optical and near-infrared filters to the HUDF validation target. Compare source positions and morphology to the NASA/ESA HUDF reference; exact color and depth differ.",
            "The XDF and HUDF12 products are independent reductions with different pixel scales and coverage masks. All display pixels come from calibrated FITS science arrays; no synthetic stars or nebula mattes are used.",
        ],
    }
    (OUT / "xdf-metadata.json").write_text(json.dumps(metadata, indent=2) + "\n")
    print(f"XDF composite complete; common positive-WHT coverage {common.mean():.1%}")


if __name__ == "__main__":
    main()
