#!/usr/bin/env python3
"""Reframe the Nautilus master for the 466 × 466 player using FFmpeg, NumPy, and Pillow."""
import argparse
import json
from pathlib import Path
import subprocess

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont


SIDE = 466
FPS = 30
# Each row covers one chapter in the master. Camera values are source pixels:
# (horizontal center, vertical center, square crop size).
# Multiple values in a row are spaced across the chapter.
FRAMING = {
    "Driveway departure": [(618, 381, 752), (648, 390, 940), (665, 410, 708), (659, 423, 675)],
    "Taj Mahal": [(705, 405, 675), (648, 408, 660), (590, 418, 680)],
    "Hanauma Bay": [(685, 419, 655)],
    "Mariana Trench descent": [(660, 420, 645), (692, 433, 649), (670, 420, 650)],
    "Challenger Deep seafloor": [(670, 420, 650)],
    "Underwater transit to the Ross Sea": [(667, 415, 660), (655, 418, 656)],
    "Ross Sea · Colossal squid": [(667, 420, 660), (648, 396, 651), (679, 382, 700)],
    "Grand Canyon flyby": [(518, 385, 660), (556, 384, 665)],
    "Grand Canyon rewind": [(557, 392, 654), (575, 410, 657)],
    "Late Jurassic dinosaurs": [(616, 390, 784), (658, 375, 820), (720, 368, 873)],
    "Chicxulub trajectory rewind": [(650, 399, 710), (659, 399, 760), (750, 418, 748)],
    "Outer main asteroid belt": [(660, 368, 680), (668, 370, 682), (681, 397, 812)],
    "Jupiter": [(539, 408, 610), (598, 408, 610), (705, 408, 610)],
    "Saturn’s rings": [(475, 361, 818), (511, 365, 820), (458, 349, 780)],
    "Whirlpool Galaxy approach": [(749, 372, 685), (732, 393, 708), (698, 407, 715)],
    "Zoom into the Sun": [(450, 408, 609), (519, 408, 609), (625, 408, 609)],
    "Inside the Sun": [(610, 380, 652)],
    "Hydrogen fusion": [(606, 393, 669)],
    "Helium fusion": [(595, 386, 711), (606, 386, 678)],
    "Carbon atoms": [(560, 424, 693), (614, 423, 683)],
    "Molecular clouds": [(612, 409, 665)],
    "Organic chemistry · Adenine": [(553, 382, 694)],
    "The young solar disk": [(607, 391, 707), (677, 388, 715)],
    "Earth takes shape": [(653, 414, 765), (709, 416, 797), (766, 415, 825)],
    "Earth cools": [(784, 391, 824), (777, 391, 815), (628, 393, 788)],
    "Primordial Earth · Volcanic tide pool": [(610, 408, 725), (610, 406, 675), (580, 406, 675)],
    "RNA world": [(601, 385, 660)],
    "A possible protocell": [(612, 406, 710), (627, 400, 684)],
    "Human chromosome 21": [(622, 377, 693)],
    "DNA inside chromosome 21": [(598, 385, 708), (670, 383, 751), (811, 367, 850)],
    "A living cell": [(614, 397, 704), (649, 401, 744)],
    "Cells become tissue": [(608, 395, 691)],
    "Female anatomy atlas": [(573, 374, 797), (614, 375, 789)],
    "Fly into the mouth": [(550, 369, 768), (580, 366, 728), (671, 396, 678)],
    "Stomach": [(611, 392, 682)],
    "Small intestine": [(623, 399, 657)],
    "Colon": [(630, 397, 660)],
    "Exit through the anus": [(646, 402, 667)],
    "Look back at the anatomy atlas": [(650, 380, 690)],
    "Back in the driveway": [(667, 426, 688), (665, 393, 800), (618, 381, 752)],
}

