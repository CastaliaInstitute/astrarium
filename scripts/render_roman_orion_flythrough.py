#!/usr/bin/env python3
"""Render a continuous approach through one registered Roman Orion mosaic."""

import json
from pathlib import Path
import subprocess

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
REGISTRATION = ROOT / "parent-pwa/observations/imported/orion-roman-wfi-first-light.json"
OUTPUT = ROOT / "artifacts/roman-orion/orion-flythrough.mp4"
WIDTH, HEIGHT = 1920, 1080
FPS, INTRO_SECONDS, FLIGHT_SECONDS = 30, 15, 16
SKY = ROOT / "player/app/src/main/assets/sky"
PIXEL_DEG = 240 / (3600 * 1200)
CUTOUT_CENTER = np.array([599.5, 599.5])
FLIGHT_START = np.array([600.0, 635.0])
START_SCALE = 1.70
ORION_CENTER = np.array([83.8134232525, -5.3730811989])
ORION_STARS = np.array([
    [88.793, 7.407], [81.283, 6.350], [83.002, -0.299],
    [84.053, -1.202], [85.190, -1.943], [86.939, -9.670], [78.634, -8.202],
])
ORION_LINES = [(0, 1), (0, 4), (1, 2), (2, 3), (3, 4), (4, 5), (2, 6), (5, 6)]


def project_release(release, atlas_to_release, scale, center):
    screen_center = np.array([WIDTH / 2, HEIGHT / 2])
    screen_to_release = atlas_to_release.copy()
    screen_to_release[:, :2] /= scale
    screen_to_release[:, 2] += atlas_to_release[:, :2] @ center - screen_to_release[:, :2] @ screen_center
    return cv2.warpAffine(release, screen_to_release, (WIDTH, HEIGHT),
                          flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)


def label(frame, title, x, y, scale, color):
    font = cv2.FONT_HERSHEY_DUPLEX
    cv2.putText(frame, title, (x, y), font, scale, (12, 13, 18), 5, cv2.LINE_AA)
    cv2.putText(frame, title, (x, y), font, scale, color, 1, cv2.LINE_AA)


def sky_projection(coords, center, fov):
    ra, dec = np.deg2rad(coords).T
    ra0, dec0 = np.deg2rad(center)
    delta = ra - ra0
    distance = np.sin(dec) * np.sin(dec0) + np.cos(dec) * np.cos(dec0) * np.cos(delta)
    x = np.cos(dec) * np.sin(delta)
    y = np.sin(dec) * np.cos(dec0) - np.cos(dec) * np.sin(dec0) * np.cos(delta)
    focal = WIDTH / (2 * np.tan(np.deg2rad(fov) / 2))
    return np.stack([WIDTH / 2 + focal * x / distance, HEIGHT / 2 - focal * y / distance], axis=1), distance > 0


def load_sky():
    catalog = json.loads((ROOT / "parent-pwa/stars.json").read_text())["stars"]
    stars = np.asarray([row[:4] for row in catalog if len(row) >= 4], dtype=float)
    stars[:, 3] = np.nan_to_num(stars[:, 3])
    stars = stars[(stars[:, 2] < 6.5) & (stars[:, 2] > -5)]
    coords = stars[:, :2].copy()
    coords[:, 0] *= 15
    art = next(row for row in json.loads((SKY / "art.json").read_text()) if row["id"] == "Ori")
    image = cv2.imread(str(SKY / "art" / art["image"]), cv2.IMREAD_UNCHANGED)
    matched = json.loads((ROOT / "artifacts/roman-orion/roman-orion-3d.json").read_text())["stars"]
    roman_coords = np.array([(row["ra"], row["dec"]) for row in matched])
    return coords, stars[:, 2:], np.asarray(art["pts"]), image, roman_coords


