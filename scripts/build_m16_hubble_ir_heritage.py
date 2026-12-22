#!/usr/bin/env python3
"""Render the Hubble Heritage M16 infrared SCI mosaics into Astrarium's sky view."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
import sys
import urllib.parse

import numpy as np
import requests
from PIL import Image

from build_m16_hst_composite import read_header
from render_mast_observation import (
    IMPORT_DIR,
    PWA_ROOT,
    image_bounds,
    output_sky_grid,
    reproject,
    update_import_index,
)


ROOT = Path(__file__).resolve().parents[1]
MANIFEST_PATH = Path(__file__).with_name("m16-hubble-ir-heritage-manifest.json")
DATA_DIR = ROOT / "data/m16-hst"
OUTPUT_ID = "icrs-274-717042-13-834792-hubble-heritage-wfc3ir-f110w-f160w"
OUTPUT_IMAGE = f"{OUTPUT_ID}.png"
OUTPUT_METADATA = f"{OUTPUT_ID}.json"
CENTER_RA, CENTER_DEC = 274.7170416667, -13.8347916667
FIELD_WIDTH, FIELD_HEIGHT = 260.0, 243.0415
WIDTH, HEIGHT, POSITION_ANGLE = 1800, 1684, 35.1


def fetch_product(product: dict) -> Path:
    """Fetch the public HLSP FITS file through MAST when it is not cached locally."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    path = DATA_DIR / product["filename"]
    if path.is_file() and path.stat().st_size > 100_000:
        with path.open("rb") as stream:
            if stream.read(8) == b"SIMPLE  ":
                return path
    url = "https://mast.stsci.edu/api/v0.1/Download/file?" + urllib.parse.urlencode({"uri": product["product_uri"]})
    temp_path = path.with_suffix(path.suffix + ".download")
    with requests.get(url, stream=True, timeout=(20, 300)) as response:
        response.raise_for_status()
        with temp_path.open("wb") as output:
            for chunk in response.iter_content(1 << 20):
                if chunk:
                    output.write(chunk)
    with temp_path.open("rb") as stream:
        if stream.read(8) != b"SIMPLE  " or temp_path.stat().st_size < 100_000:
            temp_path.unlink(missing_ok=True)
            raise RuntimeError(f"MAST did not return a FITS image for {product['product_uri']}")
    temp_path.replace(path)
    return path


def render_filter(product: dict, ra_grid: np.ndarray, dec_grid: np.ndarray, asinh_scale: float):
    path = fetch_product(product)
    header, data_offset = read_header(path)
    if int(header.get("NAXIS", 0)) != 2 or int(header.get("BITPIX", 0)) != -32:
        raise ValueError(f"{path.name} is not a 2-D float32 SCI image")
    shape = (int(header["NAXIS2"]), int(header["NAXIS1"]))
    data = np.memmap(path, dtype=">f4", mode="r", offset=data_offset, shape=shape)
    bounds = image_bounds(header, ra_grid, dec_grid)
    x0, y0, x1, y1 = bounds
    crop = np.asarray(data[y0:y1, x0:x1], dtype=np.float32)
    science, valid = reproject(crop, header, bounds, ra_grid, dec_grid)
    valid &= np.isfinite(science)
    values = science[valid & (science > 0)]
    if not values.size:
        raise ValueError(f"{path.name} has no positive SCI values in the requested field")
    black, white = np.percentile(values, [2, 99.4])
    if white <= black:
        raise ValueError(f"Invalid display interval in {path.name}: {black}..{white}")
    scaled = np.clip((np.nan_to_num(science, nan=black) - black) / (white - black), 0, 1)
    # This nonlinear view stretch raises faint measured signal; it never adds
    # sources or replaces pixels with a screen-space matte.
    stretched = np.arcsinh(asinh_scale * scaled) / np.arcsinh(asinh_scale)
    stretched[~valid] = 0
    wcs_keys = ("CRPIX1", "CRPIX2", "CRVAL1", "CRVAL2", "CD1_1", "CD1_2", "CD2_1", "CD2_2", "CTYPE1", "CTYPE2")
    return stretched.astype(np.float32), valid, {
        "product_uri": product["product_uri"],
        "product_url": "https://mast.stsci.edu/api/v0.1/Download/file?" + urllib.parse.urlencode({"uri": product["product_uri"]}),
        "product_filename": path.name,
        "product_sha256": hashlib.sha256(path.read_bytes()).hexdigest(),
        "filter": product["filter"],
        "instrument": "WFC3/IR",
        "science_hdu": header.get("EXTNAME", "PRIMARY"),
        "science_data_offset_bytes": data_offset,
        "science_cutout_xyxy": list(bounds),
        "science_wcs": {key: header[key] for key in wcs_keys if key in header},
        "unit": header.get("BUNIT"),
        "input_dimensions": [shape[1], shape[0]],
        "valid_coverage_fraction": float(valid.mean()),
        "display_color": product["display_color"],
        "product_uris": [product["product_uri"]],
        "display_gain": product["display_gain"],
        "display_gamma": product["display_gamma"],
        "display_stretch": {
            "black": float(black), "white": float(white),
            "black_percentile_positive_sci": 2, "white_percentile_positive_sci": 99.4,
            "asinh_scale": asinh_scale,
            "method": f"positive calibrated SCI; linear percentile scaling followed by asinh({asinh_scale}x)",
        },
    }


