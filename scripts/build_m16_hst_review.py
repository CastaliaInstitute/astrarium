#!/usr/bin/env python3
"""Register the NASA 2014 Hubble visible image against calibrated MAST SCI data."""

import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
OBS = ROOT / "parent-pwa/observations/m16-hst"
REFERENCE = OBS / "nasa-wfc3uvis-reference.jpg"
RENDER = OBS / "m16-wfc3uvis-mast-composite.png"
ALIGNED = OBS / "nasa-wfc3uvis-reference-200arcsec-approx.png"
REGISTRATION = OBS / "nasa-reference-registration.json"
OUTPUT = ROOT / "artifacts/deep-sky-screenshots/m16-hubble-visible-reference-comparison.png"
OUTPUT_SIZE = 2000


def font(size):
    for name in ("/System/Library/Fonts/Supplemental/Arial.ttf", "/Library/Fonts/Arial.ttf"):
        if Path(name).exists():
            return ImageFont.truetype(name, size)
    return ImageFont.load_default()


def highpass(image):
    small = image.convert("L").resize((500, 500), Image.Resampling.LANCZOS)
    signal = np.asarray(small, dtype=np.float32)
    signal -= np.asarray(small.filter(ImageFilter.GaussianBlur(10)), dtype=np.float32)
    signal -= signal.mean()
    return signal


def correlate(reference, render):
    a, b = highpass(reference), highpass(render)
    shape = (1000, 1000)
    corr = np.fft.ifft2(np.fft.fft2(a, shape) * np.conj(np.fft.fft2(b, shape))).real
    max_shift = 180
    idx = np.r_[0:max_shift + 1, shape[0] - max_shift:shape[0]]
    local = corr[np.ix_(idx, idx)]
    iy, ix = np.unravel_index(np.argmax(local), local.shape)
    dy, dx = int(idx[iy]), int(idx[ix])
    if dy > shape[0] // 2:
        dy -= shape[0]
    if dx > shape[1] // 2:
        dx -= shape[1]
    score = float(local[iy, ix] / (np.linalg.norm(a) * np.linalg.norm(b)))
    return dx * 4.0, dy * 4.0, score


def source_crop(image, cx, cy, side):
    left, top = round(cx - side / 2), round(cy - side / 2)
    crop = image.crop((left, top, left + round(side), top + round(side)))
    return crop.resize((OUTPUT_SIZE, OUTPUT_SIZE), Image.Resampling.LANCZOS)


def main():
    reference = Image.open(REFERENCE).convert("RGB")
    render = Image.open(RENDER).convert("RGB")
    cx, cy = reference.width / 2, reference.height / 2
    best = (-1.0, 0, 0, 0.0, 0.0)

    # The NASA press image has no WCS. Fit its square crop and roll near the
    # orientation implied by the calibrated HST mosaic WCS, then refine.
    for side in range(2000, 2251, 50):
        for angle in range(30, 41, 2):
            candidate = ImageOps.mirror(source_crop(reference, cx, cy, side)).rotate(
                angle, resample=Image.Resampling.BICUBIC
            )
            dx, dy, score = correlate(candidate, render)
            if score > best[0]:
                best = (score, side, angle, dx, dy)
    _, coarse_side, coarse_angle, _, _ = best
    for side in range(max(1800, coarse_side - 75), min(2400, coarse_side + 76), 5):
        for angle_x10 in range((coarse_angle - 1) * 10, (coarse_angle + 1) * 10 + 1, 2):
            angle = angle_x10 / 10
            candidate = ImageOps.mirror(source_crop(reference, cx, cy, side)).rotate(
                angle, resample=Image.Resampling.BICUBIC
            )
            dx, dy, score = correlate(candidate, render)
            if score > best[0]:
                best = (score, side, angle, dx, dy)

    phase_score, side, angle, _, _ = best
    candidate = ImageOps.mirror(source_crop(reference, cx, cy, side)).rotate(
        angle, resample=Image.Resampling.BICUBIC
    )
    residual_dx, residual_dy, _ = correlate(candidate, render)
    # FFT(A) * conj(FFT(B)) peaks at the negative of the correction to apply.
    candidate = candidate.transform(
        candidate.size,
        Image.Transform.AFFINE,
        (1, 0, residual_dx, 0, 1, residual_dy),
        resample=Image.Resampling.BICUBIC,
        fillcolor=(0, 0, 0),
    )
    residual_dx, residual_dy, score = correlate(candidate, render)
    candidate.save(ALIGNED, optimize=True)
    REGISTRATION.write_text(json.dumps({
        "method": "high-pass correlation of NASA Hubble visible-light release and MAST calibrated SCI composite",
        "reference_source": "NASA 2014 Hubble WFC3/UVIS image, proposal 13926",
        "reference_url": "https://assets.science.nasa.gov/dynamicimage/assets/science/missions/hubble/releases/2015/01/STScI-01EVT2RBPDHYADWQX62QR1ABJ2.tif?fit=clip&h=3000&w=3000",
        "reference_has_fits_wcs": False,
        "field_arcsec": 200.0,
        "fitted_source_crop_pixels": side,
        "fitted_roll_degrees": angle,
        "phase_registration_score_before_translation": phase_score,
        "registration_score": score,
        "residual_translation_pixels": [residual_dx, residual_dy],
        "note": "Approximate image registration; NASA reference image is a color-rendered press image without FITS WCS.",
    }, indent=2) + "\n")

    panel = 1000
    reference_panel = candidate.copy()
    render_panel = render.copy()
    reference_panel.thumbnail((panel, panel), Image.Resampling.LANCZOS)
    render_panel.thumbnail((panel, panel), Image.Resampling.LANCZOS)
    margin, gap, header, footer = 48, 32, 145, 70
    width = margin * 2 + reference_panel.width + gap + render_panel.width
    height = header + panel + footer
    plate = Image.new("RGB", (width, height), (8, 11, 18))
    draw = ImageDraw.Draw(plate)
    draw.text((margin, 24), "PILLARS OF CREATION · HUBBLE WFC3/UVIS", font=font(32), fill=(238, 242, 250))
    draw.text((margin, 75), "Same 2014 proposal and F502N · F657N · F673N filters · calibrated MAST science pixels", font=font(18), fill=(163, 178, 201))
    x1, x2, y = margin, margin + reference_panel.width + gap, header
    draw.text((x1, y - 30), "NASA / ESA Hubble release", font=font(17), fill=(215, 224, 239))
    draw.text((x2, y - 30), "Astrarium · MAST calibrated FITS", font=font(17), fill=(215, 224, 239))
    plate.paste(reference_panel, (x1, y))
    plate.paste(render_panel, (x2, y))
    draw.text((margin, y + panel + 18), f"Approximate image registration · crop {side}px · roll {angle:.1f}° · high-pass score {score:.3f} · residual {residual_dx:.0f},{residual_dy:.0f}px · NASA PNG has no FITS WCS", font=font(14), fill=(163, 178, 201))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    plate.save(OUTPUT, optimize=True)
    print(OUTPUT)
    print(f"registration={score:.3f} crop={side}px roll={angle:.1f}deg residual={residual_dx:.0f},{residual_dy:.0f}px")


if __name__ == "__main__":
    main()
