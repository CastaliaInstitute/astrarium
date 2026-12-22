"""Metric historical interpretations. OSM alignment via ellipse fits to ways
135619537, 218657180, 28916746 © OpenStreetMap contributors ODbL.
https://colosseo-roma.it/en/explore/coliseum/architecture/
https://www.patrimoinedetunisie.com.tn/en/monuments/the-amphitheatre-of-thysdrus-el-jem/overview/
https://pompeiisites.org/wp-content/uploads/PompeiiMAP.pdf#page=2
Profiles, seat spacing, Roman arena dimensions and Pompeii depth are illustrative.
"""

from math import sin, cos, hypot, atan2, pi, tau
from build_heritage_monuments import Site
import numpy as np


def build(id, A, B, a, b, count, floors, deck, rows, depth, wall, trim):
    s = Site()
    shade = "55463b"

    def point(t, y, inset=0):
        return ((A - inset) * cos(t), y, (B - inset) * sin(t))

    def band(x, z, y, X, Z, Y, c, n=count * 2):
        for j in range(n):
            t, u = tau * j / n, tau * (j + 1) / n
            pts = [
                (x * cos(t), y, z * sin(t)),
                (x * cos(u), y, z * sin(u)),
                (X * cos(u), Y, Z * sin(u)),
                (X * cos(t), Y, Z * sin(t)),
            ]
            w = hypot(pts[1][0] - pts[0][0], pts[1][2] - pts[0][2])
            h = hypot(X - x, Z - z, Y - y)
            uv = [(0, y), (w, y), (w, y + h), (0, y + h)]
            if y == Y:
                uv = [(p[0], p[2]) for p in pts]
            s.panel(pts, c, uv)

    def rim(y, h, c):
        band(A + 0.18, B + 0.18, y, A + 0.18, B + 0.18, y + h, c)
        for l in (y, y + h):
            band(A + 0.18, B + 0.18, l, A - 1.6, B - 1.6, l, c)

    def block(t, y, w, d, h, inset, c):
        x, _, z = point(t, y, inset)
        ang = atan2(-B * cos(t), -A * sin(t))
        s.block(
            ang, x * cos(ang) - z * sin(ang), x * sin(ang) + z * cos(ang), y, w, d, h, c
        )

    # Allocate equal lengths of facade per opening.
    tt = np.linspace(0, tau, 8193)
    arc = np.r_[
        0, np.cumsum(np.hypot(np.diff(A * np.cos(tt)), np.diff(B * np.sin(tt))))
    ]
    ts = np.interp(np.linspace(0, arc[-1], count + 1), arc, tt)
    pitch = arc[-1] / count
    for level in range(floors):
        y = depth + level * deck
        band(A - 4, B - 4, y, A - 4, B - 4, y + deck, shade)
        band(A - 4, B - 4, y + 0.1, A, B, y + 0.1, "796953")
        rim(y + deck - 0.66, 0.66, trim)
        rim(y + deck - 1.04, 0.27, shade)
        for t, u in zip(ts, ts[1:]):
            block(t, y, pitch * 0.34, 1.6, deck - 0.4, 0.75, wall)
            block(t, y, 0.9, 0.72, deck - 1.1, -0.12, trim)
            for dy in [0, deck - 1.68]:
                block(t, y + dy, 1.32, 1.14, 0.56, -0.1, trim)
            r = 0.34 * pitch
            spring = y + deck - 1.55 - r

            def edge(k, inset):
                angle = pi * k / 10
                return point(
                    (t + u) / 2 - (u - t) * 0.34 * cos(angle),
                    spring + r * sin(angle),
                    inset,
                )

            for k in range(10):
                p, q = edge(k, 0), edge(k + 1, 0)
                for offset in [0, 1.45]:
                    f, g = edge(k, offset), edge(k + 1, offset)
                    s.panel(
                        [
                            f,
                            g,
                            (g[0], y + deck - 0.4, g[2]),
                            (f[0], y + deck - 0.4, f[2]),
                        ],
                        wall,
                        [(0, f[1]), (0.6, g[1]), (0.6, y + deck), (0, y + deck)],
                    )
                s.panel(
                    [p, q, edge(k + 1, 1.45), edge(k, 1.45)],
                    shade,
                    [(0, 0), (0.6, 0), (0.6, 1.45), (0, 1.45)],
                )
    top = depth + floors * deck
    if id == 91:
        band(A, B, top, A, B, 47.4, wall)
        for j, t in enumerate(ts[:-1]):
            block(t, top, 0.91, 0.63, 47.5 - top, 0, trim)
            if j % 2 == 0:
                block((t + ts[j + 1]) / 2, top + 4, 1.8, 0.19, 3, -0.03, shade)
        rim(47.4, 0.6, trim)
        top = 48
    band(A - 1.5, B - 1.5, top, A - 1.5, B - 1.5, top - 4, wall)
    # Clear the ground offset and contact shadow. Sample a mortar-free patch
    # of the shared texture for the arena sand, with darker edges at the wall.
    for j in range(count * 2):
        t, u = pi * j / count, pi * (j + 1) / count
        for r, R, c in [
            (0, 0.85, "d9b989"),
            (0.85, 0.96, "d3b17f"),
            (0.96, 1, "bd976d"),
        ]:
            pts = [
                (a * f * cos(theta), 0.32, b * f * sin(theta))
                for f, theta in [(r, t), (r, u), (R, u), (R, t)]
            ]
            s.panel(
                pts, c, [(0.8 + 0.31 * x / a, 0.2 + 0.15 * z / b) for x, _, z in pts]
            )
    band(a, b, 0, a, b, 2.55, wall)
    # Break the seating with two wider circulation walks.
    x, z, y = a, b, 2.55
    for j in range(rows):
        step = 2.8 if j in (rows // 3, rows * 2 // 3) else 1
        f = step / (rows + 3.6)
        X, Z = x + (A - 5 - a) * f, z + (B - 5 - b) * f
        Y = y + (top - 5.15) / rows
        band(x, z, y, X, Z, y, trim if step == 1 else wall)
        band(X, Z, y, X, Z, Y, "826f5a" if j % 3 else shade)
        x, z, y = X, Z, Y
    band(x, z, y, A - 1.48, B - 1.48, y, wall)
    for j in range(count // 2):
        t = tau * j / (count // 2)
        for f, g in [(0, 0.32), (0.32, 0.65), (0.65, 1)]:
            pts = []
            for l, sign in [(f, -1), (f, 1), (g, 1), (g, -1)]:
                pts.append(
                    (
                        (a + l * (x - a)) * cos(t) + sign * 0.68 * sin(t),
                        2.7 + l * (y - 2.55),
                        (b + l * (z - b)) * sin(t) - sign * 0.68 * cos(t),
                    )
                )
            s.panel(pts, wall, [(0, 0), (1, 0), (1, 14), (0, 14)])
    if id == 829:
        for k in (-1, 1):
            for sign in (-1, 1):
                for j in range(52):
                    X = sign * (21 - j * 0.36)
                    Z = k * (B + 1.25 - 2.4 * (X / 21) ** 2)
                    s.block(0, X, Z, depth, 0.38, 3.1, (j + 1) * deck / 52, wall)
            s.block(0, 0, k * (B + 1), depth, 5.6, 3.5, deck, trim)
    s.export("arena-" + str(id), False)


build(91, 94, 78, 41.5, 24, 80, 3, 12, 51, 0, "a88d73", "bca58a")
build(38, 73.95, 61.1, 32, 19.5, 64, 3, 12, 39, 0, "b18258", "cda376")
build(829, 70, 52.5, 33.4, 17.7, 56, 1, 9, 34, 6, "805c48", "b59275")
