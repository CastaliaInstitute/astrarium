"""Check the delivered film, cue boundaries, chapter order and response intervals."""

import json, subprocess, re, sys
from collections import Counter
from pathlib import Path

D = Path("/tmp/lula/paper/studio")
movie = Path(sys.argv[1])


def run(*args):
    return subprocess.check_output(args)


info = json.loads(
    run(
        "ffprobe",
        "-v",
        "error",
        "-show_streams",
        "-show_chapters",
        "-of",
        "json",
        str(movie),
    )
)
video, audio, subs = info["streams"][:3]
assert int(video["nb_frames"]) == 1430 * 24 and video["r_frame_rate"] == "24/1"
assert abs(float(video["duration"]) - float(audio["duration"])) < 0.05
assert audio["channels"] == 2 and subs["codec_name"] == "mov_text"
chapters = info["chapters"]
assert len(chapters) == 18 and float(chapters[-1]["end_time"]) == 1430
assert all(a["end"] == b["start"] for a, b in zip(chapters, chapters[1:]))


def timestamps(text):
    def ms(x):
        h, m, s, t = map(int, re.split("[:,]", x))
        return t + 1000 * (3600 * h + m * 60 + s)

    return [
        (ms(a), ms(b))
        for a, b in re.findall(
            r"(\d\d:\d\d:\d\d,\d{3}) --> (\d\d:\d\d:\d\d,\d{3})", text
        )
    ]


srt = run(
    "ffmpeg", "-v", "error", "-i", str(movie), "-map", "0:s:0", "-f", "srt", "-"
).decode()
reference = Path(sys.argv[2]) if len(sys.argv) > 2 else D / "long.srt"
assert len(timestamps(srt)) == {"episode.srt":266, "revised.srt":270}.get(reference.name,254)
assert timestamps(srt) == timestamps(reference.read_text())
assert all(a[1] <= b[0] for a, b in zip(timestamps(srt), timestamps(srt)[1:]))
assert not re.search(r"\b(Pip|Bruno)\b", srt)
shots = json.loads((D / "shots.json").read_text())
counts = Counter(s["seconds"] for s in shots)
assert sum(s["seconds"] for s in shots) == 1212 and len(counts) > 4
assert all(len(s["faces"]) == 24 * s["seconds"] for s in shots)
for s in shots:
    if s["move"] == "guess":
        assert s["answer"] - s["cueAt"] > 7
        assert s["seconds"] >= 14
print(
    movie,
    counts,
    "verified",
    len(chapters),
    "chapters,",
    len(timestamps(srt)),
    "captions",
)
print("Full audio and video decode")
subprocess.run(
    [
        "ffmpeg",
        "-xerror",
        "-v",
        "error",
        "-i",
        str(movie),
        "-map",
        "0:v",
        "-map",
        "0:a",
        "-f",
        "null",
        "-",
    ],
    check=True,
)
