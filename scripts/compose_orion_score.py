#!/usr/bin/env python3
"""Synthesize an original stereo ambient score for the one-minute Orion flight."""
import subprocess
import os
import wave
from pathlib import Path

import numpy as np
from scipy.signal import fftconvolve
from scipy.ndimage import gaussian_filter1d

RATE = 48_000
DURATION = 60
ROOT = Path(__file__).resolve().parents[1]
TARGET = os.environ.get("ATLAS_FLIGHT_TARGET", "orion")
DIRECTORY = ROOT / ("artifacts/roman-orion" if TARGET == "orion" else f"artifacts/flythroughs/{TARGET}")
OUTPUT = DIRECTORY / ("orion-score.wav" if TARGET == "orion" else "score.wav")
VIDEO = DIRECTORY / ("orion-flythrough.mp4" if TARGET == "orion" else "flight.mp4")
TRANSPOSE = {"orion": 0, "eagle": 2, "pleiades": 7, "carina": 3, "m13": 5}[TARGET]
FEATURE_RATE = 4
FRAME_SIZE = (96, 54)


def add_note(mix, start, length, note, level, pan, attack, release, bell=False):
    first = round(start * RATE)
    count = min(round(length * RATE), len(mix) - first)
    t = np.arange(count) / RATE
    frequency = 440 * 2 ** ((note + TRANSPOSE - 69) / 12)
    phase = 2 * np.pi * frequency * t
    swell = np.sin(np.pi / 2 * np.clip(t / attack, 0, 1)) ** 2
    swell *= np.sin(np.pi / 2 * np.clip((length - t) / release, 0, 1)) ** 2
    if bell:
        tone = (np.sin(phase + .20 * np.exp(-t / .7) * np.sin(phase * 2.01))
                + .20 * np.sin(phase * 2.76) * np.exp(-t / 1.0)) * np.exp(-t / 2.6)
    else:
        motion = .35 * np.sin(2 * np.pi * .13 * t + note)
        tone = (.68 * np.sin(phase + motion)
                + .22 * np.sin(phase * 1.002 - motion)
                + .12 * np.sin(phase * 2 + motion)
                + .045 * np.sin(phase * 3.001))
    stereo = np.array([np.cos(np.pi * pan / 2), np.sin(np.pi * pan / 2)])
    mix[first:first+count] += (tone * swell * level)[:, None] * stereo


def image_controls():
    width, height = FRAME_SIZE
    raw = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(VIDEO),
        "-vf", f"fps={FEATURE_RATE},scale={width}:{height}:flags=area",
        "-f", "rawvideo", "-pix_fmt", "rgb24", "-",
    ])
    frames = np.frombuffer(raw, dtype=np.uint8).reshape(-1, height, width, 3)
    if len(frames) != FEATURE_RATE * DURATION:
        raise ValueError(f"Expected {FEATURE_RATE * DURATION} image samples, got {len(frames)}")
    # Ignore the video headings and bottom caption. Reject the faint
    # background and near-neutral pixels when measuring the band colors.
    rgb = frames[:, 8:-9, 8:-8].astype(np.float32) / 255
    luma = rgb @ np.array([.2126, .7152, .0722])
    signal = np.clip((luma - .11) / .70, 0, 1)
    glow = signal.mean(axis=(1, 2))
    color = (rgb[..., 2] - rgb[..., 0])
    cyan = (signal * np.maximum(color, 0)).mean(axis=(1, 2))
    amber = (signal * np.maximum(-color, 0)).mean(axis=(1, 2))
    balance = np.clip((cyan - amber) / (cyan + amber + .0005), -1, 1)
    motion = np.abs(np.diff(luma, axis=0, prepend=luma[:1])).mean(axis=(1, 2))

    def control(values):
        smoothed = gaussian_filter1d(values, FEATURE_RATE * .85)
        upper = np.percentile(smoothed, 95)
        return np.clip(smoothed / max(upper, 1e-6), 0, 1)

    return control(glow), gaussian_filter1d(balance, FEATURE_RATE), control(motion)


def main():
    glow, balance, motion = image_controls()
    mix = np.zeros((RATE * DURATION, 2))
    chimes = np.zeros_like(mix)
    # A D-centered progression with upper notes shared between changes.
    chords = [
        (0, 14, (38, 50, 57, 64, 66), .018),
        (9, 13, (35, 47, 54, 61, 66), .023),
        (18, 14, (43, 50, 57, 62, 66), .026),
        (28, 14, (40, 52, 59, 62, 66), .028),
        (37, 15, (42, 50, 57, 64, 69), .034),
        (46, 12, (43, 50, 57, 61, 66), .032),
        (53, 7, (38, 50, 57, 64, 66), .025),
    ]
    for start, length, notes, level in chords:
        for i, note in enumerate(notes):
            add_note(mix, start + .17*i, length - .17*i, note, level,
                     [.5, .24, .75, .36, .66][i], 2.6, 3.4)
    accents = [
        (2.6, 78), (6.6, 81), (10.4, 76), (14.8, 73), (18.5, 78),
        (22.1, 76), (24.8, 81), (28.5, 78), (32.2, 83), (34.7, 81),
        (37.4, 76), (39.3, 78), (41.4, 85), (43.5, 83), (45.8, 81),
        (48.0, 78), (51.2, 85), (54.0, 81), (56.3, 76),
    ]
    for i, (start, note) in enumerate(accents):
        add_note(chimes, start, min(6, DURATION-start), note,
                 .030, .29 if i % 2 else .71,
                 .13, 1.6, bell=True)
    # Smooth the visual control signals before applying them to the audio.
    t = np.arange(len(mix)) / RATE
    image_time = np.arange(len(glow)) / FEATURE_RATE
    brightness = np.interp(t, image_time, glow)
    hue = np.interp(t, image_time, balance)
    movement = np.interp(t, image_time, motion)
    # Cyan brings out the upper register; amber favors the warmer pad.
    mix *= (.70 + .43 * brightness - .12 * hue)[:, None]
    mix += chimes * (.25 + .57 * movement + .18 * hue)[:, None]
    # A quiet stereo reverb with a repeatable, decaying impulse response.
    rng = np.random.default_rng(1083)
    tail = np.arange(round(2.7 * RATE)) / RATE
    for channel in range(2):
        impulse = rng.normal(size=len(tail)) * np.exp(-tail / .46)
        impulse[:round(.03 * RATE)] = 0
        impulse *= .16 / np.linalg.norm(impulse)
        mix[:, channel] += fftconvolve(mix[:, channel], impulse)[:len(mix)]
    mix *= (np.sin(np.pi/2 * np.clip(t / 1.3, 0, 1)) ** 2
            * np.sin(np.pi/2 * np.clip((DURATION-t) / 2.8, 0, 1)) ** 2)[:, None]
    mix *= .58 / np.max(np.abs(mix))
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUTPUT), "wb") as score:
        score.setparams((2, 2, RATE, 0, "NONE", "not compressed"))
        score.writeframes(np.rint(mix * 32767).astype("<i2").tobytes())
    for second in (5, 15, 28, 40, 51, 58):
        index = second * FEATURE_RATE
        print(f"{second:02}s  glow {glow[index]:.2f}  color {balance[index]:+.2f}  motion {motion[index]:.2f}")


if __name__ == "__main__":
    main()
