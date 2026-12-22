#!/usr/bin/env python3
"""Build a same-field Hubble and JWST M16 comparison plate."""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
HST = ROOT / "parent-pwa/observations/m16-hst/m16-wfc3uvis-mast-composite.png"
JWST = ROOT / "parent-pwa/observations/m16-jwst/m16-nircam-mast-composite.png"
OUTPUT = ROOT / "artifacts/deep-sky-screenshots/m16-hubble-jwst-direct-comparison.png"


def font(size):
    for name in ("/System/Library/Fonts/Supplemental/Arial.ttf", "/Library/Fonts/Arial.ttf"):
        if Path(name).exists():
            return ImageFont.truetype(name, size)
    return ImageFont.load_default()


def main():
    width = height = 1000
    with Image.open(HST) as source:
        hst = source.convert("RGB").resize((width, height), Image.Resampling.LANCZOS)
    with Image.open(JWST) as source:
        jwst = source.convert("RGB").resize((width, height), Image.Resampling.LANCZOS)
    margin, gap, header, footer = 48, 32, 150, 72
    canvas = Image.new("RGB", (margin * 2 + width * 2 + gap, header + height + footer), (8, 11, 18))
    draw = ImageDraw.Draw(canvas)
    draw.text((margin, 22), "PILLARS OF CREATION · M16", font=font(34), fill=(238, 242, 250))
    draw.text((margin, 78), "Two telescopes · one registered 200″ sky field · calibrated MAST FITS pixels", font=font(19), fill=(163, 178, 201))
    x1, x2, y = margin, margin + width + gap, header
    draw.text((x1, y - 32), "HUBBLE · WFC3/UVIS · 2014 · F502N / F657N / F673N", font=font(17), fill=(215, 224, 239))
    draw.text((x2, y - 32), "JWST · NIRCam · 2022 · 6 FILTERS", font=font(17), fill=(215, 224, 239))
    canvas.paste(hst, (x1, y))
    canvas.paste(jwst, (x2, y))
    draw.text((margin, y + height + 20), "Shared center and angular scale · telescope filters show different wavelength ranges and structure", font=font(16), fill=(163, 178, 201))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(OUTPUT, optimize=True)
    print(OUTPUT)


if __name__ == "__main__":
    main()
