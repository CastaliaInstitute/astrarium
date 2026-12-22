"""British English dialogue, articulation tracks and optional captions."""

from pathlib import Path
import wave, subprocess as sp, numpy as np, json, hashlib

D = Path("/tmp/lula/paper/dance")
D.mkdir(exist_ok=True)
lines = """0.55 p Listen! That's our ship, Nautilus!
5.8 b What a lovely sound!
8.55 p I'm Finn. I can sing it too.
13.75 b I'm Aleia!
17.2 m I'm Mimo!
20 b Lula wants to dance!
23.5 p Let's find her shadow!
26.3 b Will you come too?
30 p We're going to Mexico!
33.1 m Wings out wide!
36.3 b Can you lift your arms?
40 p Up we go!
42.55 n Music by Mozart.
49.6 b Down, down, down.
55.6 p A round pool! Let's draw a circle.
59 b Round and round.
62.5 m I found another circle. A ball!
66.3 b Bounce with me!
70.5 n Here we are. Chichén Itzá.
74.4 p Look at the steps. Up, up, up!
78.5 b There's a little door.
81.7 p Shall we peep inside?
86.65 n In our story, this is Shee bal bah.
90.4 b Lula's here. Where's her shadow?
94.2 m I can shine my torch!
97.3 p We need Nautilus to bring the curtain.
100.6 b Two little stages!
102.18 p I'll hide!
106 b Listen for our ship.
111.2 b And over here?
116.2 m Which one sounded like our ship?
119.2 b Can you point?
124.8 p It's me, Finn!
127.6 b Now, where's Nautilus?
133.4 m Here comes our curtain!
137.5 b Ready, Mimo?
139.6 m Torch on!
143.1 b Lula's shadow!
145.5 p Make little wings with me!
155.1 b Now, big wings!
165.1 m Two dragonflies?
167.2 b One dragonfly, and one shadow.
172.2 p Let's fly back into the sunshine!
178.6 n Out they flew.
181.4 b We found Lula a dancing friend!
186.5 p Listen. Who's calling us home?
192 b Nautilus!
195.1 m Wings out wide.
200.2 b There's our house!
204.5 p Shall we do our dance once more?
213.2 b Bye, Lula!
215.4 p Thank you for dancing with us!"""
R = 24000
mix = np.zeros(218 * R)
cues = []
faces = np.zeros((5232, 3))


def stamp(t):
    ms = round(t * 1000)
    return f"00:{ms//60000:02d}:{ms//1000%60:02d},{ms%1000:03d}"


end = 0
for row in lines.splitlines():
    t, s, words = row.split(" ", 2)
    t = float(t)
    rate, pitch = {"n": (148, 0), "p": (155, 220), "b": (149, 338), "m": (161, 85)}[s]
    f = D / (hashlib.sha1((row + str(pitch)).encode()).hexdigest() + ".aiff")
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
                str(R),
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
    if s == "m":
        a = a * (
            0.8 + 0.20 * np.sin(np.arange(len(a)) * 2 * np.pi * 45 / R)
        ) + 0.18 * np.roll(a, 330)
    nz = np.flatnonzero(abs(a) > 0.003)
    a = a[max(0, nz[0] - 800) : nz[-1] + 1600]
    a = a * 0.73 / np.max(abs(a))
    if end > t - 0.13:
        print("check", words, end, t, flush=True)
    end = t + len(a) / R
    mix[round(t * R) : round(t * R) + len(a)] += a
    if s != "n":
        for i in range(0, len(a), 1000):
            faces[round(t * 24) + i // 1000, "pmb".index(s)] = min(
                1, np.mean(abs(a[i : i + 1000])) * 14
            )
    label = {"p": "Finn: ", "b": "Aleia: ", "m": "Mimo: ", "n": ""}[s]
    cues.append(
        f'{len(cues)+1}\n{stamp(t)} --> {stamp(max(end,t+1))}\n{label}{words.replace("Shee bal bah","Xibalba")}\n'
    )
(D / "captions.srt").write_text("\n".join(cues))
(D / "faces.json").write_text(json.dumps(faces.round(3).tolist()))
with wave.open(str(D / "speech.wav"), "wb") as f:
    f.setparams((1, 2, R, 0, "NONE", ""))
    f.writeframes((mix * 31500).astype("<i2").tobytes())
