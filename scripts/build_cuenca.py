"""Cathedral exterior from mapped way 1081353723 (© OpenStreetMap contributors)
and approximate dome centres from the simulator's World Imagery layer.
Height https://rest-dspace.ucuenca.edu.ec/server/api/core/bitstreams/43c86b5f-50ee-4321-b890-aa846dde48c7/content#page=70
"""

from build_heritage_monuments import Site, tau
from math import sin, cos, pi
import numpy as np

s = Site()
brick, stone, blue, dark, clay = "aa7151", "d2c7ac", "5797bc", "473a32", "946142"


def box(x, z, y, w, d, h, c):
    s.block(0, x, z, y, w, d, h, c)


def ring(x, z, y, r, Y, R, c):
    s.ring(y, r, Y, R, c, 48, centre=(x, z))


def dome(x, z, y, r, h, c):
    for i in range(12):
        t, u = i * pi / 24, (i + 1) * pi / 24
        ring(x, z, y + h * sin(t), r * cos(t), y + h * sin(u), r * cos(u), c)


def opening(x, z, y, w, h, side=False):
    for j in range(9):
        width = w * cos(j * pi / 18)
        box(
            x,
            z,
            y + (h + (j - 1) * w / 16 if j else 0),
            width if side else 0.3,
            0.3 if side else width,
            w / 16 if j else h,
            dark,
        )


box(0, 0, 0, 98, 43, 16, brick)
box(-2, 0, 16, 92, 18, 12, clay)
for k in [-1, 1]:
    for i in range(7):
        x = -41 + 12.9 * i
        box(x, 16 * k, 16, 12.8, 13.6, 2, stone)
        dome(x, 16 * k, 18, 6.34, 2.4, stone)
        opening(x, 21.55 * k, 4, 4, 7, True)
        box(x - 5.8, 21.6 * k, 0, 1.25, 1.9, 18.7, clay)
        opening(x, 9.05 * k, 21, 3.3, 3.4, True)
    box(43, 16 * k, 0, 12, 13, 31, brick)
    for y in [2, 10, 17, 22, 29, 31]:
        box(43, 16 * k, y, 13, 13.8, 0.48, stone)
    for u in [-2.6, 2.6]:
        opening(49.1, 16 * k + u, 20, 3.3, 6)
        opening(43 + u, 22.52 * k, 20, 3.3, 6, True)
    box(43, 16 * k, 31.48, 10, 10, 0.12, dark)
for z in [-7, 0, 7]:
    opening(49.1, z, 0, 4.8, 9)
    opening(49.1, z, 15, 3.7, 5)
box(47, 0, 16, 4, 20, 10, brick)
box(48, 0, 25.8, 3, 21, 0.54, stone)
for x, r, H in [(-29, 7.8, 46), (-2, 9, 53.2), (25, 7.8, 46)]:
    y = H - r * 1.13 - 3
    ring(x, 0, 27, r, y, r, stone)
    for j in range(16):
        a = j * tau / 16
        s.block(a, x * cos(a), x * sin(a) + r, 29, 1.5, 0.28, y - 30.5, dark)
        s.block(a, x * cos(a) + 1.38, x * sin(a) + r, 28, 0.43, 0.57, y - 28, brick)
    ring(x, 0, y - 1, r + 0.42, y, r + 0.42, stone)
    dome(x, 0, y, r + 0.15, r * 1.13, blue)
    ring(x, 0, H - 3.3, 1.17, H - 1.1, 1.17, stone)
    dome(x, 0, H - 1.1, 1.24, 1.1, blue)
for x in [-15.5, 11.5, 38]:
    dome(x, 0, 28, 2.75, 3, stone)
for i, (x, y, z) in enumerate(s.v):
    a = 0.201
    s.v[i] = (x * cos(a) - z * sin(a), y, z * cos(a) + x * sin(a))
v = np.array(s.v)
print("midpoint", (v.min(0) + v.max(0)) / 2)
s.export("cuenca-863", False)
