"""Render a chaptered master and a size-limited copy for the Pages site."""

from pathlib import Path
import os, json, subprocess as sp, time, io
from PIL import Image

D = Path(os.environ.get("LULA_RENDER_ROOT", "/tmp/lula/paper")) / "studio"
A = D.parent / "dance"
O = Path(os.environ.get("LULA_OUTPUT", "artifacts/videos"))
O.mkdir(exist_ok=True, parents=True)
soundtrack = os.environ.get("LULA_SOUNDTRACK")
shots = json.loads((D / "shots.json").read_text())
src = []
for k, a, b in [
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
    src.extend(
        (A.parent if k == "g" else A) / f"{k}{10000+i}.jpg"
        for i in range(24 * a, 24 * b)
    )
seq = []
cuts = set()
for t in range(218):
    for idx, shot in enumerate(shots):
        if shot["at"] != t:
            continue
        cuts.add(len(seq))
        seq.extend(
            (D / "shadows" if idx < 6 or idx == 95 else D) / f"v{100000+idx*600+f}.jpg"
            for f in range(24 * shot["seconds"])
        )
        cuts.add(len(seq))
    if t in (8, 23, 42, 49, 55, 62, 70, 74, 78, 86, 100, 137, 178, 186, 193, 199, 208):
        cuts.add(len(seq))
    seq.extend(src[t * 24 : (t + 1) * 24])
assert len(seq) == 34320
out = O / "Lula-Drum-Launch-HD.mp4"
master = [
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
    str(D / "master.wav"),
    "-i",
    str(D / "long.srt"),
    "-f",
    "ffmetadata",
    "-i",
    str(D / "chapters"),
    "-map",
    "0:v",
    "-map",
    "1:a",
    "-map",
    "2:s",
    "-map_chapters",
    "3",
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-threads",
    "5",
    "-crf",
    "18",
    "-pix_fmt",
    "yuv420p",
    "-g",
    "72",
    "-af",
    "acompressor=threshold=0.14:ratio=2:makeup=1.3,loudnorm=I=-17:TP=-2:LRA=8,aresample=48000,atrim=duration=1430",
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
    "title=Lula’s Shadow Dance | Shadow Puppet Edition",
    "-metadata",
    "comment=W. A. Mozart, K. 265, theme. Adapted from Breitkopf & Härtel 1878 for synthesized voices and instruments.",
    "-movflags",
    "+faststart",
    str(out),
]
if soundtrack:
    # Keep the current episode's audio, subtitles and chapter boundaries bit-for-bit.
    master = master[:master.index("-", master.index("-i"))+1] + [
        "-i", soundtrack, "-map", "0:v", "-map", "1:a", "-map", "1:s",
        "-map_chapters", "1", "-map_metadata", "1", "-c:v", "libx264",
        "-preset", "veryfast", "-threads", "5", "-crf", "18", "-pix_fmt",
        "yuv420p", "-g", "72", "-c:a", "copy", "-c:s", "copy", "-movflags",
        "+faststart", str(out)]
if not (D / "drums-encoded").exists():
    p = sp.Popen(master, stdin=sp.PIPE)
    start = -100
    for i, f in enumerate(seq):
        if f.name.startswith("v") and (int(f.stem[1:]) - 100000) % 600 == 0:
            idx = (int(f.stem[1:]) - 100000) // 600
            print(idx, flush=True)
            while not (f.parent / f"{idx}.done").exists():
                time.sleep(3)
        if soundtrack and f.name[0] in "ham":
            name = {"h":"home","a":"actors","m":"travel"}[f.name[0]]
            while not (D.parent / (name + ".ok")).exists():
                time.sleep(2)
        if i in cuts:
            # A dissolve makes the hull look translucent when switching cameras.
            start = -100 if 170*24 <= i <= 264*24 else i
        if i < 18 or i > 34284 or i - start < 8:
            im = Image.open(f).convert("RGB")
            if i - start < 8:
                im = Image.blend(
                    Image.open(seq[start - 1]).convert("RGB"), im, (i - start + 1) / 9
                )
            else:
                im = Image.blend(
                    Image.new("RGB", im.size, "#141424"),
                    im,
                    min(1, i / 18, (34319 - i) / 36),
                )
            buf = io.BytesIO()
            im.save(buf, "JPEG", quality=95)
            p.stdin.write(buf.getvalue())
        else:
            p.stdin.write(f.read_bytes())
    p.stdin.close()
    assert p.wait() == 0
    (D / "drums-encoded").touch()
for n in [1, 2]:
    cmd = [
        "ffmpeg",
        "-y",
        "-loglevel",
        "error",
        "-i",
        str(out),
        "-map",
        "0:v",
        "-vf",
        "scale=960:540:flags=lanczos",
        "-c:v",
        "libx264",
        "-threads",
        "7",
        "-preset",
        "fast",
        "-b:v",
        "457k",
        "-g",
        "96",
        "-pass",
        str(n),
        "-passlogfile",
        str(D / "pages"),
    ]
    cmd += (
        ["-an", "-f", "null", "/dev/null"]
        if n == 1
        else [
            "-map",
            "0:a",
            "-map",
            "0:s",
            "-c:a",
            "aac",
            "-b:a",
            "80k",
            "-c:s",
            "copy",
            "-movflags",
            "+faststart",
            str(O / "puppets-xibalba.mp4"),
        ]
    )
    if soundtrack and n == 2:
        cmd[cmd.index("-c:a"):cmd.index("-c:s")] = ["-c:a", "copy"]
    print("pass", n, flush=True)
    sp.run(cmd, check=True)
