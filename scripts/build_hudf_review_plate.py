#!/usr/bin/env python3
"""Build a reproducible HUDF comparison plate from bundled telescope pixels."""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps


ROOT = Path(__file__).resolve().parents[1]
OBS = ROOT / "parent-pwa/observations/hudf12"
OUT = ROOT / "artifacts/deep-sky-screenshots/hudf-hubble-jwst-validation.png"
WIDTH, HEIGHT = 3000, 900
BG = (5, 8, 15)
FG = (231, 237, 247)
MUTED = (151, 166, 187)
ACCENT = (72, 96, 125)
FONT = "/System/Library/Fonts/Supplemental/Verdana.ttf"
FONT_BOLD = "/System/Library/Fonts/Supplemental/Verdana Bold.ttf"


def font(size: int, bold: bool = False):
    path = FONT_BOLD if bold else FONT
    try:
        return ImageFont.truetype(path, size)
    except OSError:
        return ImageFont.load_default()


def main():
    plate = Image.new("RGB", (WIDTH, HEIGHT), BG)
    draw = ImageDraw.Draw(plate)
    draw.text((70, 36), "ULTRA DEEP FIELD / HUDF VALIDATION", font=font(36, True), fill=FG)
    draw.text((70, 88), "Shared HUDF sky region · calibrated science images · common galaxy positions are the comparison", font=font(18), fill=MUTED)

    panels = [
        ("HUBBLE · HUDF 2014 · 13 FILTERS", "hudf-hubble-2014-13-filter-composite.png", "Exact NASA filter inventory · includes ACS/SBC F150LP"),
        ("NASA / ESA · HUDF 2014", "hudf2014-nasa-reference.jpg", "Published 13-filter Hubble reference"),
        ("HUBBLE · XDF · 9 FILTERS", "hudf-xdf-composite.png", "ACS + WFC3 optical/IR · 100% common coverage"),
        ("HUBBLE · HLF UV + XDF OPTICAL/IR", "hudf-hlf-uv-xdf-opticalir-12-filter-composite.png", "HLF UV + independent XDF optical/IR calibrated mosaics"),
        ("JWST · NIRCam JEMS · 5 FILTERS", "hudf-jwst-jems-composite.png", "Five JEMS bands · 77.4% common coverage"),
    ]
    image_top, image_size = 158, 520
    for index, (title, filename, caption) in enumerate(panels):
        x = 60 + index * 580
        draw.text((x, 127), title, font=font(13, True), fill=FG)
        with Image.open(OBS / filename) as source:
            im = source.convert("RGB")
        # Fit without stretching; preserve NASA reference's native aspect ratio.
        fitted = ImageOps.contain(im, (image_size, image_size), Image.Resampling.LANCZOS)
        frame = Image.new("RGB", (image_size, image_size), (0, 0, 0))
        frame.paste(fitted, ((image_size - fitted.width) // 2, (image_size - fitted.height) // 2))
        plate.paste(frame, (x, image_top))
        draw.rectangle((x, image_top, x + image_size - 1, image_top + image_size - 1), outline=ACCENT, width=1)
        draw.text((x, image_top + image_size + 14), caption, font=font(11), fill=MUTED)

    draw.line((70, 742, WIDTH - 70, 742), fill=ACCENT, width=1)
    draw.text((70, 758), "Compare galaxy locations and broad morphology; color, depth, PSF, and exact framing differ across products.", font=font(17), fill=MUTED)
    draw.text((70, 792), "Hubble HLF/XDF, ACS/SBC F150LP, and JWST JEMS panels use calibrated FITS SCI pixels plus source weight-map masks; HLF/F150LP views apply a 0.75-sigma display noise floor; no synthetic mattes.", font=font(15), fill=MUTED)
    draw.text((70, 832), "HUDF center 03h 32m 38.99s / −27° 47′ 29.04″ · 120″ field for our renders · NASA press image has no FITS WCS and is not pixel-registered", font=font(14), fill=MUTED)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    plate.save(OUT, optimize=True)
    print(f"Wrote {OUT.relative_to(ROOT)} ({WIDTH}×{HEIGHT})")


if __name__ == "__main__":
    main()