def night_sky(time, sky, center, fov):
    coords, stellar, anchors, artwork, roman_coords = sky
    horizon = max(0, 1 - time / 4)
    gradient = np.linspace(0, 1, HEIGHT)[:, None, None]
    twilight = np.asarray([24, 12, 2]) * horizon
    frame = np.broadcast_to(np.uint8([17, 11, 8] + gradient**3 * twilight), (HEIGHT, WIDTH, 3)).copy()

    opacity = float(np.clip((fov - 20) / 22, 0, 1))
    if opacity:
        projected, _ = sky_projection(anchors[:, :2], center, fov)
        matrix = cv2.getAffineTransform(anchors[:, 2:].astype(np.float32), projected.astype(np.float32))
        warped = cv2.warpAffine(artwork, matrix, (WIDTH, HEIGHT))
        alpha = warped[:, :, 3:4].astype(np.float32) / 255 * (0.74 * opacity)
        frame = np.uint8(frame * (1 - alpha) + warped[:, :, :3] * alpha * 1.65)
        points, _ = sky_projection(ORION_STARS, center, fov)
        for a, b in ORION_LINES:
            cv2.line(frame, tuple(points[a].astype(int)), tuple(points[b].astype(int)),
                     tuple(int(c * opacity) for c in (125, 101, 75)), 1, cv2.LINE_AA)

    xy, front = sky_projection(coords, center, fov)
    visible = front & (xy[:, 0] >= 0) & (xy[:, 0] < WIDTH) & (xy[:, 1] >= 0) & (xy[:, 1] < HEIGHT)
    for pos, (mag, bv) in zip(xy[visible], stellar[visible]):
        level = int(np.clip(246 - 34 * mag, 55, 255))
        color = (int(level * (1 - 0.23 * max(0, min(1, bv)))), int(level * 0.94), level)
        cv2.circle(frame, tuple(pos.astype(int)), max(1, round(3.6 - mag * 0.56)), color, -1, cv2.LINE_AA)

    # Show deeper catalog sources as the field narrows, before the mosaic fills it.
    detail = ease((22 - fov) / 13) * (1 - ease((5 - fov) / 3))
    if detail:
        points, front = sky_projection(roman_coords, center, fov)
        visible = front & (points[:, 0] >= 0) & (points[:, 0] < WIDTH) & (points[:, 1] >= 0) & (points[:, 1] < HEIGHT)
        glow = tuple(round(channel * detail) for channel in (158, 197, 224))
        for point in points[visible]:
            cv2.circle(frame, tuple(point.astype(int)), 1, glow, -1, cv2.LINE_AA)

    if horizon:
        x = np.linspace(0, 1, 120)
        ground = HEIGHT - 130 * horizon + 18 * horizon * np.sin(15 * x) + 11 * horizon * np.sin(35 * x)
        profile = np.stack([x * (WIDTH - 1), ground], axis=1).astype(np.int32)
        outline = np.vstack([profile, [[WIDTH - 1, HEIGHT], [0, HEIGHT]]])
        cv2.fillPoly(frame, [outline], (3, 4, 6), cv2.LINE_AA)

    if fov > 7:
        label(frame, "EARTH NIGHT SKY  /  ORION", 74, 88, 1.06, (246, 239, 226))
        target, _ = sky_projection(ORION_CENTER[None, :], center, fov)
        tx, ty = target[0].astype(int)
        cv2.circle(frame, (tx, ty), 10, (195, 190, 115), 1, cv2.LINE_AA)
        label(frame, "Orion Nebula", tx + 20, ty + 8, 0.65, (221, 218, 182))
    return frame


def flight_frame(release, registration, t):
    travel = ease(t)
    center = FLIGHT_START + np.array([86, 235]) * travel
    scale = START_SCALE * 3.6 ** travel
    frame = project_release(release, registration, scale, center)
    label(frame, "ROMAN WFI  /  ORION NEBULA", 74, 88, 1.06, (246, 239, 226))
    return frame


def ease(value):
    t = float(np.clip(value, 0, 1))
    return t * t * (3 - 2 * t)


