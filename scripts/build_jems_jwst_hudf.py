#!/usr/bin/env python3
"""Range-read calibrated JWST JEMS FITS mosaics and render the HUDF overlap.

Only the SCI rows intersecting a 120-arcsecond HUDF patch are downloaded from
MAST.  This keeps the checked-in image products small while preserving their
calibrated MJy/sr pixels and native JWST WCS provenance.
"""
import json
import math
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "parent-pwa" / "observations" / "hudf12"
BASE = "https://archive.stsci.edu/hlsps/jems/"
CENTER_RA, CENTER_DEC = 53.1624583333333, -27.7914
FIELD_ARCSEC, OUTPUT_SIZE = 120.0, 1800
FILTERS = ("F182M", "F210M", "F430M", "F460M", "F480M")


def parse_value(card):
    raw = card[10:80].strip()
    if raw.startswith("'"):
        return raw[1:].split("'", 1)[0].strip()
    raw = raw.split("/", 1)[0].strip()
    try:
        value = float(raw.replace("D", "E"))
        return int(value) if value.is_integer() else value
    except ValueError:
        return raw


def read_header(url, offset):
    request = urllib.request.Request(url, headers={"Range": f"bytes={offset}-{offset + 131071}"})
    with urllib.request.urlopen(request, timeout=60) as response:
        data = response.read()
        if response.status != 206:
            raise RuntimeError(f"MAST did not honor range request for {url}")
    result = {}
    for block_offset in range(0, len(data), 2880):
        block = data[block_offset:block_offset + 2880]
        if len(block) < 2880:
            break
        for i in range(0, 2880, 80):
            card = block[i:i + 80].decode("ascii", "replace")
            key = card[:8].strip()
            if key == "END":
                return result, offset + block_offset + 2880
            if card[8:10] == "= ":
                result[key] = parse_value(card)
    raise RuntimeError(f"Could not find FITS END card at offset {offset}")


