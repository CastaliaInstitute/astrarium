#!/usr/bin/env python3
"""Build a human-review plate for the calibrated M16 JWST reconstruction."""
import json
from pathlib import Path
from urllib.request import urlretrieve
import math

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
OBS = ROOT / "parent-pwa" / "observations" / "m16-jwst"
REFERENCE = OBS / "nasa-nircam-reference.png"
REFERENCE_URL = (
    "https://assets.science.nasa.gov/dynamicimage/assets/science/missions/"
    "webb/science/2022/10/STScI-01GGF8H15VZ09MET9HFBRQX4S3.png"
    "?fit=clip&h=2000&w=1155"
)
RENDER = OBS / "m16-nircam-mast-composite.png"
ALIGNED_REFERENCE = OBS / "nasa-nircam-reference-200arcsec-approx.png"
OUTPUT = ROOT / "artifacts" / "deep-sky-screenshots" / "m16-jwst-nasa-reference-comparison.png"
REGISTRATION_REPORT = OBS / "nasa-reference-registration.json"
NASA_DISTANCE_LY = 6500.0
NASA_RELEASE_WIDTH_LY = 8.0
NASA_RELEASE_POINTING = (274.729907445732, -13.85171978281131)
ASTRARIUM_CENTER = (274.721587, -13.841549)
FIELD_ARCSEC = 200.0


def font(size):
    for name in ("/System/Library/Fonts/Supplemental/Arial.ttf", "/Library/Fonts/Arial.ttf"):
        if Path(name).exists():
            return ImageFont.truetype(name, size)
    return ImageFont.load_default()


def cut_reference(image, cx, cy, size):
    left, top = round(cx - size / 2), round(cy - size / 2)
    crop = image.crop((left, top, round(left + size), round(top + size)))
    return ImageOps.fit(crop, (2000, 2000), method=Image.Resampling.LANCZOS)


def highpass(image):
    small = image.convert("L").resize((500, 500), Image.Resampling.LANCZOS)
    signal = np.asarray(small, dtype=np.float32)
    background = np.asarray(small.filter(ImageFilter.GaussianBlur(10)), dtype=np.float32)
    signal -= background
    signal -= signal.mean()
    return signal


def translation_to_render(reference, render):
    """Estimate small-image translation by high-pass cross-correlation."""
    a, b = highpass(reference), highpass(render)
    fft_shape = (1000, 1000)
    correlation = np.fft.ifft2(np.fft.fft2(a, fft_shape) * np.conj(np.fft.fft2(b, fft_shape))).real
    max_shift = 180  # 720 pixels in the full-size review images
    indices = np.r_[0:max_shift + 1, fft_shape[0] - max_shift:fft_shape[0]]
    local = correlation[np.ix_(indices, indices)]
    iy, ix = np.unravel_index(np.argmax(local), local.shape)
    dy, dx = int(indices[iy]), int(indices[ix])
    if dy > fft_shape[0] // 2:
        dy -= fft_shape[0]
    if dx > fft_shape[1] // 2:
        dx -= fft_shape[1]
    score = float(local[iy, ix] / (np.linalg.norm(a) * np.linalg.norm(b)))
    return dx * 4.0, dy * 4.0, score


