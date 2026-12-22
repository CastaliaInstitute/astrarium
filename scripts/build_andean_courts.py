"""Andean masonry studies in metres. Use build_heritage_monuments environment.
OSM ways 155719387, 74154904, 255036495, 255036502, 184350535 and 551337981
© OpenStreetMap contributors ODbL. Restored heights and details illustrative.
https://whc.unesco.org/en/list/567/
https://www.gob.pe/10734-ciudad-sagrada-de-caral
"""

import math
import numpy as np
from build_heritage_monuments import Site

rng = np.random.default_rng(567)
s = Site()
tan, red, grey, cream = "a48364", "945840", "756d60", "c9ad88"


def box(x, z, y, w, d, h, c=tan):
    s.block(0, x, z, y, w, d, h, c)


def wall(a, b, y, H, width, spacing):
    dx, dz = b[0] - a[0], b[1] - a[1]
    L = math.hypot(dx, dz)
    angle = math.atan2(-dz, dx)
    n = round(L / spacing)
    for i in range(n):
        u, v = a[0] + dx * i / n, a[1] + dz * i / n
        x = u * math.cos(angle) - v * math.sin(angle)
        z = u * math.sin(angle) + v * math.cos(angle)
        s.block(angle, x, z, y, 1.1, width + 0.36, H + rng.uniform(0.15, 0.68), grey)
        s.block(angle, x + L / n / 2, z, y, L / n - 1.05, width, H, red)
        s.block(angle, x + L / n / 2, z, y + H, L / n - 1.05, width + 0.04, 0.15, tan)


# Tiwanaku. Y=2.4 is plaza grade.
for a, b in [
    ((-60, -54), (68, -55)),
    ((68, -55), (68, -1)),
    ((68, 6), (69, 64)),
    ((69, 64), (-59, 65)),
    ((-59, 65), (-59, 34)),
    ((-59, 34), (-65, 34)),
    ((-65, 34), (-65, -20)),
    ((-65, -20), (-60, -20)),
    ((-60, -20), (-60, -54)),
]:
    wall(a, b, 2.4, 2.8, 1.12, 5.3)
for a, b in [
    ((-2, -27), (64, -28)),
    ((64, -28), (64, -2)),
    ((64, 7), (65, 36)),
    ((65, 36), (3, 35)),
]:
    wall(a, b, 2.4, 1.25, 0.82, 7)
for i in range(7):
    box(72 - i * 0.81, 2.5, 2.4, 0.82, 7, (i + 1) * 0.36, grey)
box(66, 2.5, 2.4, 6, 7, 2.52, red)
for k in [-1, 1]:
    box(67, 2.5 + k * 1.42, 4.92, 1.25, 0.86, 2.65, grey)
box(67, 2.5, 7.57, 1.25, 3.8, 0.69, grey)
# Cut-down court floor and 48 red sandstone uprights.
box(102.6, 6, 0, 31.8, 35.8, 0.16, "816453")
for a in range(4):
    start = len(s.v)
    d = 17 if a % 2 == 0 else 15
    span = 15 if a % 2 == 0 else 17
    for i in range(12):
        x = -span + 2 * span * i / 12
        s.block(
            a * math.pi / 2, x, d, 0, 0.93, 1.24, 2.85 + rng.uniform(-0.25, 0.25), red
        )
        if a == 0 and i in [5, 6]:
            continue
        s.block(a * math.pi / 2, x + span / 12, d, 0, span / 6 - 0.89, 1.06, 2.61, tan)
    for j in range(start, len(s.v)):
        x, y, z = s.v[j]
        s.v[j] = (102.6 + x, y, 6 + z)
for i in range(9):
    box(102.6, 18.8 + i * 0.53, 0, 4.2, 0.54, 0.36 + i * 0.26, grey)
for x in [101, 103, 105]:
    box(x, 6, 0.16, 0.58, 0.64, 1.9 if x == 103 else 1.26, red)


def export(name):
    v = np.array(s.v)
    print("midpoint", (v.min(0) + v.max(0)) * 0.5)
    s.export(name, False)


export("tiwanaku-567")

# Caral, oriented along the principal staircase. The circular court is
# below grade. A low terraced platform surrounds the two opposing stairs.
s = Site()
for i in range(5):
    y = 2.4 + 5.85 * i
    for x, z, w, d in [(0, 0, 102, 70), (-67, -2, 36, 44), (66, -1, 40, 40)]:
        h = 5.85 if x == 0 else 3.3
        if x != 0 and i > 2:
            continue
        yy = 2.4 + h * i
        W, D = w - i * 10, d - i * 9 - (4.8 if x == 0 else 0)
        box(x, z, yy, W, D, h - 0.23, "a48360")
        box(x, z, yy + h - 0.23, W + 0.3, D + 0.3, 0.23, "c2a780")
for i in range(98):
    box(8, 39.6 - i * 0.248, 2.4, 8, 0.252, 29.25 * (i + 1) / 98, cream)
    for k in [-1, 1]:
        box(
            8 + 4.55 * k,
            39.6 - i * 0.248,
            2.4,
            1,
            0.252,
            0.45 + 29.25 * (i + 1) / 98,
            tan,
        )
box(8, 14.85, 2.4, 9.8, 1.72, 29.25, tan)
for x in [-20, -9, 8, 22]:
    for z in [-8, 5]:
        box(x, z, 31.65, 10, 0.85, 1.25, tan)
        box(x - 5, z + 4, 31.65, 0.85, 8, 1.25, tan)
        box(x + 5, z + 4, 31.65, 0.85, 8, 1.25, tan)
for i in range(72):
    a = i * math.tau / 72
    j = len(s.v)
    if i % 36 not in [0, 1, 35]:
        s.block(a, 0, 14, 0, 1.27, 1.6, 2.83, red if i % 6 == 0 else tan)
    s.block(a, 0, 16, 0, 1.48, 2.52, 2.58, cream)
    for l in range(j, len(s.v)):
        x, y, z = s.v[l]
        s.v[l] = (x + 8, y, z + 56)
s.ring(0, 14, 0.14, 14, tan, 96, centre=(8, 56))
for i in range(96):
    arc = [
        (8 + 14 * math.sin(t * math.tau / 96), 56 + 14 * math.cos(t * math.tau / 96))
        for t in [i, i + 1]
    ]
    points = arc + [(8, 56)] * 2
    s.panel([(x, 0.14, z) for x, z in points], "987354", points)
for k in [-1, 1]:
    for i in range(10):
        box(8, 56 + k * (10.5 + i * 0.46), 0, 3.6, 0.48, 0.32 + 0.25 * i, cream)
export("caral-1269")
