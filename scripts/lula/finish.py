"""Assemble the 24 fps render and mix quiet stereo effects below the speech."""

from pathlib import Path
import sys
bed = "--bed" in sys.argv
import json, io, wave, subprocess as sp, numpy as np
from PIL import Image

D = Path("/tmp/lula/paper/dance")
R = 24000
with wave.open(str(D / "speech.wav")) as f:
    speech = (
        np.frombuffer(f.readframes(f.getnframes()), dtype="<i2").astype(float) / 32768
    )
assert len(speech) == 218 * R
mix = np.column_stack((speech, speech))
if bed: mix.fill(0)
rng = np.random.default_rng(317)


def noise(t, d, v, w, pan=0, attack=0.015, flutter=0):
    n = round(d * R)
    x = np.arange(n) / R
    z = np.interp(np.arange(n), np.arange(0, n, w), rng.normal(size=(n + w - 1) // w))
    z *= (
        v
        * np.minimum(x / attack, 1)
        * np.exp(-3 * x / d)
        * (0.77 + 0.23 * np.cos(2 * np.pi * x * flutter))
    )
    for shift, gain in [(0, 1), (0.145, 0.17 if 78 < t < 130 else 0.06)]:
        j = round((t + shift) * R)
        for k in [0, 1]:
            a = mix[j : j + n, k]
            a += gain * z[: len(a)] * (1 + (2 * k - 1) * pan)


for i in range(218):
    for side in [-0.6, 0.6]:
        noise(i, 4, 0.009, 90, side, 0.8)
        if i < 36 or 51 < i < 78 or 178 < i < 189 or i > 203:
            noise(i, 3, 0.0045, 12, side, 0.6)
    if 34 <= i < 55 or 189 <= i < 207:
        noise(i, 4, 0.024, 166, 0, 0.62)
for start, end in [(23.8, 34), (79, 85), (186, 192)]:
    for t in np.arange(start, end, 0.51):
        noise(t, 0.24, 0.043, 47, rng.uniform(-0.28, 0.28))
        noise(t, 0.13, 0.014, 7)
for t in [37.5, 41, 50, 191.9, 200]:
    noise(t, 4, 0.036, 41, 0, 1.2)
for t in [14.2, 20, 91.2, 97, 116.3, 123.7, 132, 162.4, 166.2]:
    noise(t, 1.6, 0.022, 12, 0.14, 0.26, 13)
for t in [63.1, 65.0, 66.7, 67.7, 68.7, 69.7]:
    noise(t, 0.23, 0.12, 62, 0.05)
    noise(t, 0.1, 0.044, 8)
for t in [123.5, 130.4, 136.8, 169]:
    noise(t, 1.6, 0.024, 10, attack=0.4)
sp.run(["node", "scripts/lula/score.mjs"], check=True)


def play(t, name, pan=0):
    pcm = name in ("ship", "finn")
    a = np.fromfile(D / (name + ".raw"), dtype="<i2" if pcm else "<f4").astype(float)
    a *= {"aleia":.15,"lula":.115,"mimo":.15,"ball":.24,"door":.18}.get(name,.235) / max(abs(a))
    j = round(t * R)
    assert not np.any(speech[j : j + len(a)]), (t, name)
    mix[j : j + len(a)] += a[:, None] * np.array([1 - pan, 1 + pan])


for name,times in json.loads(Path("scripts/lula/phrases.json").read_text()).items():
    for t in times:
        play(t,name)
play(108.65, "finn", -0.23)
play(113.35, "ship", 0.23)
mix[:R] *= np.linspace(0, 1, R)[:, None]
mix[-R:] *= np.linspace(1, 0, R)[:, None]
assert abs(mix).max() < 1
with wave.open(str(D / ("bed.wav" if bed else "sound.wav")), "wb") as f:
    f.setparams((2, 2, R, 0, "NONE", ""))
    f.writeframes((mix * 32767).astype("<i2").tobytes())
if bed or "audio" in sys.argv: raise SystemExit
frames = []
for key, start, stop in [
    ("h", 0, 8),
    ("a", 8, 23),
    ("h", 23, 42),
    ("m", 0, 36),
    ("g", 0, 8),
    ("a", 86, 186),
    ("m", 36, 49),
    ("h", 151, 160),
    ("a", 208, 218),
]:
    frames.extend(
        (D.parent if key == "g" else D) / f"{key}{10000+i}.jpg"
        for i in range(start * 24, stop * 24)
    )
assert len(frames) == 5232 and all(f.exists() for f in frames)
out = Path("artifacts/videos/puppets-xibalba.mp4")
p = sp.Popen(
    stdin=sp.PIPE,
    args=[
        "ffmpeg",
        "-loglevel",
        "error",
        "-y",
        "-f",
        "image2pipe",
        "-framerate",
        "24",
        "-vcodec",
        "mjpeg",
        "-i",
        "-",
        "-i",
        str(D / "sound.wav"),
        "-i",
        str(D / "captions.srt"),
        "-map",
        "0:v",
        "-map",
        "1:a",
        "-map",
        "2:s",
        "-c:v",
        "libx264",
        "-threads",
        "6",
        "-preset",
        "fast",
        "-crf",
        "20",
        "-maxrate",
        "3700k",
        "-bufsize",
        "7400k",
        "-pix_fmt",
        "yuv420p",
        "-g",
        "48",
        "-af",
        "acompressor=threshold=0.14:ratio=2:makeup=1.3,loudnorm=I=-17:TP=-2:LRA=8,aresample=48000,atrim=duration=218",
        "-c:a",
        "aac",
        "-b:a",
        "144k",
        "-c:s",
        "mov_text",
        "-metadata:s:s:0",
        "language=eng",
        "-metadata:s:a:0",
        "language=eng",
        "-metadata",
        "title=Lula’s Shadow Dance | A Nautilus Adventure",
        "-metadata",
        "comment=Mozart K. 265 theme, Breitkopf & Härtel 1878. Adapted for synthetic wooden bars and voices.",
        "-movflags",
        "+faststart",
        str(out),
    ],
)
for i, path in enumerate(frames):
    n = next(
        (
            k * 24
            for k in [
                8,
                23,
                42,
                49,
                55,
                62,
                70,
                74,
                78,
                86,
                100,
                137,
                178,
                186,
                193,
                199,
                208,
            ]
            if 0 <= i - 24 * k < 10
        ),
        0,
    )
    if n or i < 16 or i > 5200:
        im = Image.open(path).convert("RGB")
        if n:
            im = Image.blend(
                Image.open(frames[n - 1]).convert("RGB"), im, (i - n + 1) / 11
            )
        else:
            im = Image.blend(
                Image.new("RGB", im.size, "#141424"),
                im,
                min(1, i / 16, (5231 - i) / 30),
            )
        buf = io.BytesIO()
        im.save(buf, "JPEG", quality=95)
        p.stdin.write(buf.getvalue())
    else:
        p.stdin.write(path.read_bytes())
p.stdin.close()
assert p.wait() == 0