def science_hdu(url, extname="SCI"):
    primary, offset = read_header(url, 0)
    if primary.get("NAXIS", 0):
        offset += int(abs(primary["BITPIX"]) / 8 * math.prod(primary[f"NAXIS{i}"] for i in range(1, primary["NAXIS"] + 1)))
        offset = (offset + 2879) // 2880 * 2880
    while True:
        h, data_offset = read_header(url, offset)
        if h.get("EXTNAME", "").strip().upper() == extname:
            if h.get("NAXIS") != 2 or h.get("BITPIX") != -32:
                raise RuntimeError(f"Unexpected {extname} array layout in {url}: {h}")
            return h, data_offset
        data_size = (abs(int(h.get("BITPIX", 8))) // 8) * math.prod(int(h.get(f"NAXIS{i}", 0)) for i in range(1, int(h.get("NAXIS", 0)) + 1))
        data_size = (data_size + int(h.get("PCOUNT", 0))) * int(h.get("GCOUNT", 1))
        offset = (data_offset + data_size + 2879) // 2880 * 2880


def cutout_rows(url, h, data_offset, x0, x1, y0, y1):
    """Fetch discontiguous FITS row spans efficiently with HTTP multipart ranges."""
    import re
    import requests
    nx = int(h["NAXIS1"])
    row_bytes = nx * 4
    count = x1 - x0
    cut = np.empty((y1 - y0, count), dtype=np.float32)
    session = requests.Session()
    rows_per_request = 48
    for first_y in range(y0, y1, rows_per_request):
        last_y = min(y1, first_y + rows_per_request)
        ranges = []
        for y in range(first_y, last_y):
            start = data_offset + y * row_bytes + x0 * 4
            end = start + count * 4 - 1
            ranges.append(f"{start}-{end}")
        response = session.get(url, headers={"Range": "bytes=" + ",".join(ranges)}, timeout=(10, 30))
        response.raise_for_status()
        if response.status_code != 206:
            raise RuntimeError(f"MAST did not honor SCI range for {url}")
        boundary = response.headers.get("Content-Type", "").split("boundary=", 1)[-1].strip('"')
        if not boundary:
            raise RuntimeError("MAST did not return a multipart range response")
        parts = response.content.split(("--" + boundary).encode())[1:-1]
        if len(parts) != last_y - first_y:
            raise RuntimeError(f"Expected {last_y-first_y} FITS row ranges, received {len(parts)}")
        for index, part in enumerate(parts):
            header, sep, payload = part.partition(b"\r\n\r\n")
            if not sep:
                raise RuntimeError("Malformed multipart byte-range response")
            payload = payload.removesuffix(b"\r\n")
            match = re.search(rb"Content-range:\s*bytes\s+(\d+)-(\d+)", header, re.I)
            if not match or len(payload) != count * 4:
                raise RuntimeError("Unexpected FITS row byte range returned by MAST")
            cut[first_y - y0 + index] = np.frombuffer(payload, dtype=">f4")
    return cut


def wcs_matrix(h):
    if all(k in h for k in ("CD1_1", "CD1_2", "CD2_1", "CD2_2")):
        return np.array([[h["CD1_1"], h["CD1_2"]], [h["CD2_1"], h["CD2_2"]]], dtype=float)
    pc = np.array([[h.get("PC1_1", 1.0), h.get("PC1_2", 0.0)],
                   [h.get("PC2_1", 0.0), h.get("PC2_2", 1.0)]], dtype=float)
    return np.diag([h["CDELT1"], h["CDELT2"]]) @ pc


def source_pixels(h, ra, dec):
    # Convert celestial coordinates to the JEMS TAN projection plane, then pixels.
    ra0, dec0 = math.radians(h["CRVAL1"]), math.radians(h["CRVAL2"])
    dra = (ra - ra0 + math.pi) % (2 * math.pi) - math.pi
    cosc = np.sin(dec0) * np.sin(dec) + math.cos(dec0) * np.cos(dec) * np.cos(dra)
    safe = np.maximum(cosc, 1e-10)
    xi = np.cos(dec) * np.sin(dra) / safe * 180 / math.pi
    eta = (math.cos(dec0) * np.sin(dec) - math.sin(dec0) * np.cos(dec) * np.cos(dra)) / safe * 180 / math.pi
    delta = np.linalg.inv(wcs_matrix(h)) @ np.stack([xi.ravel(), eta.ravel()])
    return h["CRPIX1"] - 1 + delta[0].reshape(ra.shape), h["CRPIX2"] - 1 + delta[1].reshape(dec.shape)


def output_sky_grid():
    n = OUTPUT_SIZE
    # TAN plane centered on the published HUDF center. Output is north up, east left.
    scale = FIELD_ARCSEC / n / 3600 * math.pi / 180
    xx, yy = np.meshgrid(np.arange(n), np.arange(n))
    xi, eta = (xx - (n - 1) / 2) * scale, -(yy - (n - 1) / 2) * scale
    rho = np.hypot(xi, eta); c = np.arctan(rho); safe = np.where(rho == 0, 1, rho)
    ra0, dec0 = math.radians(CENTER_RA), math.radians(CENTER_DEC)
    dec = np.arcsin(np.cos(c) * math.sin(dec0) + eta * np.sin(c) * math.cos(dec0) / safe)
    ra = ra0 + np.arctan2(xi * np.sin(c), safe * math.cos(dec0) * np.cos(c) - eta * math.sin(dec0) * np.sin(c))
    return ra, dec


def project_crop(crop, h, bounds, ra, dec):
    xlo, ylo, xhi, yhi = bounds
    ra0, dec0 = math.radians(h["CRVAL1"]), math.radians(h["CRVAL2"])
    dra = (ra - ra0 + math.pi) % (2 * math.pi) - math.pi
    cosc = np.sin(dec0) * np.sin(dec) + math.cos(dec0) * np.cos(dec) * np.cos(dra)
    safe = np.maximum(cosc, 1e-10)
    xi = np.cos(dec) * np.sin(dra) / safe * 180 / math.pi
    eta = (math.cos(dec0) * np.sin(dec) - math.sin(dec0) * np.cos(dec) * np.cos(dra)) / safe * 180 / math.pi
    delta = np.linalg.inv(wcs_matrix(h)) @ np.stack([xi.ravel(), eta.ravel()])
    sx = (h["CRPIX1"] - 1 + delta[0]).reshape(OUTPUT_SIZE, OUTPUT_SIZE) - xlo
    sy = (h["CRPIX2"] - 1 + delta[1]).reshape(OUTPUT_SIZE, OUTPUT_SIZE) - ylo
    ix, iy = np.floor(sx).astype(np.int32), np.floor(sy).astype(np.int32)
    dx, dy = sx - ix, sy - iy
    valid = (cosc > 0) & (ix >= 0) & (iy >= 0) & (ix + 1 < crop.shape[1]) & (iy + 1 < crop.shape[0])
    x, y = np.clip(ix, 0, crop.shape[1] - 2), np.clip(iy, 0, crop.shape[0] - 2)
    a, b = crop[y, x], crop[y, x + 1]
    c0, d = crop[y + 1, x], crop[y + 1, x + 1]
    values = (a * (1 - dx) + b * dx) * (1 - dy) + (c0 * (1 - dx) + d * dx) * dy
    valid &= np.isfinite(values) & np.isfinite(a) & np.isfinite(b) & np.isfinite(c0) & np.isfinite(d)
    values[~valid] = np.nan
    return values, valid


def stretch(values):
    finite = values[np.isfinite(values)]
    positive = finite[finite > 0]
    # Preserve faint positive signal consistently with the Hubble XDF render;
    # negative background-subtracted sky residuals remain below black.
    black, white = np.percentile(positive, [2, 99.8])
    x = np.clip((np.nan_to_num(values, nan=black) - black) / max(float(white - black), 1e-30), 0, 1)
    return np.arcsinh(8 * x) / np.arcsinh(8), {"black": float(black), "white": float(white),
                                               "black_percentile_positive_sci": 2,
                                               "white_percentile_positive_sci": 99.8,
                                               "asinh_scale": 8}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    ra, dec = output_sky_grid()
    layers, valids, products = {}, {}, {}
    for filt in FILTERS:
        tag = filt.lower()
        filename = f"hlsp_jems_jwst_nircam_goods-s_{tag}_v1.0_drz.fits"
        url = BASE + filename
        h, data_offset = science_hdu(url, "SCI")
        wh, weight_offset = science_hdu(url, "WHT")
        # Bound the archive read to the patch's sky coordinates plus interpolation margin.
        sx, sy = source_pixels(h, ra, dec)
        sx, sy = sx.ravel(), sy.ravel()
        nx, ny = int(h["NAXIS1"]), int(h["NAXIS2"])
        # The WCS uses a negative RA pixel scale, so this narrow footprint can wrap
        # across the mosaic edge. Keep only the portion intersecting the image.
        inside = (sx >= -2) & (sx <= nx + 1) & (sy >= -2) & (sy <= ny + 1)
        if not np.any(inside):
            raise RuntimeError(f"HUDF footprint does not overlap {filename}")
        x0 = max(0, int(np.floor(sx[inside].min())) - 2); x1 = min(nx, int(np.ceil(sx[inside].max())) + 3)
        y0 = max(0, int(np.floor(sy[inside].min())) - 2); y1 = min(ny, int(np.ceil(sy[inside].max())) + 3)
        if x1 - x0 < 2 or y1 - y0 < 2:
            raise RuntimeError(f"HUDF footprint is too small in {filename}: {(x0, y0, x1, y1)}")
        crop = cutout_rows(url, h, data_offset, x0, x1, y0, y1)
        weight_crop = cutout_rows(url, wh, weight_offset, x0, x1, y0, y1)
        values, valid = project_crop(crop, h, (x0, y0, x1, y1), ra, dec)
        weights, weight_valid = project_crop(weight_crop, h, (x0, y0, x1, y1), ra, dec)
        valid &= weight_valid & np.isfinite(weights) & (weights > 0)
        values[~valid] = np.nan
        layer, display_stretch = stretch(values)
        layers[filt] = layer
        valids[filt] = valid
        Image.fromarray(np.clip(layer * 255, 0, 255).astype(np.uint8), "L").save(OUT / f"hudf-jwst-{tag}-aligned.png", optimize=True)
        products[filt] = {"filename": filename, "url": url, "archive": "MAST JEMS HLSP",
                          "instrument": "JWST NIRCam", "source_level": "Calibrated, drizzled SCI extension",
                          "unit": h.get("BUNIT", "MJy/sr"), "source_bytes": "range-read cutout; full FITS not downloaded",
                          "fits_sci_data_offset": data_offset, "source_dimensions": [nx, ny],
                          "source_cutout_xyxy": [x0, y0, x1, y1], "source_cutout_bytes": int(crop.nbytes),
                          "weight_extension": "WHT", "weight_coverage_mask": "reprojected WHT > 0",
                          "wcs": {k: h[k] for k in ("CRPIX1", "CRPIX2", "CRVAL1", "CRVAL2", "CD1_1", "CD1_2", "CD2_1", "CD2_2", "CDELT1", "CDELT2", "PC1_1", "PC1_2", "PC2_1", "PC2_2", "CTYPE1", "CTYPE2") if k in h},
                          "valid_coverage_fraction": float(valid.mean()),
                          "display_stretch": display_stretch}
        print(f"Loaded JWST JEMS {filt}: {crop.shape[1]}x{crop.shape[0]} range-read cutout; {valid.mean():.1%} coverage", flush=True)
    groups = {"red": ("F430M", "F460M", "F480M"),
              "green": ("F210M",), "blue": ("F182M",)}
    channel_layers, channel_coverage = {}, {}
    for channel, filters in groups.items():
        values = np.stack([layers[f] for f in filters])
        masks = np.stack([valids[f] for f in filters])
        counts = masks.sum(axis=0)
        channel_coverage[channel] = counts > 0
        channel_layers[channel] = np.divide((values * masks).sum(axis=0), counts,
                                           out=np.zeros_like(values[0]), where=counts > 0)
    common = np.logical_and.reduce(list(channel_coverage.values()))
    rgb = np.stack([channel_layers["red"], channel_layers["green"], channel_layers["blue"]], axis=2)
    rgb = np.arcsinh(1.8 * rgb) / np.arcsinh(1.8)
    rgb = np.power(np.clip(rgb, 0, 1), 0.72)
    rgb[~common] = 0
    Image.fromarray((rgb * 255).astype(np.uint8), "RGB").save(OUT / "hudf-jwst-jems-composite.png", optimize=True)
    manifest = {"id": "hudf-jwst-jems", "name": "JWST JEMS HUDF / GOODS-S", "target_center_icrs_deg": [CENTER_RA, CENTER_DEC],
                "field_arcsec": FIELD_ARCSEC, "output_dimensions": [OUTPUT_SIZE, OUTPUT_SIZE],
                "mission": "James Webb Space Telescope", "data_source": "MAST JEMS HLSP",
                "source_level": "Calibrated, drizzled JWST NIRCam FITS SCI arrays; cutouts retrieved via HTTP byte ranges",
                "filters": products,
                "composite_mapping": "F182M blue, F210M green, F430M/F460M/F480M red; illustrative near/mid-IR mapping, not a published NASA color composite",
                "common_weight_coverage_fraction": float(common.mean()),
                "channel_weight_coverage_fractions": {key: float(mask.mean()) for key, mask in channel_coverage.items()},
                "composite_coverage_method": "Within each wavelength group, average only calibrated filters with positive reprojected WHT at each pixel; black where an entire mapped group lacks coverage.",
                "limits": ["JEMS science values use the FITS header BUNIT shown per filter. The five NIRCam bands have different PSFs; WHT > 0 masks are applied to every layer and the common composite. Compare broad morphology and positions, not photometry.", "The checked-in PNGs are a documented nonlinear display stretch of real science pixels, not synthetic nebula or star mattes."],
                "references": ["https://archive.stsci.edu/hlsp/jems", "https://archive.stsci.edu/hlsps/jems/"]}
    (OUT / "jwst-jems-metadata.json").write_text(json.dumps(manifest, indent=2) + "\n")
    print(f"JWST JEMS render complete; common positive-WHT coverage {common.mean():.1%}")


if __name__ == "__main__":
    main()
