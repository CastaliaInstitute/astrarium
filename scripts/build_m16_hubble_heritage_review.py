#!/usr/bin/env python3
"""Build a three-way plate of the Hubble IR reference and two SCI renders."""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
REFERENCE = ROOT / "parent-pwa/observations/m16-hst/heic1501b.jpg"
VISIT_RENDER = ROOT / "parent-pwa/observations/imported/icrs-274-717042-13-834792-hubble-wfc3ir-f110w-f160w.png"
HERITAGE_RENDER = ROOT / "parent-pwa/observations/imported/icrs-274-717042-13-834792-hubble-heritage-wfc3ir-f110w-f160w.png"
OUTPUT = ROOT / "artifacts/deep-sky-screenshots/m16-hubble-heritage-reference-comparison.png"


def font(size: int):
    for candidate in ("/System/Library/Fonts/Supplemental/Arial.ttf", "/System/Library/Fonts/SFNS.ttf"):
        if Path(candidate).is_file():
            return ImageFont.truetype(candidate, size)
    return ImageFont.load_default()


def main():
    width, height = 960, 898
    panels = []
    with Image.open(REFERENCE) as image:
        panels.append(("NASA / ESA Hubble · published view", "F110W blue + F160W yellow", image.convert("RGB").transpose(Image.Transpose.FLIP_LEFT_RIGHT)))
    with Image.open(VISIT_RENDER) as image:
        panels.append(("Astrarium · MAST visit coadd", "8 WFC3/IR calibrated visit mosaics", image.convert("RGB")))
    with Image.open(HERITAGE_RENDER) as image:
        panels.append(("Astrarium · Hubble Heritage SCI", "Original drizzled F110W + F160W FITS", image.convert("RGB")))
    gutter, header, gap = 24, 86, 18
    plate = Image.new("RGB", (gutter * 2 + width * 3 + gap * 2, header + height + gutter), (7, 11, 18))
    draw = ImageDraw.Draw(plate)
    title_font, note_font = font(25), font(16)
    for index, (title, note, image) in enumerate(panels):
        x = gutter + index * (width + gap)
        draw.text((x, 14), title, font=title_font, fill=(238, 244, 255))
        draw.text((x, 50), note, font=note_font, fill=(155, 178, 209))
        image.thumbnail((width, height), Image.Resampling.LANCZOS)
        plate.paste(image, (x, header))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    plate.save(OUTPUT, optimize=True)
    print(f"Wrote {OUTPUT.relative_to(ROOT)} ({plate.width}×{plate.height})")


if __name__ == "__main__":
    main()