# Remove the master's wide titles and supers. Put concise replacements in the
# circular title-safe area. Trim only the rows carrying credits or labels.
TRIM = {
    "Driveway departure": (70, 720),
    "Taj Mahal": (91, 556),
    "Saturn’s rings": (0, 616),
    "Whirlpool Galaxy approach": (0, 608),
    "Female anatomy atlas": (0, 720),
    "Back in the driveway": (71, 720),
}
LABELS = {
    "Driveway departure": ("", ""),
    "Back in the driveway": ("", ""),
    "Taj Mahal": ("Taj Mahal", "Esri · Maxar · Earthstar · GIS community"),
    "Hanauma Bay": ("Hanauma Bay", "Hawaiʻi"),
    "Mariana Trench descent": ("Mariana Trench", "Time-compressed crossing and descent"),
    "Challenger Deep seafloor": ("Challenger Deep", "10.9 km below sea level · NOAA survey"),
    "Underwater transit to the Ross Sea": ("South to the Ross Sea", "Time-compressed underwater crossing"),
    "Ross Sea · Colossal squid": ("Colossal squid", "Ross Sea · 1,500 m habitat"),
    "Grand Canyon flyby": ("Grand Canyon", "USGS elevation and aerial imagery"),
    "Grand Canyon rewind": ("Grand Canyon rewind", "Illustrative reconstruction"),
    "Late Jurassic dinosaurs": ("Late Jurassic", "About 150 million years ago"),
    "Chicxulub trajectory rewind": ("Chicxulub rewind", "Modeled approach"),
    "Outer main asteroid belt": ("Outer asteroid belt", "Illustrative orbit"),
    "Jupiter": ("Jupiter", "Cassini imagery · NASA / JPL / SSI"),
    "Saturn’s rings": ("Saturn’s rings", "Illustrated ring particles"),
    "Whirlpool Galaxy approach": ("Whirlpool Galaxy · M51", "Hubble and Webb imagery"),
    "Zoom into the Sun": ("Approaching the Sun", "Photosphere imagery · NASA SDO/HMI"),
    "Inside the Sun": ("Inside the Sun", "Illustrated stellar interior"),
    "Organic chemistry · Adenine": ("Adenine", "A building block of RNA and DNA"),
    "The young solar disk": ("The young solar disk", "About 4.6 billion years ago"),
    "Earth takes shape": ("Earth takes shape", "Accretion · About 4.5 billion years ago"),
    "Primordial Earth · Volcanic tide pool": ("Volcanic tide pool", "One proposed setting for the origin of life"),
    "RNA world": ("RNA world", "Hypothesis"),
    "A possible protocell": ("A possible protocell", "Hypothesis"),
    "Human chromosome 21": ("Human chromosome 21", "Folded chromatin illustration"),
    "DNA inside chromosome 21": ("Inside chromosome 21", "Sampled human reference DNA"),
    "Female anatomy atlas": ("Human anatomy", "HuBMAP reference model"),
    "Fly into the mouth": ("Mouth to esophagus", ""),
    "Look back at the anatomy atlas": ("Human anatomy", "HuBMAP reference model"),
}


def render_label(title, fonts):
    lines = LABELS.get(title, (title, ""))
    layer = Image.new("RGBA", (SIDE, SIDE))
    if not lines[0]:
        return np.asarray(layer)
    draw = ImageDraw.Draw(layer)
    for index, line in enumerate(lines):
        if not line:
            continue
        font_path = fonts[index]
        size = 22 if index == 0 else 13
        y = 370 if index == 0 else 395
        font = ImageFont.truetype(font_path, size)
        while draw.textlength(line, font) > 294:
            size -= 1
            font = ImageFont.truetype(font_path, size)
        draw.text((SIDE / 2, y), line, font=font, anchor="mm",
                  fill="#f4f9fc" if index == 0 else "#dbe9f3",
                  stroke_width=2, stroke_fill=(0, 0, 0, 210))
    return np.asarray(layer)


def camera_framing(title, progress):
    settings = FRAMING.get(title, [(635, 397, 690)])
    index = progress * (len(settings) - 1)
    start = int(index)
    blend = index - start
    blend = blend * blend * (3 - 2 * blend)
    return tuple(
        a + (b - a) * blend
        for a, b in zip(settings[start], settings[min(start + 1, len(settings) - 1)])
    )


