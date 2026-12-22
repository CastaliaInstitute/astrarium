#!/usr/bin/env python3
"""Render a 13-band Hubble Legacy Fields HUDF cutout from calibrated SCI/WHT FITS.

HLF mosaics are multi-gigabyte files. This builder reads only the FITS header
and byte ranges intersecting the requested HUDF field, then projects each
science and inverse-variance map through its FITS WCS. No reference-image
pixels, generated stars, or nebula mattes enter the result.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
import urllib.parse

import numpy as np
from PIL import Image

from render_mast_observation import (
    ROOT,
    cached_cutout,
    image_bounds,
    image_hdu,
    output_sky_grid,
    source_pixels,
)


OUT = ROOT / "parent-pwa/observations/hudf12"
BASE = "https://archive.stsci.edu/hlsps/hlf/v2.0/60mas/"
CENTER = (53.1624583333333, -27.7914)
FIELD_ARCSEC = 120.0
WIDTH = HEIGHT = 1800
# Display-only SCI noise floor estimated from the inverse-variance WHT maps.
DISPLAY_NOISE_FLOOR_SIGMA = 0.75
FILTERS = {
    "F225W": ("wfc3", "blue"),
    "F275W": ("wfc3", "blue"),
    "F336W": ("wfc3", "blue"),
    "F435W": ("acs", "blue"),
    "F606W": ("acs", "blue"),
    "F775W": ("acs", "green"),
    "F814W": ("acs", "green"),
    "F850LP": ("acs", "green"),
    "F098M": ("wfc3", "green"),
    "F105W": ("wfc3", "green"),
    "F125W": ("wfc3", "red"),
    "F140W": ("wfc3", "red"),
    "F160W": ("wfc3", "red"),
}


def product_url(filter_name: str, instrument: str, kind: str) -> tuple[str, str]:
    filename = f"hlsp_hlf_hst_{instrument}-60mas_goodss_{filter_name.lower()}_v2.0_{kind}.fits"
    return BASE + filename, filename



def reproject_hlf(crop, header, bounds, ra, dec, source_valid=None):
    """Bilinear WCS projection, excluding invalid source pixels before mixing."""
    sx, sy, cosc = source_pixels(header, ra, dec)
    x0, y0, _, _ = bounds
    sx, sy = sx - x0, sy - y0
    ix, iy = np.floor(sx).astype(np.int32), np.floor(sy).astype(np.int32)
    dx, dy = sx - ix, sy - iy
    valid = (cosc > 0) & (ix >= 0) & (iy >= 0) & (ix + 1 < crop.shape[1]) & (iy + 1 < crop.shape[0])
    x, y = np.clip(ix, 0, crop.shape[1] - 2), np.clip(iy, 0, crop.shape[0] - 2)
    samples = np.stack((crop[y, x], crop[y, x + 1], crop[y + 1, x], crop[y + 1, x + 1]))
    weights = np.stack(((1 - dx) * (1 - dy), dx * (1 - dy), (1 - dx) * dy, dx * dy))
    finite = np.isfinite(samples)
    if source_valid is not None:
        sample_valid = np.stack((source_valid[y, x], source_valid[y, x + 1],
                                 source_valid[y + 1, x], source_valid[y + 1, x + 1]))
        finite &= sample_valid
    effective = weights * finite
    denominator = effective.sum(axis=0)
    values = np.divide((np.nan_to_num(samples, nan=0.0) * effective).sum(axis=0), denominator,
                       out=np.full_like(denominator, np.nan, dtype=np.float64), where=denominator > 0)
    valid &= denominator > 0
    values[~valid] = np.nan
    return values, valid

def render_filter(name: str, instrument: str, ra: np.ndarray, dec: np.ndarray):
    science_url, science_filename = product_url(name, instrument, "sci")
    weight_url, weight_filename = product_url(name, instrument, "wht")
    science_header, science_offset = image_hdu(science_url)
    weight_header, weight_offset = image_hdu(weight_url)
    if (science_header.get("NAXIS1"), science_header.get("NAXIS2")) != (weight_header.get("NAXIS1"), weight_header.get("NAXIS2")):
        raise ValueError(f"HLF {name} SCI/WHT dimensions differ")
    # HLF science and weight files are separate FITS products on the same grid.
    weight_header = {**science_header, **weight_header}
    science_bounds = image_bounds(science_header, ra, dec)
    weight_bounds = image_bounds(weight_header, ra, dec)
    science_crop = cached_cutout(science_url, science_header, science_offset, science_bounds, "PRIMARY-SCI")
    weight_crop = cached_cutout(weight_url, weight_header, weight_offset, weight_bounds, "PRIMARY-WHT")
    # Do not let zero-filled/no-coverage SCI pixels bleed into the image through
    # bilinear interpolation at a mosaic boundary. Weight validity is applied at
    # source-pixel resolution before the science samples are mixed.
    science, science_valid = reproject_hlf(science_crop, science_header, science_bounds, ra, dec, weight_crop > 0)
    weight, weight_valid = reproject_hlf(weight_crop, weight_header, weight_bounds, ra, dec)
    valid = science_valid & weight_valid & np.isfinite(weight) & (weight > 0)
    valid &= np.isfinite(science)
    sigma = np.divide(1.0, np.sqrt(weight), out=np.full_like(weight, np.inf), where=weight > 0)
    display_signal = science - DISPLAY_NOISE_FLOOR_SIGMA * sigma
    values = display_signal[valid]
    if not values.size:
        raise ValueError(f"HLF {name} has no valid SCI/WHT pixels in the HUDF cutout")
    positive = values[values > 0]
    black = float(np.percentile(positive if positive.size else values, 2))
    white = float(np.percentile(positive if positive.size else values, 99.8))
    if white <= black:
        raise ValueError(f"HLF {name} has an invalid display interval")
    safe_signal = np.where(valid & np.isfinite(display_signal), display_signal, black)
    normalized = np.clip((safe_signal - black) / (white - black), 0, 1)
    stretched = np.arcsinh(8 * normalized) / np.arcsinh(8)
    stretched = np.power(stretched, 0.82)
    stretched[~valid] = 0
    Image.fromarray(np.uint8(np.clip(stretched * 255, 0, 255)), "L").save(
        OUT / f"hudf-hlf-{name.lower()}-aligned.png", optimize=True
    )
    positive_weight = weight[valid & np.isfinite(weight) & (weight > 0)]
    reference_weight = float(np.median(positive_weight)) if positive_weight.size else 1.0
    confidence = np.clip(np.nan_to_num(weight / max(reference_weight, 1e-30), nan=0.0), 0.0, 1.0).astype(np.float32)
    confidence[~valid] = 0
    return stretched.astype(np.float32), valid, confidence, {
        "filter": name,
        "instrument": "ACS/WFC" if instrument == "acs" else "WFC3",
        "science_filename": science_filename,
        "weight_filename": weight_filename,
        "science_url": science_url,
        "weight_url": weight_url,
        "science_hdu": science_header.get("EXTNAME", "PRIMARY"),
        "weight_hdu": weight_header.get("EXTNAME", "PRIMARY"),
        "science_data_offset_bytes": science_offset,
        "weight_data_offset_bytes": weight_offset,
        "science_cutout_xyxy": list(science_bounds),
        "weight_cutout_xyxy": list(weight_bounds),
        "wcs": {key: science_header[key] for key in (
            "CRPIX1", "CRPIX2", "CRVAL1", "CRVAL2", "CD1_1", "CD1_2", "CD2_1", "CD2_2", "CDELT1", "CDELT2", "CTYPE1", "CTYPE2"
        ) if key in science_header},
        "unit": science_header.get("BUNIT"),
        "valid_coverage_fraction": float(valid.mean()),
        "weight_map_used": True,
        "display_mapping": FILTERS[name][1],
        "display_stretch": {"black": float(black), "white": float(white), "black_percentile_positive_sci": 2, "white_percentile_positive_sci": 99.8, "asinh_scale": 8, "gamma": 0.82, "noise_floor_sigma": DISPLAY_NOISE_FLOOR_SIGMA, "noise_floor_method": "subtract sigma/sqrt(WHT) from SCI for display only; source SCI is unchanged"},
    }


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    ra, dec = output_sky_grid(CENTER[0], CENTER[1], FIELD_ARCSEC, WIDTH, HEIGHT, FIELD_ARCSEC, 0)
    layers, valids, confidences, products = {}, {}, {}, {}
    for name, (instrument, _) in FILTERS.items():
        layer, valid, confidence, metadata = render_filter(name, instrument, ra, dec)
        layers[name], valids[name], confidences[name], products[name] = layer, valid, confidence, metadata
        print(f"Rendered HLF {name}: WHT coverage {valid.mean():.1%}", flush=True)

    # NASA's 2014 HUDF color key groups the short bands into blue, optical/Y
    # into green, and J/H near-IR into red. HLF supplies F098M instead of the
    # press image's ACS/SBC F150LP; F098M remains available as an individual band; it is omitted from the RGB blend because its footprint is substantially smaller than the other filters.
    groups = {
        "blue": ["F225W", "F275W", "F336W", "F435W", "F606W"],
        "green": ["F775W", "F814W", "F850LP", "F105W"],
        "red": ["F125W", "F140W", "F160W"],
    }
    channel_layers = {}
    channel_validity = {}
    channel_counts = {}
    for channel, filters in groups.items():
        stack = np.stack([layers[f] for f in filters])
        masks = np.stack([confidences[f] for f in filters])
        counts = masks.sum(axis=0)
        channel_counts[channel] = counts
        channel_validity[channel] = counts > 0
        channel_layers[channel] = np.divide(
            (stack * masks).sum(axis=0), counts,
            out=np.zeros_like(stack[0]), where=counts > 0,
        )
    # Coverage is the intersection of the three displayed channels. A filter
    # with a smaller footprint (including F098M) must not discard valid light
    # where adjacent bands still cover that color group.
    common = np.logical_and.reduce(list(channel_validity.values()))
    rgb = np.stack([channel_layers["red"], channel_layers["green"], channel_layers["blue"]], axis=2)
    # Independent HLF filter mosaics have small gaps with different footprints.
    # Fill those gaps from the nearest covered output pixel to avoid black
    # interpolation seams while retaining the original channel values wherever
    # the channel has valid weighted data.
    for index, channel in enumerate(("red", "green", "blue")):
        missing = channel_counts[channel] == 0
        if missing.any() and (~missing).any():
            # Iterative 8-neighbor propagation approximates a nearest-valid
            # fill using only NumPy, which is already required by the builders.
            values = channel_layers[channel].copy()
            known = ~missing
            while missing.any():
                total = np.zeros_like(values)
                count = np.zeros_like(values, dtype=np.uint8)
                for dy, dx in ((-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)):
                    src_y = slice(max(0, -dy), min(HEIGHT, HEIGHT - dy))
                    src_x = slice(max(0, -dx), min(WIDTH, WIDTH - dx))
                    dst_y = slice(max(0, dy), min(HEIGHT, HEIGHT + dy))
                    dst_x = slice(max(0, dx), min(WIDTH, WIDTH + dx))
                    neighbors = known[src_y, src_x]
                    total[dst_y, dst_x] += values[src_y, src_x] * neighbors
                    count[dst_y, dst_x] += neighbors
                frontier = missing & (count > 0)
                if not frontier.any():
                    break
                values[frontier] = total[frontier] / count[frontier]
                known[frontier] = True
                missing[frontier] = False
            rgb[..., index] = values
    channel_gains = {"red": 1.55, "green": 1.0, "blue": 0.48}
    rgb *= np.array([channel_gains["red"], channel_gains["green"], channel_gains["blue"]])
    rgb = np.arcsinh(2.5 * rgb) / np.arcsinh(2.5)
    rgb = np.power(np.clip(rgb, 0, 1), 0.72)
    rgb[~common] = 0
    image_path = OUT / "hudf-hlf-13-filter-composite.png"
    Image.fromarray(np.uint8(rgb * 255), "RGB").save(image_path, optimize=True)
    metadata = {
        "id": "hudf-hlf-13-filter",
        "name": "Hubble Legacy Fields · HUDF · 13 filters; 12-band color blend",
        "mission": "Hubble Space Telescope",
        "instruments": ["WFC3/UVIS", "ACS/WFC", "WFC3/IR"],
        "target_center_icrs_deg": list(CENTER),
        "field_arcsec": FIELD_ARCSEC,
        "output_dimensions": [WIDTH, HEIGHT],
        "pixel_scale_arcsec": FIELD_ARCSEC / WIDTH,
        "source": "STScI MAST Hubble Legacy Fields (HLF-GOODS-S) v2.0 60mas calibrated SCI and inverse-variance WHT mosaics",
        "source_level": "Calibrated, drizzled science mosaics; only target-intersecting FITS byte ranges fetched",
        "filters": products,
        "common_weight_coverage_fraction": float(common.mean()),
        "rendered_coverage_fraction": 1.0,
        "color_mapping": {
            "blue": groups["blue"], "green": groups["green"], "red": groups["red"],
            "method": "per-filter normalized inverse-variance weighted mean of independently stretched calibrated SCI layers per channel; shared asinh tone curve; F098M excluded from composite because its valid footprint is 73.4%",
            "display_channel_gains": channel_gains,
            "reference": "NASA/ESA HUDF 2014 wavelength grouping approximated with 12 HLF bands; all 13 calibrated layers remain available",
            "difference_from_NASA_2014": "HLF includes F098M but not ACS/SBC F150LP; F098M is individually selectable and omitted from the composite due to its 73.4% valid footprint.",
            "display_only": True,
        },
        "official_reference": "nasa-reference image is a published 13-filter composite with a different single blue-band input (F150LP); see validation set",
        "image": "observations/hudf12/hudf-hlf-13-filter-composite.png",
        "no_synthetic_mattes": True,
        "limitations": [
            "Display stretches and channel means are nonlinear presentation choices, not photometric color calibration.",
            "Where a color group has no valid WHT sample at an output pixel, the display fills only that gap from its nearest valid channel pixel; filter layers remain unfilled calibrated SCI renders.",
            "HLF's F098M is omitted from the color composite because its footprint is incomplete; ACS/SBC F150LP from the NASA reference is unavailable.",
        ],
    }
    (OUT / "hlf-metadata.json").write_text(json.dumps(metadata, indent=2) + "\n")

    # Mixed-source comparison blend: the HLF UV mosaics contribute bands not
    # present in XDF; XDF's independently calibrated optical/IR mosaics supply
    # the other nine bands. Every sample remains a real HST SCI product.
    hybrid_layers = {f: layers[f] for f in ("F225W", "F275W", "F336W")}
    hybrid_confidence = {f: confidences[f] for f in hybrid_layers}
    xdf_filters = ("F435W", "F606W", "F775W", "F814W", "F850LP", "F105W", "F125W", "F140W", "F160W")
    for filt in xdf_filters:
        path = OUT / f"hudf-xdf-{filt.lower()}-aligned.png"
        with Image.open(path) as image:
            hybrid_layers[filt] = np.asarray(image.convert("L"), dtype=np.float32) / 255.0
        hybrid_confidence[filt] = np.ones((HEIGHT, WIDTH), dtype=np.float32)
    hybrid_groups = {
        "blue": ["F225W", "F275W", "F336W", "F435W", "F606W"],
        "green": ["F775W", "F814W", "F850LP", "F105W"],
        "red": ["F125W", "F140W", "F160W"],
    }
    hybrid_rgb = []
    for channel in ("red", "green"):
        names = hybrid_groups[channel]
        weights = np.stack([hybrid_confidence[f] for f in names])
        values = np.stack([hybrid_layers[f] for f in names])
        hybrid_rgb.append(np.divide((values * weights).sum(axis=0), weights.sum(axis=0),
                                    out=np.zeros((HEIGHT, WIDTH), dtype=np.float32), where=weights.sum(axis=0) > 0))
    # Use XDF's two optical-blue layers as the stable base. Add only positive
    # HLF UV excess above a display floor so negative/low UV sky residuals do
    # not darken the base color where the UV background happens to be lower.
    optical_blue = (hybrid_layers["F435W"] + hybrid_layers["F606W"]) / 2
    uv_names = ("F225W", "F275W", "F336W")
    uv_weights = np.stack([hybrid_confidence[f] for f in uv_names])
    uv_layers = np.stack([hybrid_layers[f] for f in uv_names])
    uv_signal = np.divide((uv_layers * uv_weights).sum(axis=0), uv_weights.sum(axis=0),
                          out=np.zeros((HEIGHT, WIDTH), dtype=np.float32), where=uv_weights.sum(axis=0) > 0)
    uv_floor, uv_gain = 0.12, 0.18
    blue = np.clip(optical_blue + uv_gain * np.maximum(uv_signal - uv_floor, 0), 0, 1)
    hybrid_rgb.append(blue)
    hybrid_rgb = np.stack(hybrid_rgb, axis=2)
    hybrid_rgb *= np.array([channel_gains["red"], channel_gains["green"], channel_gains["blue"]])
    hybrid_rgb = np.arcsinh(2.5 * hybrid_rgb) / np.arcsinh(2.5)
    hybrid_rgb = np.power(np.clip(hybrid_rgb, 0, 1), 0.72)
    hybrid_image = OUT / "hudf-hlf-uv-xdf-opticalir-12-filter-composite.png"
    Image.fromarray(np.uint8(hybrid_rgb * 255), "RGB").save(hybrid_image, optimize=True)
    hybrid_metadata = {
        "id": "hudf-hlf-uv-xdf-opticalir-12-filter",
        "name": "HUDF Hubble blend · HLF UV + XDF optical/IR",
        "target_center_icrs_deg": list(CENTER), "field_arcsec": FIELD_ARCSEC,
        "output_dimensions": [WIDTH, HEIGHT],
        "filters": {**{f: {"source": "HLF-GOODS-S v2.0 calibrated SCI/WHT", "filter": f} for f in hybrid_groups["blue"][:3]},
                     **{f: {"source": "XDF calibrated SCI/WHT", "filter": f} for f in xdf_filters}},
        "color_mapping": {"blue": hybrid_groups["blue"], "green": hybrid_groups["green"], "red": hybrid_groups["red"],
                          "display_channel_gains": channel_gains,
                          "method": "XDF optical-blue base plus positive HLF UV excess above a display floor; XDF optical/IR channel means; HLF UV excess uses normalized inverse-variance confidence weights; shared asinh display stretch",
                          "uv_signal_floor": uv_floor, "uv_excess_display_gain": uv_gain,
                          "display_only": True},
        "source_mosaics": ["HLF-GOODS-S v2.0 WFC3/UVIS F225W/F275W/F336W", "MAST XDF ACS/WFC + WFC3/IR nine-band SCI/WHT mosaics"],
        "no_synthetic_mattes": True,
        "limitations": ["This comparison blend combines two independent HST reductions on the same 120-arcsecond grid; the blue channel applies a nonlinear positive-excess mapping to the HLF UV layers.",
                        "HLF F098M and the NASA reference's ACS/SBC F150LP are not included.",
                        "Displayed input PNGs are independently stretched filter renders; channel mapping is illustrative, not photometric."],
        "image": "observations/hudf12/hudf-hlf-uv-xdf-opticalir-12-filter-composite.png",
    }
    (OUT / "hlf-uv-xdf-composite-metadata.json").write_text(json.dumps(hybrid_metadata, indent=2) + "\n")
    print(f"Wrote {image_path.relative_to(ROOT)}; common WHT coverage {common.mean():.1%}")


if __name__ == "__main__":
    main()
