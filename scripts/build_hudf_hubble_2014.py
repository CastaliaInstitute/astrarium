#!/usr/bin/env python3
"""Build a real-data HUDF composite using NASA's exact 13-filter inventory.

Twelve calibrated HLF GOODS-S filters plus the ACS/SBC F150LP science mosaic
and WHT map are projected onto one shared HUDF WCS grid. Only target-intersecting
FITS row ranges are fetched; no reference JPEG pixels enter the composite.
"""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import requests
from PIL import Image

from build_hlf_hubble_hudf import (
    CENTER, FIELD_ARCSEC, HEIGHT, OUT, WIDTH, FILTERS, render_filter,
)
from render_mast_observation import (
    cached_cutout, image_bounds, output_sky_grid, parse_value, reproject,
)


F150LP_BASE = "https://archive.stsci.edu/pub/hlsp/udfuv/"
F150LP_PRODUCTS = {
    "science": "h_udf_f150lp.fits",
    "weight": "h_udf_f150lp_wgt.fits",
}
OUTPUT = OUT / "hudf-hubble-2014-13-filter-composite.png"
METADATA = OUT / "hudf-hubble-2014-13-filter-metadata.json"
DISPLAY_NOISE_FLOOR_SIGMA = 0.75


def read_long_header(url: str) -> tuple[dict, int]:
    """Read the large IRAF primary header without downloading FITS image data."""
    response = requests.get(url, headers={"Range": "bytes=0-1048575"}, timeout=(15, 60))
    response.raise_for_status()
    if response.status_code != 206:
        raise RuntimeError(f"Archive did not honor FITS header range for {url}")
    data = response.content
    header = {}
    for offset in range(0, len(data), 80):
        card = data[offset:offset + 80].decode("ascii", "replace")
        key = card[:8].strip()
        if key == "END":
            return header, ((offset // 2880) + 1) * 2880
        if card[8:10] == "= ":
            header[key] = parse_value(card)
    raise RuntimeError(f"Could not find FITS END card in ranged header: {url}")


def render_f150lp(ra: np.ndarray, dec: np.ndarray):
    source_url = F150LP_BASE + F150LP_PRODUCTS["science"]
    weight_url = F150LP_BASE + F150LP_PRODUCTS["weight"]
    science_header, science_offset = read_long_header(source_url)
    weight_header, weight_offset = read_long_header(weight_url)
    if science_header.get("BITPIX") != -32 or science_header.get("NAXIS") != 2:
        raise ValueError("Unexpected F150LP science FITS layout")
    if weight_header.get("BITPIX") != -32 or weight_header.get("NAXIS") != 2:
        raise ValueError("Unexpected F150LP weight FITS layout")
    if (science_header.get("NAXIS1"), science_header.get("NAXIS2")) != (
        weight_header.get("NAXIS1"), weight_header.get("NAXIS2")
    ):
        raise ValueError("F150LP SCI/WHT dimensions differ")
    weight_header = {**science_header, **weight_header}
    science_bounds = image_bounds(science_header, ra, dec)
    weight_bounds = image_bounds(weight_header, ra, dec)
    science_crop = cached_cutout(source_url, science_header, science_offset, science_bounds, "F150LP-SCI")
    weight_crop = cached_cutout(weight_url, weight_header, weight_offset, weight_bounds, "F150LP-WHT")
    science, science_valid = reproject(science_crop, science_header, science_bounds, ra, dec)
    weights, weight_valid = reproject(weight_crop, weight_header, weight_bounds, ra, dec)
    valid = science_valid & weight_valid & np.isfinite(weights) & (weights > 0) & np.isfinite(science)
    sigma = np.divide(1.0, np.sqrt(weights), out=np.full_like(weights, np.inf), where=weights > 0)
    display_signal = science - DISPLAY_NOISE_FLOOR_SIGMA * sigma
    finite = display_signal[valid]
    positive = finite[finite > 0]
    if not positive.size:
        raise ValueError("F150LP has no positive SCI samples in the HUDF patch")
    black, white = np.percentile(positive, [2, 99.8])
    safe_signal = np.where(valid & np.isfinite(display_signal), display_signal, black)
    scaled = np.clip((safe_signal - black) / max(float(white - black), 1e-30), 0, 1)
    layer = np.arcsinh(8 * scaled) / np.arcsinh(8)
    layer = layer.astype(np.float32)
    layer[~valid] = 0
    Image.fromarray(np.uint8(np.clip(layer * 255, 0, 255)), "L").save(
        OUT / "hudf-f150lp-aligned.png", optimize=True
    )
    positive_weights = weights[valid & (weights > 0)]
    reference_weight = float(np.median(positive_weights))
    confidence = np.clip(weights / max(reference_weight, 1e-30), 0, 1).astype(np.float32)
    confidence[~valid] = 0
    metadata = {
        "filter": "F150LP", "instrument": "ACS/SBC", "science_url": source_url,
        "weight_url": weight_url, "source_filenames": F150LP_PRODUCTS,
        "science_hdu": "PRIMARY", "weight_hdu": "PRIMARY",
        "science_data_offset_bytes": science_offset, "weight_data_offset_bytes": weight_offset,
        "science_cutout_xyxy": list(science_bounds), "weight_cutout_xyxy": list(weight_bounds),
        "source_dimensions": [int(science_header["NAXIS1"]), int(science_header["NAXIS2"])],
        "unit": science_header.get("BUNIT"), "exposure_time_seconds": science_header.get("EXPTIME"),
        "wcs": {k: science_header[k] for k in (
            "CRPIX1", "CRPIX2", "CRVAL1", "CRVAL2", "CD1_1", "CD1_2", "CD2_1", "CD2_2", "CTYPE1", "CTYPE2"
        ) if k in science_header},
        "weight_map_used": True, "valid_coverage_fraction": float(valid.mean()),
        "display_stretch": {"black": float(black), "white": float(white),
                            "black_percentile_positive_sci": 2,
                            "white_percentile_positive_sci": 99.8,
                            "asinh_scale": 8,
                            "noise_floor_sigma": DISPLAY_NOISE_FLOOR_SIGMA,
                            "noise_floor_method": "subtract sigma/sqrt(WHT) from SCI for display only; source SCI is unchanged"},
    }
    return layer, confidence, valid, metadata


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    ra, dec = output_sky_grid(CENTER[0], CENTER[1], FIELD_ARCSEC, WIDTH, HEIGHT, FIELD_ARCSEC, 0)
    layers, confidences, valids, products = {}, {}, {}, {}
    # Use the exact 12 NASA HUDF 2014 filters present in HLF, skipping the
    # extra HLF-only F098M band. Rendered layer pixels remain SCI-only.
    for band, (instrument, _) in FILTERS.items():
        if band == "F098M":
            continue
        layer, valid, confidence, product = render_filter(band, instrument, ra, dec)
        layers[band], valids[band], confidences[band], products[band] = layer, valid, confidence, product
    layer, confidence, valid, product = render_f150lp(ra, dec)
    layers["F150LP"], confidences["F150LP"], valids["F150LP"], products["F150LP"] = layer, confidence, valid, product

    groups = {
        "blue": ("F150LP", "F225W", "F275W", "F336W", "F435W", "F606W"),
        "green": ("F775W", "F814W", "F850LP", "F105W"),
        "red": ("F125W", "F140W", "F160W"),
    }
    channel_layers, channel_coverage = {}, {}
    for channel, bands in groups.items():
        values = np.stack([layers[b] for b in bands])
        weights = np.stack([confidences[b] for b in bands])
        counts = weights.sum(axis=0)
        channel_coverage[channel] = counts > 0
        channel_layers[channel] = np.divide(
            (values * weights).sum(axis=0), counts,
            out=np.zeros_like(values[0]), where=counts > 0,
        )
    common = np.logical_and.reduce(list(channel_coverage.values()))
    rgb = np.stack([channel_layers["red"], channel_layers["green"], channel_layers["blue"]], axis=2)
    gains = {"red": 1.78, "green": 1.0, "blue": 0.30}
    rgb *= np.array([gains["red"], gains["green"], gains["blue"]])
    rgb = np.arcsinh(2.5 * rgb) / np.arcsinh(2.5)
    rgb = np.power(np.clip(rgb, 0, 1), 0.62)
    rgb[~common] = 0
    Image.fromarray(np.uint8(rgb * 255), "RGB").save(OUTPUT, optimize=True)
    manifest = {
        "id": "hudf-hubble-2014-13-filter",
        "name": "Hubble HUDF 2014 · 13 filters",
        "mission": "Hubble Space Telescope",
        "instruments": ["ACS/SBC", "WFC3/UVIS", "ACS/WFC", "WFC3/IR"],
        "target_center_icrs_deg": list(CENTER), "field_arcsec": FIELD_ARCSEC,
        "output_dimensions": [WIDTH, HEIGHT], "pixel_scale_arcsec": FIELD_ARCSEC / WIDTH,
        "source_level": "Calibrated, drizzled SCI products with positive inverse-variance WHT masks; 12 HLF-GOODS-S v2.0 bands plus STScI UDFUV ACS/SBC F150LP",
        "filters": products,
        "color_mapping": {
            "blue": list(groups["blue"]), "green": list(groups["green"]), "red": list(groups["red"]),
            "display_channel_gains": gains,
            "method": "NASA HUDF 2014 published filter groups; per-filter SCI layers use a 0.75-sigma display-only floor from their inverse-variance WHT maps, then combine with inverse-variance confidence weights and a shared asinh display curve",
            "noise_floor_sigma": DISPLAY_NOISE_FLOOR_SIGMA,
            "noise_floor_method": "subtract sigma/sqrt(WHT) from SCI before display stretching; SCI values and weight masks remain unchanged",
            "shared_asinh_scale": 2.5, "gamma": 0.62, "display_only": True,
            "reference": "https://science.nasa.gov/asset/hubble/hubble-ultra-deep-field-2014/",
        },
        "channel_weight_coverage_fractions": {key: float(mask.mean()) for key, mask in channel_coverage.items()},
        "common_weight_coverage_fraction": float(common.mean()),
        "official_reference_image": "observations/hudf12/hudf2014-nasa-reference.jpg",
        "reference_comparison": {
            "image_has_fits_wcs": False,
            "pixel_registered": False,
            "use": "side-by-side color and depth reference; validate WCS alignment and galaxy positions against the calibrated HLF/XDF mosaics instead",
        },
        "image": "observations/hudf12/hudf-hubble-2014-13-filter-composite.png",
        "no_synthetic_mattes": True,
        "limitations": [
            "Filter inventory and wavelength grouping match NASA HUDF 2014, but several filters come from later HLF reductions; display stretches are nonlinear and are not recovered NASA parameters.",
            "ACS/SBC F150LP is a distinct 2006 calibrated mosaic with count units; each filter is independently stretched for display, so channel averages are illustrative rather than photometric.",
            "Pixels outside common positive-WHT coverage are black.",
        ],
    }
    METADATA.write_text(json.dumps(manifest, indent=2) + "\n")
    print(f"Wrote {OUTPUT.relative_to(OUT.parents[1])}; common WHT coverage {common.mean():.1%}")


if __name__ == "__main__":
    main()
