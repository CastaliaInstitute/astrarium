#!/usr/bin/env python3
"""Render a Roman Orion skycell and align NASA's release for Atlas comparison."""

import argparse
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from roman_datamodels import datamodels
from scipy.ndimage import gaussian_filter, map_coordinates

from render_mast_observation import IMPORT_DIR, ROOT, output_sky_grid, update_import_index

CENTER = (83.8134232525, -5.3730811989)
FIELD = 240
SIZE = 1200
PRODUCTS = {
    "F062": "r01083_p_v03005001002007",
    "F106": "r01083_p_v03005001003002",
    "F146": "r01083_p_v03005001005002",
    "F213": "r01083_p_v03005001001002",
}
ARCHIVE = "https://stpubdata.s3.amazonaws.com/roman/public/1083/L3/"
REFERENCE = "https://science.nasa.gov/asset/roman/orion-nebula/"
REFERENCE_JPEG = (
    "https://assets.science.nasa.gov/content/dam/science/missions/rst/releases/2026/12/"
    "STScI-01M912197P56F57W76FA1F75HH.jpg/jcr:content/renditions/25-Res.jpg"
)
ID = "orion-roman-wfi-first-light"
REL = f"observations/imported/{ID}"
CREDIT = (
    "NASA, STScI, Caltech/IPAC. Image processing: Joseph DePasquale (STScI), "
    "Robert Hurt (Caltech/IPAC), Alyssa Pagan (STScI), Dario Fadda (STScI), "
    "Maxime Rizzo (NASA-GSFC)."
)


def render_band(path, ra, dec):
    with datamodels.open(path) as model:
        x, y = model.meta.wcs.invert(ra, dec, with_bounding_box=False)
        x0, x1 = max(0, int(x.min()) - 8), int(x.max()) + 9
        y0, y1 = max(0, int(y.min()) - 8), int(y.max()) + 9
        crop = np.s_[y0:y1, x0:x1]
        science = np.asarray(model.data)[crop]
        good = (np.asarray(model.weight)[crop] > 0) & np.isfinite(science)
        sample = [y - y0, x - x0]
        # Normalize the antialias filter by its valid-pixel support.
        support = map_coordinates(gaussian_filter(good.astype("float32"), 1.25), sample, order=1)
        total = gaussian_filter(np.where(good, science, 0), 1.25)
        flux = map_coordinates(total, sample, order=1) / np.maximum(support, 1e-6)
    valid = (support >= 0.5) & np.isfinite(flux)
    if not valid.any():
        raise ValueError(f"No valid sky coverage in {path}")
    low, high = np.percentile(flux[valid], [2, 99.8])
    scaled = np.clip((flux - low) / (high - low), 0, 1)
    stretch = np.arcsinh(8 * scaled) / np.arcsinh(8)
    return np.where(valid, stretch, 0), valid, [float(low), float(high)]