def main():
    OBS.mkdir(parents=True, exist_ok=True)
    if not REFERENCE.exists():
        urlretrieve(REFERENCE_URL, REFERENCE)
    reference = Image.open(REFERENCE).convert("RGB")
    render = Image.open(RENDER).convert("RGB")
    # Approximate a co-pointed 200-arcsecond crop from NASA's released image.
    # NASA describes the 1155-pixel width as about 8 light-years; derive its
    # pixel scale at 6500 ly, then offset the crop center from the MAST CRVAL.
    angular_width = NASA_RELEASE_WIDTH_LY / NASA_DISTANCE_LY * 206265.0
    reference_scale = angular_width / reference.width
    base_crop_size = FIELD_ARCSEC / reference_scale
    ra0, dec0 = NASA_RELEASE_POINTING
    ra1, dec1 = ASTRARIUM_CENTER
    east_offset = (ra1 - ra0) * 3600.0 * math.cos(math.radians((dec0 + dec1) / 2))
    north_offset = (dec1 - dec0) * 3600.0
    # The NASA press image has the opposite horizontal handedness to the
    # Astrarium east-right display, so mirror the reference and reverse the
    # RA-derived crop offset before its final registration.
    cx = reference.width / 2 - east_offset / reference_scale
    cy = reference.height / 2 - north_offset / reference_scale
    # The press PNG has no FITS WCS. Start from the physical scale described by
    # NASA, then fit a small scale and roll correction from shared star/nebula
    # structure. Keep the search tightly bounded around that external scale.
    coarse = []
    for scale_factor in np.arange(0.94, 1.061, 0.01):
        for angle in range(-6, 7):
            candidate = ImageOps.mirror(cut_reference(
                reference, cx, cy, base_crop_size * scale_factor
            )).rotate(angle, resample=Image.Resampling.BICUBIC)
            dx, dy, score = translation_to_render(candidate, render)
            coarse.append((score, float(scale_factor), float(angle), dx, dy))
    _, best_scale, best_angle, _, _ = max(coarse)
    fine = []
    for scale_factor in np.arange(max(0.90, best_scale - 0.015), min(1.10, best_scale + 0.0151), 0.005):
        for angle in np.arange(best_angle - 0.6, best_angle + 0.601, 0.1):
            candidate = ImageOps.mirror(cut_reference(
                reference, cx, cy, base_crop_size * scale_factor
            )).rotate(float(angle), resample=Image.Resampling.BICUBIC)
            dx, dy, score = translation_to_render(candidate, render)
            fine.append((score, float(scale_factor), float(angle), dx, dy))
    _, best_scale, best_angle, residual_dx, residual_dy = max(fine)
    crop_size = base_crop_size * best_scale
    output_per_source_pixel = 2000.0 / crop_size
    for _ in range(2):
        crop = ImageOps.mirror(cut_reference(reference, cx, cy, crop_size)).rotate(
            best_angle, resample=Image.Resampling.BICUBIC
        )
        residual_dx, residual_dy, registration_score = translation_to_render(crop, render)
        # Correct the approximate crop center by the remaining translation.
        cx -= residual_dx / output_per_source_pixel
        cy += residual_dy / output_per_source_pixel
    crop = ImageOps.mirror(cut_reference(reference, cx, cy, crop_size)).rotate(
        best_angle, resample=Image.Resampling.BICUBIC
    )
    residual_dx, residual_dy, registration_score = translation_to_render(crop, render)
    crop.save(ALIGNED_REFERENCE, optimize=True)
    REGISTRATION_REPORT.write_text(json.dumps({
        "method": "high-pass image correlation against the calibrated MAST render",
        "reference_source": str(REFERENCE.relative_to(ROOT)),
        "reference_has_fits_wcs": False,
        "assumed_reference_width_ly": NASA_RELEASE_WIDTH_LY,
        "assumed_distance_ly": NASA_DISTANCE_LY,
        "field_arcsec": FIELD_ARCSEC,
        "fitted_crop_scale_factor": best_scale,
        "fitted_roll_degrees": best_angle,
        "registration_score": registration_score,
        "residual_translation_pixels": [residual_dx, residual_dy],
        "note": "Scale begins from the NASA physical-width estimate; the fitted scale and roll are approximate image registration, not astrometric WCS.",
    }, indent=2) + "\n")
    reference = crop
    panel_h = 1100
    reference.thumbnail((panel_h, panel_h), Image.Resampling.LANCZOS)
    render.thumbnail((panel_h, panel_h), Image.Resampling.LANCZOS)
    margin, gap, header, footer = 56, 36, 160, 76
    panel_w = reference.width + gap + render.width
    canvas = Image.new("RGB", (panel_w + 2 * margin, panel_h + header + footer), (8, 11, 18))
    draw = ImageDraw.Draw(canvas)
    draw.text((margin, 28), "PILLARS OF CREATION · JWST NIRCam", font=font(34), fill=(237, 241, 250))
    draw.text((margin, 83), "Same public proposal and six filters · matched 200″ field · calibrated MAST science pixels", font=font(19), fill=(164, 177, 199))
    y = header
    x_ref = margin
    x_render = x_ref + reference.width + gap
    draw.text((x_ref, y - 34), "NASA release · approximate 200″ crop", font=font(18), fill=(213, 222, 238))
    draw.text((x_render, y - 34), "Astrarium · MAST calibrated FITS", font=font(18), fill=(213, 222, 238))
    canvas.paste(reference, (x_ref, y))
    canvas.paste(render, (x_render, y))
    draw.text((margin, y + panel_h + 22), f"Approximate ~8 ly scale; fitted scale {best_scale:.3f}×, roll {best_angle:.1f}°; mirrored for Astrarium handedness; high-pass registration {registration_score:.3f} (residual {residual_dx:.0f},{residual_dy:.0f}px). NASA PNG has no FITS WCS.", font=font(15), fill=(164, 177, 199))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(OUTPUT, optimize=True)
    print(OUTPUT)


if __name__ == "__main__":
    main()