def load_release():
    metadata = json.loads(REGISTRATION.read_text())
    path = ROOT / "data/roman-orion-images/nasa-orion-release.jpg"
    Image.MAX_IMAGE_PIXELS = 230_000_000
    with Image.open(path) as image:
        observed_size = np.array(image.size)
        release = cv2.cvtColor(np.asarray(image.convert("RGB")), cv2.COLOR_RGB2BGR)
    matrix = np.array(metadata["registration"]["atlas_to_release"])
    scale = observed_size / np.array(metadata["release_input_dimensions"])
    if not np.allclose(scale, 2, atol=0.001):
        raise ValueError("NASA mosaic dimensions do not match the recorded registration")
    matrix *= scale[:, None]
    matrix[:, 2] += (scale - 1) / 2
    return release, matrix


def approach_frame(time, sky, release, atlas_to_release):
    end_fov = np.rad2deg(2 * np.arctan(np.deg2rad(PIXEL_DEG) * WIDTH / (2 * START_SCALE)))
    travel = ease((time - 1.8) / (INTRO_SECONDS - 1.8))
    fov = 68 * (end_fov / 68) ** travel
    aim = ease((time - 1.4) / 5.8)
    offset = (FLIGHT_START - CUTOUT_CENTER) * ease((0.5 - fov) / (0.5 - end_fov))
    delta = offset * PIXEL_DEG / [np.cos(np.deg2rad(ORION_CENTER[1])), -1]
    center = np.array([84, 3]) * (1 - aim) + (ORION_CENTER + delta) * aim
    if fov > 0.8:
        frame = night_sky(time, sky, center, fov)
    else:
        frame = np.zeros((HEIGHT, WIDTH, 3), np.uint8)
    mosaic_weight = ease((21 - fov) / 17)
    if not mosaic_weight:
        return frame

    # Use the same camera and angular pixel scale for the chart, mosaic and cutout.
    apparent_center = sky_projection(ORION_CENTER[None, :], center, fov)[0][0]
    scale = WIDTH * np.deg2rad(PIXEL_DEG) / (2 * np.tan(np.deg2rad(fov) / 2))
    projected_center = CUTOUT_CENTER + (np.array([WIDTH / 2, HEIGHT / 2]) - apparent_center) / scale
    if time >= INTRO_SECONDS:
        projected_center = FLIGHT_START
    mosaic = project_release(release, atlas_to_release, scale, projected_center)
    if fov > 0.8:
        alpha = (np.clip(mosaic.max(axis=2) / 18, 0, 1) * mosaic_weight).astype(np.float32)[..., None]
        frame = np.uint8(frame * (1 - alpha) + mosaic * alpha)
    else:
        frame = mosaic

    if fov <= 7:
        label(frame, "ROMAN WFI  /  ORION NEBULA", 74, 88, 1.06, (246, 239, 226))
    return frame


def main():
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    temporary = OUTPUT.with_suffix(".part.mp4")
    command = [
        "ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24",
        "-s", f"{WIDTH}x{HEIGHT}", "-r", str(FPS), "-i", "-", "-an",
        "-c:v", "libx264", "-preset", "fast", "-crf", "17", "-pix_fmt", "yuv420p",
        "-movflags", "+faststart", str(temporary),
    ]
    try:
        with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
            sky = load_sky()
            release, registration = load_release()
            for index in range(FPS * INTRO_SECONDS):
                time = index / (FPS * INTRO_SECONDS - 1) * INTRO_SECONDS
                frame = approach_frame(time, sky, release, registration)
                encoder.stdin.write(frame.tobytes())
            for index in range(FPS * FLIGHT_SECONDS):
                frame = flight_frame(release, registration, index / (FPS * FLIGHT_SECONDS - 1))
                encoder.stdin.write(frame.tobytes())
            encoder.stdin.close()
            if encoder.wait() != 0:
                raise RuntimeError("FFmpeg could not encode the flythrough")
        temporary.replace(OUTPUT)
    finally:
        temporary.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