def reframe(frame, title, progress):
    top, bottom = TRIM.get(title, (103, 720))
    center_x, center_y, width = camera_framing(title, progress)
    if title == "Driveway departure" and progress < .375:
        top = 0
    if title == "Back in the driveway" and progress > .80:
        top = 0
    source = Image.fromarray(frame)
    if title == "Female anatomy atlas":
        # The original title sits over a flat background. Remove just its
        # text area to keep the head visible in the full-figure shot.
        source.paste(source.crop((945, 0, 946, 103)).resize((574, 103)), (0, 0))
    half = width / 2
    left, right = center_x - half, center_x + half
    upper, lower = center_y - half, center_y + half

    # Pad only the rows needed when the square framing is taller than the
    # usable part of the source. The scene inside its original bounds is sharp.
    start = min(top, int(np.floor(upper)))
    stop = max(bottom, int(np.ceil(lower)))
    padded = Image.new("RGB", (1280, stop - start))
    padded.paste(source.crop((0, top, 1280, bottom)), (0, top - start))
    if start < top:
        padded.paste(source.crop((0, top, 1280, top + 1)).resize((1280, top - start)))
    if stop > bottom:
        padded.paste(source.crop((0, bottom - 1, 1280, bottom)).resize((1280, stop - bottom)),
                     (0, bottom - start))
    square = padded.transform((SIDE, SIDE), Image.Transform.EXTENT, (left, upper - start, right, lower - start),
                              resample=Image.Resampling.BILINEAR)
    rows = upper + np.arange(SIDE, dtype=np.float32) * width / SIDE
    stretch = np.maximum(top - rows, rows - bottom) * SIDE / width
    if stretch.max() > 0:
        blend = np.clip((stretch + 5) / 24, 0, 1)[:, None, None]
        defocused = np.asarray(square.filter(ImageFilter.GaussianBlur(8)))
        end_colors = np.where(
            (rows < top)[:, None, None],
            np.median(frame[top], axis=0),
            np.median(frame[bottom - 1], axis=0),
        ).astype(np.float32)
        falloff = np.clip(stretch / 31, 0, 1)[:, None, None]
        extension = defocused * (1 - falloff) + end_colors * falloff
        return np.asarray(square) * (1 - blend) + extension * blend
    return np.asarray(square)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("master", type=Path)
    parser.add_argument("output", type=Path)
    default_fonts = Path("/System/Library/Fonts/Supplemental")
    parser.add_argument("--bold", default=str(default_fonts / "Arial Bold.ttf") if default_fonts.exists() else "DejaVuSans-Bold.ttf")
    parser.add_argument("--regular", default=str(default_fonts / "Arial.ttf") if default_fonts.exists() else "DejaVuSans.ttf")
    args = parser.parse_args()

    probe = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", "v:0", "-show_streams", "-show_chapters",
        "-of", "json", str(args.master)
    ]))
    stream = probe["streams"][0]
    if (stream["width"], stream["height"], stream["avg_frame_rate"]) != (1280, 720, "30/1"):
        parser.error("The source framing requires a 1280 × 720 master at 30 fps.")
    chapters = [(float(c["start_time"]), float(c["end_time"]), c["tags"]["title"])
                for c in probe["chapters"]]
    if not chapters:
        parser.error("The master must include chapters.")
    captions = {}
    for title in [c[2] for c in chapters] + ["Crossing the photosphere"]:
        label = render_label(title, (args.bold, args.regular))
        captions[title] = (label[:, :, :3], label[:, :, 3:] / np.float32(255))

    y, x = np.ogrid[:SIDE, :SIDE]
    radius = np.hypot(x + .5 - SIDE / 2, y + .5 - SIDE / 2)
    mask = np.clip((SIDE / 2 - radius) / 1.7, 0, 1)
    vignette = 1 - .19 * np.clip((radius - 162) / 71, 0, 1)**2
    matte = (mask * vignette).astype(np.float32)[:, :, None]
    caption_shade = 1 - .35 * np.exp(-((y.astype(np.float32) - 380) / 49)**2)[:, :, None]

    args.output.parent.mkdir(parents=True, exist_ok=True)
    decoder = subprocess.Popen([
        "ffmpeg", "-v", "error", "-i", str(args.master), "-map", "0:v:0", "-f", "rawvideo",
        "-pix_fmt", "rgb24", "pipe:1"
    ], stdout=subprocess.PIPE)
    frame_bytes = 1280 * 720 * 3
    encoder = subprocess.Popen([
        "ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pixel_format", "rgb24",
        "-video_size", f"{SIDE}x{SIDE}", "-framerate", str(FPS), "-i", "pipe:0", "-i", str(args.master),
        "-map", "0:v:0", "-map", "1:a:0", "-map_chapters", "1", "-map_metadata", "1",
        "-metadata", "title=Nautilus · Circular platform edition",
        "-c:v", "libx264", "-crf", "19", "-preset", "medium", "-pix_fmt", "yuv420p",
        "-vf", "scale=out_color_matrix=bt709", "-colorspace", "bt709",
        "-color_primaries", "bt709", "-color_trc", "bt709",
        "-c:a", "copy", "-movflags", "+faststart", str(args.output)
    ], stdin=subprocess.PIPE)
    chapter = 0
    count = 0
    try:
        while True:
            pixels = decoder.stdout.read(frame_bytes)
            if len(pixels) != frame_bytes:
                break
            frame = np.frombuffer(pixels, dtype=np.uint8).reshape(720, 1280, 3)
            time = count / FPS
            while chapter < len(chapters) - 1 and time + 1e-6 >= chapters[chapter + 1][0]:
                chapter += 1
            start, end, title = chapters[chapter]
            progress = min(1, (time - start) / (end - start))
            frame = reframe(frame, title, progress)
            label_title = "Crossing the photosphere" if title == "Zoom into the Sun" and time - start >= 4.3 else title
            label, alpha = captions[label_title]
            if LABELS.get(label_title, (label_title,))[0]:
                fade = max(0, min(1, (time - start) / .25, (end - time) / .22))
                frame = frame * (1 - (1 - caption_shade) * fade)
                frame = frame * (1 - alpha * fade) + label * alpha * fade
            encoder.stdin.write(np.asarray(frame * matte, dtype=np.uint8).tobytes())
            count += 1
    finally:
        decoder.stdout.close()
        encoder.stdin.close()
    if decoder.wait() or encoder.wait() or count != int(stream["nb_frames"]):
        raise SystemExit(f"Encoding failed after {count} frames.")
    print(f"Rendered {count} frames to {args.output}")


if __name__ == "__main__":
    main()
