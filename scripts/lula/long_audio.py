import subprocess as sp, numpy as np, wave, json, hashlib
from pathlib import Path
import sys
bed = "--bed" in sys.argv
from concurrent.futures import ThreadPoolExecutor

D = Path("/tmp/lula/paper/studio")
D.mkdir(exist_ok=True)
A = D.parent / "dance"
R = 24000
shots = []
for line in Path("scripts/lula/story.txt").read_text().splitlines():
    if line.startswith("#"):
        _, at, place, *title = line.split()
        continue
    first, action, last = line.split("|")
    move, cue = action.split()
    shots.append(
        dict(
            at=int(at),
            place=place,
            title=" ".join(title[1:]),
            move=move,
            cue=cue,
            first=first,
            last=last,
        )
    )


def voice(line):
    who = line[0]
    words = line[2:]
    rate, pitch = {"p": (155, 220), "b": (149, 338), "m": (161, 85)}[who]
    f = D / (hashlib.sha1(line.encode()).hexdigest() + ".aiff")
    if not f.exists():
        sp.run(
            [
                "say",
                "-v",
                "Daniel",
                "-r",
                str(rate),
                "-o",
                str(f),
                words.replace("Aleia", "Ah lay ah"),
            ],
            check=True,
        )
    a = np.frombuffer(
        sp.check_output(
            [
                "sox",
                str(f),
                "-t",
                "f32",
                "-r",
                "24000",
                "-c",
                "1",
                "-",
                "pitch",
                str(pitch),
                "highpass",
                "80",
            ]
        ),
        dtype="<f4",
    )
    if who == "m":
        a = a * (
            0.8 + 0.2 * np.sin(np.arange(len(a)) * 2 * np.pi * 45 / R)
        ) + 0.18 * np.roll(a, 330)
    nz = np.flatnonzero(abs(a) > 0.003)
    a = a[max(0, nz[0] - 800) : nz[-1] + 1300]
    return a * 0.69 / max(abs(a))


with ThreadPoolExecutor(5) as pool:
    voices = list(pool.map(voice, [s[k] for s in shots for k in ["first", "last"]]))
with wave.open(str(A / ("bed.wav" if bed else "sound.wav"))) as f:
    orig = np.frombuffer(f.readframes(f.getnframes()), "<i2").reshape(-1, 2)
music = np.fromfile(A.joinpath("a.raw"), "<f4")
captions = []
chapters = []
last = 0
duration = 0
out = wave.open(str(D / ("bed.wav" if bed else "master.wav")), "wb")
out.setparams((2, 2, R, 0, "NONE", ""))


def insert(t):
    global duration, last
    if t <= last:
        return
    data = orig[last * R : t * R].copy()
    fade = np.linspace(0, 1, 2400)[:, None]
    data[:2400] = (data[:2400] * fade).astype("i2")
    data[-2400:] = (data[-2400:] * fade[::-1]).astype("i2")
    out.writeframes(data.tobytes())
    duration += t - last
    last = t


# Allocate by dramatic purpose. Gesture turns have room for a second phrase.
from itertools import cycle

extended = {0, 14, 16, 18, 22, 25, 33, 38, 45, 55, 58, 74, 80, 85, 86, 88}
for i, s in enumerate(shots):
    m = s["move"]
    secs0 = (
        16
        if i in extended
        else (
            15
            if m in ["guess", "listen", "still", "freeze"]
            else (
                13
                if m in ["echo", "bounce", "seek", "solo", "grow", "shrink"]
                else 12 if s["cue"] in ["a", "b", "c"] else 9 + i % 3
            )
        )
    )
    s["seconds"] = secs0
target = 1212
for i in cycle([(i * 37) % 101 for i in range(101)]):
    delta = target - sum(x["seconds"] for x in shots)
    if delta == 0:
        break
    s = shots[i]
    if (
        i not in extended
        and s["seconds"] >= (12 if s["cue"] in ["a", "b", "c"] else 10)
        and s["move"] not in ["guess", "echo", "listen", "bounce"]
    ):
        s["seconds"] += 1 if delta > 0 else -1