def main() -> None:
    manifest_bytes = MANIFEST_PATH.read_bytes()
    manifest = json.loads(manifest_bytes)
    ra, dec = output_sky_grid(CENTER_RA, CENTER_DEC, FIELD_WIDTH, WIDTH, HEIGHT, FIELD_HEIGHT, POSITION_ANGLE)
    planes, coverages, channels = [], [], []
    for product in manifest["filters"]:
        plane, coverage, channel = render_filter(product, ra, dec, float(manifest["asinh_scale"]))
        planes.append(plane)
        coverages.append(coverage)
        channels.append(channel)
    common = coverages[0] & coverages[1]
    f110w, f160w = planes
    # NASA's published Hubble color key assigns F110W to blue and F160W to yellow.
    gains = {product["filter"]: product["display_gain"] for product in manifest["filters"]}
    gammas = {product["filter"]: product["display_gamma"] for product in manifest["filters"]}
    rgb = np.stack([
        np.clip(f160w ** gammas["F160W"]["red"] * gains["F160W"]["red"], 0, 1),
        np.clip(f160w ** gammas["F160W"]["green"] * gains["F160W"]["green"], 0, 1),
        np.clip(f110w ** gammas["F110W"]["blue"] * gains["F110W"]["blue"], 0, 1),
    ], axis=2)
    rgb[~common] = 0
    image = Image.fromarray(np.uint8(np.clip(rgb, 0, 1) * 255), "RGB")
    image_path = IMPORT_DIR / OUTPUT_IMAGE
    image.save(image_path, optimize=True)
    metadata_path = IMPORT_DIR / OUTPUT_METADATA
    renderer_path = Path(__file__).resolve()
    meta = {
        "schema": "astrarium-imported-mast-observation-v1",
        "id": OUTPUT_ID,
        "name": "Hubble Heritage M16 infrared (F110W blue · F160W yellow)",
        "mission": "HST",
        "instrument": "WFC3/IR",
        "filter": "F110W / F160W",
        "target_name": "M16 / Eagle Nebula",
        "target_center_icrs_deg": [CENTER_RA, CENTER_DEC],
        "field_arcsec": FIELD_WIDTH,
        "field_height_arcsec": FIELD_HEIGHT,
        "position_angle_deg": POSITION_ANGLE,
        "output_dimensions": [WIDTH, HEIGHT],
        "source_product_uris": [channel["product_uri"] for channel in channels],
        "source_products": channels,
        "product_url": channels[0]["product_url"],
        "data_rights": "Public Hubble Heritage HLSP data from STScI MAST",
        "source_level": "Calibrated drizzled WFC3/IR SCI FITS mosaics",
        "weight_map_used": False,
        "valid_coverage_fraction": float(common.mean()),
        "unit": "ELECTRONS/S",
        "display_stretch": {"method": f"per-filter SCI asinh({manifest['asinh_scale']}x) stretch followed by explicit Hubble F110W-blue/F160W-yellow display curves"},
        "display_calibration": manifest.get("display_calibration"),
        "render_mode": "hubble-ir-two-band",
        "channels": channels,
        "reproduction": {
            "manifest_path": str(MANIFEST_PATH.resolve().relative_to(ROOT)),
            "manifest_sha256": hashlib.sha256(manifest_bytes).hexdigest(),
            "renderer_path": str(renderer_path.relative_to(ROOT)),
            "renderer_sha256": hashlib.sha256(renderer_path.read_bytes()).hexdigest(),
            "command_line": [sys.executable, str(renderer_path), *sys.argv[1:]],
            "center_icrs_deg": [CENTER_RA, CENTER_DEC],
            "field_arcsec": FIELD_WIDTH,
            "field_height_arcsec": FIELD_HEIGHT,
            "position_angle_deg": POSITION_ANGLE,
            "output_dimensions": [WIDTH, HEIGHT],
        },
        "image": f"observations/imported/{OUTPUT_IMAGE}",
        "limits": [
            "Only calibrated SCI values from the public Hubble Heritage FITS products are rendered; no source pixels are generated.",
            "No usable WHT FITS products were returned by MAST for these HLSP URIs, so the SCI finite-value mask defines coverage.",
            "False-color assignment is a display mapping; F110W is blue and F160W is yellow as in NASA's published key.",
        ],
    }
    metadata_path.write_text(json.dumps(meta, indent=2) + "\n")
    update_import_index({
        "id": OUTPUT_ID,
        "label": meta["name"],
        "mission": "HST",
        "instrument": "WFC3/IR",
        "filter": meta["filter"],
        "image": meta["image"],
        "metadata": str(metadata_path.relative_to(PWA_ROOT)),
        "center_icrs_deg": [CENTER_RA, CENTER_DEC],
        "field_arcsec": FIELD_WIDTH,
        "field_height_arcsec": FIELD_HEIGHT,
        "position_angle_deg": POSITION_ANGLE,
        "valid_coverage_fraction": meta["valid_coverage_fraction"],
        "render_mode": meta["render_mode"],
    })
    print(f"Rendered {meta['name']} ({WIDTH}×{HEIGHT}); valid SCI coverage {common.mean():.1%}")
    print(f"Image: {image_path.relative_to(ROOT)}")
    print(f"Metadata: {metadata_path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