def match_release(rgb, valid, release):
    # The Atlas grid increases RA to the right. The release may have opposite parity.
    sift = cv2.SIFT_create(nfeatures=24000, contrastThreshold=0.012)
    matcher = cv2.BFMatcher()
    height, width = release.shape[:2]
    x0, x1 = int(width * 0.43), int(width * 0.62)
    y0, y1 = int(height * 0.40), int(height * 0.58)
    core = release[y0:y1, x0:x1]
    clahe = cv2.createCLAHE(clipLimit=2.5)
    release_gray = clahe.apply(cv2.cvtColor(core, cv2.COLOR_RGB2GRAY))
    release_points, release_descriptors = sift.detectAndCompute(release_gray, None)
    best = None
    for mirrored in (False, True):
        image = rgb[:, ::-1] if mirrored else rgb
        mask = valid[:, ::-1] if mirrored else valid
        gray = cv2.resize(cv2.cvtColor(image, cv2.COLOR_RGB2GRAY), (SIZE // 2, SIZE // 2), interpolation=cv2.INTER_AREA)
        mask = cv2.resize(mask.astype("uint8"), (SIZE // 2, SIZE // 2), interpolation=cv2.INTER_NEAREST)
        points, descriptors = sift.detectAndCompute(clahe.apply(gray), mask * 255)
        pairs = matcher.knnMatch(descriptors, release_descriptors, k=2)
        matches = [a for a, b in pairs if a.distance < 0.82 * b.distance]
        if len(matches) < 12:
            continue
        atlas_xy = np.float32([points[m.queryIdx].pt for m in matches]) * 2 + 0.5
        release_xy = np.float32([release_points[m.trainIdx].pt for m in matches]) + [x0, y0]
        matrix, inliers = cv2.estimateAffinePartial2D(
            atlas_xy, release_xy, method=cv2.RANSAC, ransacReprojThreshold=2.0,
            maxIters=10000,
        )
        if matrix is not None and (best is None or inliers.sum() > best[0]):
            keep = inliers.ravel().astype(bool)
            errors = np.linalg.norm(atlas_xy[keep] @ matrix[:, :2].T + matrix[:, 2] - release_xy[keep], axis=1)
            best = int(keep.sum()), matrix, mirrored, float(np.median(errors))
    if best is None or best[0] < 12:
        raise ValueError("Could not verify a same-field alignment to the NASA release")
    count, matrix, mirrored, error = best
    if mirrored:
        matrix[:, 2] += matrix[:, 0] * (SIZE - 1)
        matrix[:, 0] *= -1
    return {"inliers": count, "median_error_release_px": error, "atlas_to_release": matrix.tolist()}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--inputs", type=Path, default=ROOT / "data" / "roman-orion-images")
    args = parser.parse_args()
    ra, dec = np.rad2deg(output_sky_grid(*CENTER, FIELD, SIZE, SIZE, FIELD))
    channels, bands, masks = [], {}, []
    for band, prefix in PRODUCTS.items():
        name = f"{prefix}_083m06x40y57_{band.lower()}_coadd.asdf"
        bands[band], valid, stretch = render_band(args.inputs / name, ra, dec)
        masks.append(valid)
        channels.append({"filter": band, "product_url": ARCHIVE + name, "stretch_limits": stretch,
                         "valid_coverage_fraction": float(valid.mean())})
    common = np.logical_and.reduce(masks)
    print(f"Common coverage: {common.mean():.3%}", flush=True)
    color = np.stack([bands["F213"], bands["F106"], bands["F062"]], axis=-1)
    luminance = color @ np.array([0.2126, 0.7152, 0.0722])
    intensity = 0.55 * luminance + 0.45 * bands["F146"]
    rgb = color * (intensity / np.maximum(luminance, 0.04))[..., None]
    rgb = np.uint8(np.clip(rgb, 0, 1) * 255)
    rgb[~common] = 0
    IMPORT_DIR.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgb).save(IMPORT_DIR / f"{ID}.png")

    Image.MAX_IMAGE_PIXELS = 230_000_000
    with Image.open(args.inputs / "nasa-orion-release.jpg") as image:
        image.draft("RGB", (6500, 6500))
        release = np.asarray(image.convert("RGB"))
    registration = match_release(rgb, common, release)
    with Image.open(args.inputs / "nasa-orion-release.jpg") as image:
        full_release = np.asarray(image.convert("RGB"))
    matrix = np.array(registration["atlas_to_release"])
    # Undo JPEG decoder downsampling, accounting for the pixel center shift.
    scale = np.array([full_release.shape[1] / release.shape[1], full_release.shape[0] / release.shape[0]])
    full_matrix = matrix * scale[:, None]
    full_matrix[:, 2] += (scale - 1) / 2
    aligned = cv2.warpAffine(full_release, full_matrix, (SIZE, SIZE),
                             flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP)
    Image.fromarray(aligned).save(IMPORT_DIR / f"{ID}-reference.jpg", quality=93)
    entry = {
        "id": ID, "label": "Orion Nebula · Roman WFI", "mission": "Roman", "instrument": "WFI",
        "filter": "F062 / F106 / F146 / F213", "image": REL + ".png", "metadata": REL + ".json",
        "source_format": "ASDF", "render_mode": "rgb-composite", "center_icrs_deg": list(CENTER),
        "field_arcsec": FIELD, "field_height_arcsec": FIELD, "valid_coverage_fraction": float(common.mean()),
        "reference": {"image": REL + "-reference.jpg", "url": REFERENCE,
                      "note": "NASA's release aligned to the same 240″ footprint. "
                              "Atlas uses the published filter assignments and its own display stretch."},
    }
    metadata = {**entry, "program": 1083, "products": channels, "reference_credit": CREDIT,
                "color_mapping": {"blue": "F062", "green": "F106", "red": "F213", "luminosity": "F146"},
                "registration": registration, "reference_jpeg_url": REFERENCE_JPEG,
                "release_input_dimensions": list(release.shape[:2][::-1])}
    (IMPORT_DIR / f"{ID}.json").write_text(json.dumps(metadata, indent=2) + "\n")
    update_import_index(entry)
    print(json.dumps(metadata, indent=2))


if __name__ == "__main__":
    main()