launch=json.loads(Path("scripts/lula/launch.json").read_text())
for i, s in enumerate(shots):
    insert(s["at"])
    if not chapters or chapters[-1][1] != s["title"]:
        chapters.append((duration, s["title"]))
    length = s["seconds"]
    arr = np.zeros((R * length, 2))
    start0 = [0.25, 0.6, 0.32, 0.18][i % 4]
    cueAt = max(3.1, min(3.9, start0 + len(voices[2 * i]) / R + 0.42))
    if s["move"] in [
        "bounce",
        "echo",
        "tap",
        "pat",
        "steps",
        "march",
        "feet",
        "toss",
        "leaf",
    ]:
        cueAt = 4
    answer = length - max(2.68, len(voices[2 * i + 1]) / R + 0.54)
    if s["cue"] in ["a", "b", "c"]:
        answer = max(answer, cueAt + 4.04)
    if 12<=i<=17:
        step=launch[i-12]
        assert duration==step["start"]
        s['hits']=step['hits']
        if i in [14,16]:cueAt=5.01
        if i==17:cueAt=4.74
    s.update(seconds=length, answer=answer, cueAt=cueAt)
    assert answer + len(voices[2 * i + 1]) / R < length, (i, answer, length)

    mouth = np.zeros((length * 24, 3))
    for k, start in enumerate([start0, answer]):
        a = voices[2 * i + k]
        line = s[["first", "last"][k]]
        speaker = "pmb".index(line[0])
        if len(a) > 3.4 * R:
            a = np.interp(
                np.linspace(0, len(a) - 1, int(3.4 * R)), np.arange(len(a)), a
            )
        pos = int(start * R)
        if not bed: arr[pos : pos + len(a)] += a[:, None]
        captions.append(
            (
                duration + start,
                duration + start + max(0.95, len(a) / R),
                ["Finn", "Mimo", "Aleia"][speaker] + ": " + line[2:],
            )
        )
        for n in range(0, len(a), 1000):
            mouth[(pos + n) // 1000, speaker] = min(
                1, np.mean(abs(a[n : n + 1000])) * 14
            )
    s["faces"] = mouth.round(2).tolist()
    cue = s["cue"]
    if cue != "-" and i!=13:
        if cue == "c":
            data = sp.check_output(
                [
                    "node",
                    "--input-type=module",
                    "-e",
                    "import {vocal} from './parent-pwa/crew-singing.mjs';process.stdout.write(Buffer.from(vocal(24000,'crew',2).buffer))",
                ]
            )
            a = np.frombuffer(data, "<f4").astype(float)
        else:
            a = np.fromfile(
                A / (cue + ".raw"), "<i2" if cue in ["ship", "finn"] else "<f4"
            ).astype(float)
        a *= 0.19 / max(abs(a))
        for u in (
            [4, 6.23]
            if s["move"] == "echo"
            else [4, 5.48, 6.96] if cue == "ball" and s["move"] == "bounce" else [cueAt]
        ):
            n = int(R * u)
            assert not np.any(arr[n : n + len(a)]), (i, u, answer)
            arr[n : n + len(a)] += a[:, None] * (
                1 if u == 4 or s["move"] != "echo" else 0.53
            )
    if s["move"] == "guess":
        repeat = int((answer - 3.2 - len(a) / R) * R)
        assert not np.any(arr[repeat : repeat + len(a)])
        arr[repeat : repeat + len(a)] += a[:, None] * 0.91
    if i in extended:
        # Answer Mozart's first four bars with bars 5–8 or repeat the written middle strain.
        part = {"a": "b", "b": "a", "c": "c", "aleia": "aleia"}.get(cue, cue)
        if part == "c":
            reply = a
        else:
            reply = np.fromfile(A / (part + ".raw"), "<f4").astype(float)
        reply = reply * 0.18 / max(abs(reply))
        n = int(R * (cueAt + 4.14))
        assert not np.any(arr[n : n + len(reply)])
        arr[n : n + len(reply)] += reply[:, None]
    rng = np.random.default_rng(i)

    def fx(when, dur, amp, width, pan=0, flutter=0):
        count = min(int(dur * R), int((length - when) * R))
        if count <= 0:
            return
        dur = count / R
        x = np.arange(count) / R
        y = np.interp(
            np.arange(count),
            np.arange(0, count, width),
            rng.normal(size=(count + width - 1) // width),
        )
        env = np.sin(np.pi * x / dur) ** 0.65
        y *= amp * env * (0.72 + 0.28 * np.cos(2 * np.pi * x * flutter))
        arr[int(when * R) : int(when * R) + count] += y[:, None] * np.array(
            [1 - pan, 1 + pan]
        )

    if s["place"] == "Sky" or s["place"] == "Yard":
        fx(0.1, 11.8, 0.019, 162, 0.13)
        fx(2.15, 5, 0.013, 46, -0.25)
    if s["place"] == "Pool":
        fx(0.3, 10, 0.011, 15, -0.25, 1)
        if s["move"] in ["leaf", "ripple", "ring"]:
            fx(5.96, 0.41, 0.048, 18)
    if s["move"] in [
        "fly",
        "seek",
        "orbit",
        "hide",
        "wings",
        "tiny",
        "big",
        "grow",
        "shrink",
        "open",
    ]:
        fx(2.91, 1.3, 0.018, 10, -0.4, 15)
        fx(7.58, 1.42, 0.019, 12, 0.4, 17)
    if s["move"] in ["spread", "stretch", "lift", "rollout"]:
        fx(3.4, 3.67, 0.023, 14, 0.27)
    if s["move"] in ["steps", "march", "feet"]:
        for k in range(7):
            fx(4 + 0.455 * k, 0.12, 0.042, 56, 0.26 * (-1) ** k)
    for number,instant in enumerate(s.get('hits',[])):
        pos=round(instant*R)
        x=np.arange(int(.32*R))/R
        thump=np.sin(2*np.pi*(73*x+1.9*(1-np.exp(-36*x))))*np.exp(-17*x)*np.minimum(x*600,1)
        thump+=rng.normal(0,.16,len(x))*np.exp(-61*x)
        thump*=np.minimum(1,(.32-x)*55)
        arr[pos:pos+len(x)]+=.34*thump[:,None]
        fx(instant,.085,.072,12,(-1)**number*.14)
    if s["move"] == "bounce":
        for at in [4, 5.48, 6.96]:
            fx(at, 0.092, 0.05, 55)
    if s["place"] == "Passage":
        arr[4100:74000] += arr[:69900].copy() * 0.12
    for side in range(2):
        amb = np.interp(
            np.arange(R * length),
            np.arange(0, R * length, 90),
            rng.normal(0, 0.006, (R * length + 89) // 90),
        )
        arr[:, side] += amb * np.minimum(
            1, np.sin(np.linspace(0, np.pi, R * length)) * 6
        )
    out.writeframes((arr * 32000).astype("<i2").tobytes())
    duration += length
insert(218)
out.close()
assert duration == 1430
if bed: raise SystemExit
(D / "shots.json").write_text(json.dumps(shots))


def tm(t):
    ms = round(t * 1000)
    return f"00:{ms//60000:02d}:{ms//1000%60:02d},{ms%1000:03d}"


def secs(t):
    h, m, s = t.replace(",", ".").split(":")
    v = int(m) * 60 + float(s)
    return v + sum(q["seconds"] for q in shots if q["at"] <= v)


for block in (A / "captions.srt").read_text().strip().split("\n\n"):
    _, times, words = block.splitlines()
    a, b = times.split(" --> ")
    captions.append((secs(a), secs(b), words))
(D / "long.srt").write_text(
    "\n".join(
        f"{i+1}\n{tm(a)} --> {tm(b)}\n{w}\n"
        for i, (a, b, w) in enumerate(sorted(captions))
    )
)
(D / "chapters").write_text(
    ";FFMETADATA1\n"
    + "".join(
        f"[CHAPTER]\nTIMEBASE=1/1000\nSTART={a*1000}\nEND={b*1000}\ntitle={name}\n"
        for (a, name), (b, _) in zip(
            [(0, "The invitation")] + chapters, chapters + [(1430, "")]
        )
    )
)
