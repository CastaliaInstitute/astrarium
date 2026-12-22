#!/usr/bin/env python3
"""Build an apples-to-apples review plate for the 2015 Hubble IR Pillars image."""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
REFERENCE = ROOT / "parent-pwa/observations/m16-hst/heic1501b.jpg"
RECONSTRUCTION = ROOT / "parent-pwa/observations/imported/icrs-274-717042-13-834792-hubble-wfc3ir-f110w-f160w.png"
OUTPUT = ROOT / "artifacts/deep-sky-screenshots/m16-hubble-ir-data-vs-esa.png"


def font(size: int):
    for candidate in ("/System/Library/Fonts/Supplemental/Arial.ttf", "/System/Library/Fonts/SFNS.ttf"):
        if Path(candidate).is_file():
            return ImageFont.truetype(candidate, size)
    return ImageFont.load_default()


def main():
    with Image.open(REFERENCE) as ref:
        # The gallery image uses the conventional east-left orientation;
        # Astrarium's sky projection increases RA to the right.
        reference = ref.convert("RGB").transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    with Image.open(RECONSTRUCTION) as rec:
        reconstruction = rec.convert("RGB")
    width, height = reconstruction.size
    reference = reference.resize((width, height), Image.Resampling.LANCZOS)
    gutter, header, gap = 36, 92, 24
    plate = Image.new("RGB", (gutter * 2 + width * 2 + gap, header + height + gutter), (8, 11, 18))
    draw = ImageDraw.Draw(plate)
    title_font, note_font = font(34), font(19)
    x1, x2, y = gutter, gutter + width + gap, header
    draw.text((x1, 18), "NASA / ESA Hubble · 2015 reference", font=title_font, fill=(240, 244, 255))
    draw.text((x1, 59), "WFC3/IR · F110W + F160W · mirrored to east-right sky view", font=note_font, fill=(154, 177, 207))
    draw.text((x2, 18), "Astrarium · calibrated MAST FITS", font=title_font, fill=(240, 244, 255))
    draw.text((x2, 59), "WFC3/IR · 8 visit mosaics · 98.7% valid area", font=note_font, fill=(154, 177, 207))
    plate.paste(reference, (x1, y))
    plate.paste(reconstruction, (x2, y))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    plate.save(OUTPUT, optimize=True)
    print(f"Wrote {OUTPUT.relative_to(ROOT)} ({plate.width}×{plate.height})")


if __name__ == "__main__":
    main()
