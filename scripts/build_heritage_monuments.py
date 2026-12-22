"""Metric exterior interpretations for Nautilus. Run with numpy, pillow, trimesh
and gltfpack on PATH, passing the destination directory. Centred on OSM ways
369140381, 120391929 and 328041889 (© OpenStreetMap contributors, ODbL).
Dimensions https://whc.unesco.org/en/list/233 and /1398, https://www.archnet.org/sites/1606
https://ignca.gov.in/asi_reports/sd94qa0001a.pdf and
https://anucde.info/Cultural%20Heritage%20Tourism%20of%20India.pdf
"""

from math import sin, cos, pi, sqrt
from pathlib import Path
import sys
import subprocess
import tempfile
from PIL import Image
import numpy as np
import trimesh

tau = 2 * pi


def color(c):
    return [*bytes.fromhex(c), 255]


class Site:
    def __init__(self):
        self.v = []
        self.t = []
        self.c = []
        self.uv = []

    def panel(self, pts, c, uv):
        n = len(self.v)
        self.v.extend(pts)
        self.t.extend([(n, n + 1, n + 2), (n, n + 2, n + 3)])
        self.c.extend([color(c)] * 4)
        self.uv.extend(uv)

    def block(self, a, x, z, y, w, d, h, c):
        # Local x runs along the facade, local z points away from the axis.
        pts = []
        for dy in [0, h]:
            for dx, dz in [(-1, 1), (1, 1), (1, -1), (-1, -1)]:
                u = x + dx * w / 2
                v = z + dz * d / 2
                pts.append((u * cos(a) + v * sin(a), y + dy, v * cos(a) - u * sin(a)))
        for i in range(4):
            j = (i + 1) % 4
            s = w if i % 2 == 0 else d
            self.panel(
                [pts[k] for k in [i, j, j + 4, i + 4]],
                c,
                [(0, y), (s, y), (s, y + h), (0, y + h)],
            )
        for ids in [(4, 5, 6, 7), (3, 2, 1, 0)]:
            self.panel([pts[k] for k in ids], c, [(0, 0), (w, 0), (w, d), (0, d)])

    def ring(self, y, r, Y, R, c, n=128, profile=None, offset=0, centre=(0, 0)):
        def p(i, r, y):
            a = tau * i / n + offset
            if profile:
                r = profile(i % n, r)
            return (centre[0] + r * sin(a), y, centre[1] + r * cos(a))

        v = Y if abs(Y - y) > 0.001 else y + abs(r - R)
        for i in range(n):
            s = tau * max(r, R) / n
            self.panel(
                [p(i, r, y), p(i + 1, r, y), p(i + 1, R, Y), p(i, R, Y)],
                c,
                [(i * s, y), ((i + 1) * s, y), ((i + 1) * s, v), (i * s, v)],
            )

    def course(self, h, r, b, t, c, n=128):
        self.ring(h, b, h, r, c, n)
        self.ring(h, r, h + t, r, c, n)
        self.ring(h + t, r, h + t, b, c, n)

    def export(self, name, brick, *, limestone=False):
        rng = np.random.default_rng(753)
        y, x = np.indices((1024, 1024))
        w = 128 if brick else 256
        h = 32 if brick else 128
        x = (x + y // h * (w // 2)) % 1024
        lum = (
            rng.normal(222, 10, x.shape)
            + rng.normal(0, 0 if limestone else 13, (1024 // h, 1024 // w))[y // h, x // w]
        )
        for k in [8, 32, 140]:
            lum += np.asarray(
                Image.fromarray(rng.normal(0, 6, (k, k)).astype("f")).resize(
                    (1024, 1024)
                )
            )
        if not limestone:
            lum -= np.where((x % w < 3) | (y % h < 3), 57, 0)
            lum += np.where((x % w == 4) | (y % h == 4), 19, 0)
        tex = Image.fromarray(np.clip(lum, 0, 255).astype("uint8")).convert("RGB")
        mesh = trimesh.Trimesh(self.v, self.t, process=False)
        mesh.visual = trimesh.visual.TextureVisuals(
            uv=np.asarray(self.uv) / (2.4 if brick else 3.2),
            material=trimesh.visual.material.PBRMaterial(
                baseColorTexture=tex,
                roughnessFactor=0.96,
                metallicFactor=0,
                doubleSided=True,
            ),
        )
        mesh.visual.vertex_attributes["color"] = np.asarray(self.c, dtype="uint8")
        print(name, mesh.bounds, len(mesh.faces))
        with tempfile.TemporaryDirectory() as folder:
            f = Path(folder) / "input.glb"
            f.write_bytes(mesh.export(file_type="glb"))
            subprocess.run(
                [
                    "gltfpack",
                    "-i",
                    f,
                    "-o",
                    Path(sys.argv[1]) / (name + ".glb"),
                    "-cc",
                    "-vp",
                    "16",
                    "-vt",
                    "15",
                ],
                check=True,
            )


def qutb():
    s = Site()
    red = "ac5131"
    trim = "cd7853"
    dark = "713720"
    ivory = "eedac1"
    levels = [
        (0, 7.16),
        (29, 4.68),
        (45, 3.25),
        (57, 2.22),
        (65.5, 1.78),
        (72.5, 1.375),
    ]
    for k, ((h, r), (H, R)) in enumerate(zip(levels, levels[1:])):

        def flute(i, radius):
            if k > 2:
                return radius
            u = abs(i % 10 - 5) / 5
            rounded = k == 1 or (k == 0 and (i // 10) % 2 == 0)
            return radius * (
                0.91 + 0.09 * (sqrt(max(0, 1 - u * u)) if rounded else 1 - u)
            )

        s.ring(h, r, H, R, ivory if k >= 3 else red, 240, flute)
        for frac in [0.17, 0.49, 0.79] if k == 0 else [0.22, 0.74]:
            y = h + (H - h) * frac
            b = r + (R - r) * frac
            s.course(y, b + 0.055, 0.89 * b, 0.62, dark if k < 3 else red)
            for j in [0, 0.55]:
                s.course(y + j, b + 0.13, b - 0.15, 0.095, trim)
        for j in range(5):
            b = R + 0.06 + j * 0.215
            s.course(H - 1.3 + 0.19 * j, b, 0.86 * R, 0.19, trim if j % 2 else dark, 96)
        for j in range(48):
            a = tau * j / 48
            s.block(a, 0, R + 0.4, H - 1.12, 0.10, R * 0.12 + 0.8, 0.68, red)
        s.course(H - 0.38, R + 1.25, R * 0.75, 0.38, trim)
        if k < 4:
            for j in range(72):
                s.block(tau * j / 72, 0, R + 1.08, H, 0.115, 0.14, 0.85, red)
            s.course(H + 0.80, R + 1.22, R + 0.94, 0.14, trim)
    s.ring(72.5, 1.4, 72.5, 0.001, dark)
    for j in range(3):
        s.course(0.19 * j, 8.5 - j * 0.4, 6, 0.2, trim)
    s.export("qutb-233", False)


def qabus():
    s = Site()

    def fins(i, r):
        return r + 1.52 * max(0, 1 - abs(i % 24 - 12) / 4)

    s.ring(0, 8.5, 35.4, 7.75, "bd8051", 240, fins)
    for h in (2.3, 32.6):
        r = 8.5 - h * 0.75 / 35.4
        for y, d, c in [
            (h, 0.95, "96613a"),
            (h, 0.10, "e0a071"),
            (h + 0.94, 0.10, "e0a071"),
        ]:
            s.ring(y, r + 0.06, y + d, r + 0.06, c, 240, fins)
    s.course(35.3, 9.45, 7.6, 0.32, "b87848")
    s.ring(35.62, 9.45, 53, 0.015, "996441", 160)
    s.block(0, 0, 8.47, 0, 1.72, 0.14, 3.3, "241a15")
    for j in range(14):
        s.block(0, 0, 8.44, 3.3 + 0.085 * j, 1.72 * (1 - j / 14), 0.15, 0.09, "241a15")
    s.export("qabus-1398", True)


def sanchi():
    s = Site()
    rock = "ad8866"
    trim = "ddbf93"
    buff = "bd9a77"
    s.ring(0, 18.3, 4.2, 18.2, rock)
    s.course(4.04, 18.4, 15.85, 0.23, trim)
    for j in range(48):
        a, b = (pi / 2) * j / 48, (pi / 2) * (j + 1) / 48
        s.ring(
            4.26 + 12.20 * sin(a),
            16 * cos(a),
            4.26 + 12.20 * sin(b),
            16 * cos(b),
            rock,
            180,
        )
    for r, base, count, height in [(21.55, 0, 160, 2.5), (17.8, 4.25, 144, 1.3)]:
        for j in range(count):
            if base == 0 and min(j % (count // 4), count // 4 - j % (count // 4)) < 2:
                continue
            a = tau * j / count
            s.block(a, 0, r, base, 0.27, 0.35, height, trim)
            for t in [0.24, 0.48, 0.72, 0.94]:
                s.block(
                    a + pi / count,
                    0,
                    r,
                    base + height * t,
                    tau * r / count + 0.03,
                    0.21,
                    height * 0.115,
                    buff,
                )
    for k in range(4):
        a = k * pi / 2
        for x in [-1.75, 1.75]:
            s.block(a, x, 22.2, 0, 0.84, 0.80, 5.7, buff)
            for y in [0.2, 4.4, 4.95, 5.45]:
                s.block(a, x, 22.2, y, 1.13, 1.12, 0.3, trim)
        for j in range(3):
            y = 5.69 + j * 1.35
            for x in range(-6, 7):
                s.block(
                    a, x * 0.53, 22.2, y + 0.26 * (x / 6) ** 2, 0.54, 0.65, 0.65, trim
                )
                if abs(x) < 5 and j < 2:
                    s.block(a, x * 0.53, 22.2, y + 0.61, 0.16, 0.48, 1, buff)
                if abs(x) == 6:
                    s.block(a, x * 0.53, 22.2, y + 0.17, 0.75, 0.78, 0.82, buff)
        for j in range(12):
            s.block(a, j * 0.5 - 2.75, 3, 16.23, 0.21, 0.22, 1.46, buff)
        for y in [16.33, 16.92, 17.54]:
            s.block(a, 0, 3, y, 6.14, 0.23, 0.17, trim)
    for sign in [-1, 1]:
        for j in range(22):
            s.block(
                0, sign * (7.5 - j * 0.30), 18.48, 0, 0.31, 2.1, 0.193 * (j + 1), buff
            )
    s.ring(16.2, 0.2, 21, 0.2, trim)
    for j in range(3):
        y = 18.1 + 1.21 * j
        r = 2.12 - 0.4 * j
        s.course(y, r, 0.17, 0.18, buff)
        s.ring(y + 0.18, r, y + 0.58, 0.18, trim)
    s.export("sanchi-524", False)


if __name__ == "__main__":
    qutb()
    qabus()
    sanchi()
