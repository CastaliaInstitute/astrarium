"""Fit Android speech clips to the episode, retaining all non-dialogue streams."""

from pathlib import Path
import argparse, subprocess as sp, wave, json, numpy as np

p = argparse.ArgumentParser()
p.add_argument("clips", type=Path)
p.add_argument("--output", type=Path, default=Path("artifacts/videos/voices"))
p.add_argument("--bed", type=Path, default=Path("/tmp/lula/paper/studio/bed.wav"))
p.add_argument(
    "--video", type=Path, default=Path("artifacts/videos/puppets-xibalba.mp4")
)
p.add_argument("--piper", action="store_true")
p.add_argument("--launch", type=Path, help="Approved six-line launch audition WAV")
a = p.parse_args()
D = a.output
rows = json.loads((D / "lines.json").read_text())
R = 24000
track = np.zeros(1430 * R, dtype="f4")
report = []


def fit(v, n):
    if len(v) <= n:
        return v
    result = sp.check_output(
        [
            "sox",
            "-t",
            "f32",
            "-r",
            "24000",
            "-c",
            "1",
            "-",
            "-t",
            "f32",
            "-",
            "tempo",
            "-s",
            str(len(v) / n),
        ],
        input=v.astype("f4").tobytes(),
    )
    return np.frombuffer(result, dtype="f4").copy()[:n]


for num, start, end, role, text in rows:
    f = a.clips / f"{num:03d}.wav"
    with wave.open(str(f)) as w:
        if (w.getframerate(), w.getnchannels(), w.getsampwidth()) == (R, 1, 2):
            v = (
                np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype("f4")
                / 32768
            )
        else:
            v = np.frombuffer(
                sp.check_output(
                    ["sox", str(f), "-r", "24000", "-c", "1", "-t", "f32", "-"]
                ),
                dtype="f4",
            )
    voiced = np.flatnonzero(abs(v) > 0.004)
    assert len(voiced) > 80, num
    v = v[max(0, voiced[0] - 600) : voiced[-1] + 1100]
    # Use verified rests around short prompts, preserving the starts of music and taps.
    if num == 194:
        start -= 230
    end += {35: 400, 132: 300, 238: 245, 34: 170, 192: 160, 44: 130, 29: 175}.get(
        num, 0
    )
    if a.piper:
        # Use the quiet tails of these shots before compressing the VCTK delivery.
        end += {53: 510, 244: 350, 87: 420, 35: 450, 166: 255, 80: 350,
                186: 320, 148: 190}.get(num, 0)
    n = (end - start) * 24
    report.append((len(v) / n, num, text))
    v = fit(v, n)
    if role == "Mimo":
        v = (
            v * (0.89 + 0.11 * np.cos(2 * np.pi * 39 * np.arange(len(v)) / R))
            + 0.09 * np.pad(v, (254, 0))[: len(v)]
        )
    v = v * min(0.79 / max(abs(v)), 0.116 / np.sqrt(np.mean(v * v)))
    fade = np.linspace(0, 1, min(160, len(v) // 3))
    v[: len(fade)] *= fade
    v[-len(fade) :] *= fade[::-1]
    j = start * 24
    assert not np.any(track[j : j + len(v)])
    track[j : j + len(v)] = v
print("Max compression", sorted(report, reverse=True)[:8], flush=True)
assert len(rows) == 254
if a.launch:
    # Keep the approved takes intact, removing only the audition's 480 ms gaps.
    with wave.open(str(a.launch)) as wav:
        assert (wav.getframerate(), wav.getnchannels(), wav.getsampwidth()) == (R, 1, 2)
        takes = np.frombuffer(wav.readframes(wav.getnframes()), "<i2")
    active = np.flatnonzero(takes)
    cuts = active[:-1][np.diff(active) >= int(.48 * R)] + 1
    assert len(cuts) == 5
    for num, clip in zip((35, 38, 40, 41, 46, 48), np.split(takes, cuts)):
        clip = np.trim_zeros(clip)
        start = rows[num-1][1] * 24
        stop = max(start + len(clip), (rows[num-1][2] + (850 if num == 35 else 0)) * 24)
        assert stop < rows[num][1] * 24
        track[start:stop] = 0
        track[start:start+len(clip)] = clip.astype("f4") / 32000
with wave.open(str(D / "dialogue.wav"), "wb") as w:
    w.setparams((1, 2, R, 0, "NONE", ""))
    w.writeframes((track * 32000).astype("<i2").tobytes())
sp.run(
    [
        "ffmpeg",
        "-v",
        "error",
        "-y",
        "-i",
        str(a.video),
        "-i",
        str(a.bed),
        "-i",
        str(D / "dialogue.wav"),
        "-filter_complex",
        "[2:a]highpass=f=72,acompressor=threshold=0.17:ratio=2:makeup=1.23,pan=stereo|c0=c0|c1=c0[dialogue];[1:a][dialogue]amix=inputs=2:duration=first:normalize=0,volume=1.13,aresample=48000,alimiter=limit=0.72:level=0:latency=1,atrim=duration=1430[full]",
        "-map",
        "0:v",
        "-map",
        "[full]",
        "-map",
        "0:s",
        "-map_chapters",
        "0",
        "-c:v",
        "copy",
        "-c:s",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "80k",
        "-metadata:s:a:0",
        "language=eng",
        "-movflags",
        "+faststart",
        str(D / "Nautilus-UK.mp4"),
    ],
    check=True,
)
