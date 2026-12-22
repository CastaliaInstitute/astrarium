"""Prambanan inner court. Use build_heritage_monuments.py environment.
Local metres east and south of -7.75201,110.49140. Centre points from
OSM ways 488891936–938, 488891940, 488891942, 555238515, 1264861037–38
© OpenStreetMap contributors, ODbL. Dimensions from
https://prambanan.slemankab.go.id/candi-prambanan/
https://tile.loc.gov/storage-services/master/gdc/gdcebookspublic/20/20/71/53/43/2020715343/2020715343.pdf#page=210
Profiles and decorative bands are schematic.
"""

from build_heritage_monuments import Site
from math import pi, sin, cos
import numpy as np

s = Site()
stone, cap, shade, base = "504d47", "716959", "262524", "423f3b"


def shrine(X, Z, width, H, doors):
    start = len(s.v)

    def box(a, x, z, y, w, d, h, c):
        s.block(a, x * width, z * width, y * H, w * width, d * width, h * H, c)

    def course(y, r, h, c):
        box(0, 0, 0, y, r * 1.73, r * 1.73, h, c)
        for a in [0, pi / 2]:
            box(a, 0, 0, y, r * 1.27, r * 1.87, h, c)
            box(a, 0, 0, y, r * 0.69, r * 2, h, c)

    def finial(a, x, z, y, r, h):
        center = ((x * cos(a) + z * sin(a)) * width, (z * cos(a) - x * sin(a)) * width)
        levels = [
            (0, 0.92),
            (0.11, 1),
            (0.22, 0.73),
            (0.36, 0.94),
            (0.63, 0.72),
            (0.74, 0.4),
            (0.81, 0.5),
            (1, 0.03),
        ]
        for (t, b), (u, c) in zip(levels, levels[1:]):
            s.ring(
                (y + h * t) * H,
                r * b * width,
                (y + h * u) * H,
                r * c * width,
                cap if t in (0.11, 0.74) else stone,
                8,
                centre=center,
            )

    for y, r, h, c in [
        (0, 0.5, 0.025, base),
        (0.025, 0.487, 0.014, cap),
        (0.039, 0.463, 0.073, stone),
        (0.112, 0.48, 0.011, shade),
        (0.123, 0.491, 0.017, cap),
        (0.14, 0.31, 0.025, shade),
        (0.165, 0.326, 0.015, cap),
        (0.18, 0.295, 0.22, stone),
        (0.40, 0.319, 0.017, shade),
        (0.417, 0.335, 0.02, cap),
    ]:
        course(y, r, h, c)
    for k in range(4):
        a = k * pi / 2
        for sign in [-1, 1]:
            for j in range(4):
                x = sign * (0.10 + j * 0.085)
                z = [0.477, 0.448, 0.448, 0.41][j]
                box(a, x, z, 0.14, 0.086, 0.043, 0.045, base)
                box(a, x, z, 0.185, 0.088, 0.054, 0.01, cap)
                finial(a, x, z, 0.195, 0.029, 0.045)
            for x, z in [(0.103, 0.301), (0.176, 0.281), (0.24, 0.26)]:
                box(a, sign * x, z, 0.18, 0.028, 0.035, 0.218, cap)
                box(a, sign * x, z, 0.184, 0.045, 0.045, 0.023, base)
                box(a, sign * x, z, 0.368, 0.047, 0.04, 0.024, base)
        if k not in doors:
            box(a, 0, 0.301, 0.22, 0.113, 0.016, 0.116, shade)
            box(a, 0, 0.312, 0.224, 0.086, 0.012, 0.104, base)
            continue
        for j in range(24):
            z = 0.59 - 0.151 * j / 23
            h = 0.14 * (j + 1) / 24
            box(a, 0, z, 0, 0.119, 0.009, h, cap)
            for sign in [-1, 1]:
                box(a, sign * 0.067, z, 0, 0.021, 0.009, h + 0.023, base)
        box(a, 0, 0.333, 0.14, 0.188, 0.12, 0.158, base)
        box(a, 0, 0.397, 0.14, 0.086, 0.011, 0.123, "111110")
        for sign in [-1, 1]:
            box(a, sign * 0.062, 0.398, 0.14, 0.032, 0.032, 0.154, cap)
        for j in range(5):
            box(
                a,
                0,
                0.353,
                0.29 + j * 0.02,
                0.216 - j * 0.036,
                0.143 - j * 0.018,
                0.02,
                cap if j % 2 == 0 else stone,
            )
    for i, r in enumerate([0.309, 0.253, 0.197, 0.144, 0.099]):
        y = 0.437 + 0.087 * i
        course(y, r, 0.021, base)
        course(y + 0.021, r * 1.045, 0.011, cap)
        course(y + 0.032, r * 0.83, 0.055, stone)
        for k in range(4):
            n = [5, 5, 3, 3, 1][i]
            for j in range(n):
                x = (j - (n - 1) / 2) * r * 1.42 / n
                finial(
                    k * pi / 2,
                    x,
                    r * (0.95 if abs(x) < 0.3 * r else 0.865),
                    y + 0.032,
                    0.132 * r,
                    0.08,
                )
    finial(0, 0, 0, 0.872, 0.112, 0.128)
    for i in range(start, len(s.v)):
        x, y, z = s.v[i]
        s.v[i] = (X + x, y, Z + z)


shrine(-24.205, -0.98, 34, 47, [0, 1, 2, 3])
shrine(-25.38, -37.58, 20, 33, [1])
shrine(-24.425, 35.955, 20, 33, [1])
shrine(24.01, -0.715, 15, 25, [3])
shrine(24.775, 36.26, 13, 22, [3])
shrine(24.39, -38.175, 13, 22, [3])
shrine(1.855, 46.15, 6, 14, [2])
shrine(1.645, -45.605, 6, 14, [0])
v = np.asarray(s.v)
print("centre", (v.min(0) + v.max(0)) / 2)
s.export("prambanan-642", False, limestone=True)
