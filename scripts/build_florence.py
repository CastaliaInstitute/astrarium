"""Florence exterior study. See build_heritage_monuments for build tools.
OSM © OpenStreetMap contributors ODbL ways 43768260, 166821303, 251650632.
Metres east and south of 43.773117, 11.256574.
https://duomo.firenze.it/en/40/dome
https://duomo.firenze.it/it/scopri/campanile-di-giotto
"""

from build_heritage_monuments import Site, tau
from math import sin, cos, pi
import numpy as np

s = Site()
white, cream, green, pink, tile, glass = (
    "e1decf",
    "c1bdac",
    "354f48",
    "b67c69",
    "ab462a",
    "242528",
)


def box(x, z, y, w, d, h, c, a=0):
    s.block(a, x * cos(a) - z * sin(a), x * sin(a) + z * cos(a), y, w, d, h, c)


def octagon(x, z, y, r, Y, R, c):
    s.ring(y, r, Y, R, c, 8, offset=pi / 8, centre=(x, z))


def panel(pts, c):
    w = np.linalg.norm(np.subtract(pts[0], pts[1]))
    h = np.linalg.norm(np.subtract(pts[0], pts[3]))
    s.panel(pts, c, [(0, 0), (w, 0), (w, h), (0, h)])


def window(x, z, a, y, w, h):
    for sign in [-1, 1]:
        box(
            x + sign * w * 0.55 * cos(a),
            z - sign * w * 0.55 * sin(a),
            y,
            0.15 * w,
            0.32,
            h,
            white,
            a,
        )
    box(x, z, y, w, 0.29, h, glass, a)
    for j in range(5):
        box(x, z, y + h + j * w * 0.14, w * (1 - j * 0.19), 0.29, w * 0.14, glass, a)
    box(x, z, max(0,y - 0.3), w * 1.37, 0.43, 0.3, green, a)


def rose(x, z, a, y, r):
    def pt(t, R):
        return (x + cos(t) * R * cos(a), y + sin(t) * R, z - cos(t) * R * sin(a))

    for j in range(32):
        t, u = tau * j / 32, tau * (j + 1) / 32
        for b, B, c in [(0, 0.79, glass), (0.79, 0.88, white), (0.88, 1, green)]:
            panel([pt(t, b * r), pt(u, b * r), pt(u, B * r), pt(t, B * r)], c)
        if j % 2 == 0:
            panel(
                [
                    pt(t, 0.08 * r),
                    pt(t + 0.07, 0.08 * r),
                    pt(t + 0.04, 0.79 * r),
                    pt(t, 0.79 * r),
                ],
                cream,
            )


# Octagonal choir chapels and baptistery.
for x, z, r, h, bapt in [
    (30, 29, 20.7, 25, False),
    (30, -29, 20.7, 25, False),
    (59, 0, 20.7, 25, False),
    (-122.4, -3.4, 18.32, 23, True),
]:
    octagon(x, z, 0, r, h, r, cream)
    for y in [1, 5, 10, 17, h - 1]:
        octagon(x, z, y, r + 0.09, y + 0.46, r + 0.09, green)
    for k in range(8):
        a = k * pi / 4
        for j in [-1, 0, 1]:
            X = x + r * 0.925 * sin(a) + j * 4.4 * cos(a)
            Z = z + r * 0.925 * cos(a) - j * 4.4 * sin(a)
            window(X, Z, a, 11, 1.6, 4.2)
            for sign in [-1, 1]:
                box(
                    X + sign * 2.02 * cos(a),
                    Z - sign * 2.02 * sin(a),
                    1,
                    0.28,
                    0.44,
                    h - 1,
                    green,
                    a,
                )
            if bapt:
                box(X, Z, 2, 3.5, 0.37, 6.8, white, a)
        if bapt and k % 2 == 0:
            box(
                x + r * 0.94 * sin(a),
                z + r * 0.94 * cos(a),
                0,
                4.2,
                0.69,
                7.7,
                "654023",
                a,
            )
    octagon(x, z, h, r + 0.1, h + 8, 3, white if bapt else tile)
    octagon(x, z, h + 8, 3, h + 9, 0, green)
    if bapt:
        octagon(x, z, 31, 2.2, 34, 2.2, cream)
        octagon(x, z, 34, 2.2, 36, 0, green)
box(-141, -3.4, 0, 4.5, 13, 15, cream)
# Nave and aisle roofs.
for w, y, h in [(44, 24, 6), (20, 39, 7)]:
    box(-34, -2, 0, 87, w, y, white)
    for j in range(2, y, 3):
        box(-34, -2, j, 87.14, w + 0.12, 0.35, green)
    for sign in [-1, 1]:

        def roof(x, v):
            return (x, y + h * (1 - v), -2 + sign * v * w / 2)

        panel([roof(-77.5, 1), roof(9.5, 1), roof(9.5, 0), roof(-77.5, 0)], tile)
        for j in range(16):
            x = -77.5 + 5.43 * j
            panel(
                [
                    (X, Y + 0.09, Z)
                    for X, Y, Z in (
                        roof(x, 1),
                        roof(x + 0.28, 1),
                        roof(x + 0.28, 0),
                        roof(x, 0),
                    )
                ],
                cream,
            )
        for j in range(4):
            x = -66 + j * 21
            z = -2 + sign * (w / 2 + 0.1)
            if w == 44:
                window(x, z, 0, 6, 3.1, 11.5)
                box(x - 9, z, 0, 1.4, 2.5, 25, cream)
                box(x - 9, z, 22, 2.2, 3, 0.7, green)
            else:
                rose(x, z, 0, 34, 2.8)

# West front, layered portals and rose windows.
for i in range(21):
    z = -2 + (i - 10) * 2
    h = 44 - abs(i - 10) * 1.5
    box(-78, z, 0, 1.4, 2.02, h, white if i % 2 else cream)
    box(-78.78, z, h - 1, 0.3, 2.08, 1, green)
for z in [-16, -2, 12]:
    window(-78.9, z, pi / 2, 0, 5.8, 10)
    rose(-79.2, z, pi / 2, 27 if z == -2 else 22, 5 if z == -2 else 3.25)
    for k in [-1, 1]:
        for j in range(3):
            box(
                -79,
                z + k * (4 + j * 0.62),
                0,
                0.8,
                0.55,
                14 + j,
                green if j != 1 else pink,
            )
for z in [-23, -10, 6, 19]:
    box(-78.7, z, 0, 1.8, 1.6, 34, white)
    octagon(-78.7, z, 34, 1.4, 41, 0, cream)

# Octagonal drum, eight curved brick sails and marble ribs.
x, z = 30, 0
octagon(x, z, 0, 27.5, 55, 27.5, cream)
for y in [26, 31, 36, 39, 41, 52, 54]:
    octagon(x, z, y, 27.77, y + 0.61, 27.77, green)
for j in range(8):
    a = j * pi / 4
    rose(x + 25.58 * sin(a), 25.58 * cos(a), a, 46.5, 4)
    box(x + 25.55 * sin(a), 25.55 * cos(a), 53, 21.4, 1, 1.2, white, a)


def dome(j, t):
    r = 27.5 - 4 * t - 19.5 * t * t
    a = j * pi / 4 + pi / 8
    return np.array([x + r * sin(a), 55 + 39 * t, r * cos(a)])


for i in range(20):
    t, u = i / 20, (i + 1) / 20
    for k in range(8):
        p, q, r, b = dome(k, t), dome(k + 1, t), dome(k + 1, u), dome(k, u)
        panel([p, q, r, b], tile if i % 3 else "983e25")
        for sign in [-1, 1]:
            d = dome(k + sign, t) - p
            d = d / np.linalg.norm(d) * 0.78
            v = (
                np.array([sin(k * pi / 4 + pi / 8), 0.65, cos(k * pi / 4 + pi / 8)])
                * 0.64
            )
            panel([p + v, p + d, b + d, b + v], white)
octagon(x, 0, 94, 5, 105, 4, white)
for i in range(8):
    a = i * pi / 4
    window(x + 4.25 * sin(a), 4.25 * cos(a), a, 96, 1.4, 5)
    octagon(x + 5 * sin(a + pi / 8), 5 * cos(a + pi / 8), 94, 0.8, 105, 0.44, white)
octagon(x, 0, 105, 5, 114, 0.3, white)
s.ring(114, 0.3, 115, 1.1, "c99c35", centre=(x, 0))
s.ring(115, 1.1, 116, 0.03, "c99c35", centre=(x, 0))

# Giotto's bell tower.
x, z = -70.6, 29.7
box(x, z, 0, 14, 14, 84, white)
for i in [1, 4, 9, 14, 19, 23, 27, 32, 37, 40, 53, 55, 67, 69, 81, 83]:
    box(x, z, i, 14.38, 14.38, 0.5, green)
for i in range(4):
    a = i * pi / 2
    for u in [-6, -4, -2, 0, 2, 4, 6]:
        X = x + 7.08 * sin(a) + u * cos(a)
        Z = z + 7.08 * cos(a) - u * sin(a)
        for j in [5, 15, 24, 33]:
            box(X, Z, j, 1.8, 0.23, 3.5, green, a)
            box(X + 0.14 * sin(a), Z + 0.14 * cos(a), j + 0.34, 1.3, 0.22, 2.8, pink, a)
    for y in [42, 56, 70]:
        for u in [-3, -1, 1, 3]:
            window(
                x + 7.1 * sin(a) + u * cos(a),
                z + 7.1 * cos(a) - u * sin(a),
                a,
                y,
                1.55,
                8.4,
            )
    X, Z = x + 6.55 * (sin(a) + cos(a)), z + 6.55 * (cos(a) - sin(a))
    octagon(X, Z, 0, 1.12, 83, 1.12, cream)
    for j in range(0, 83, 4):
        octagon(X, Z, j, 1.16, j + 0.52, 1.16, green)
box(x, z, 82, 16, 16, 1.1, green)
box(x, z, 83.1, 16.5, 16.5, 1.6, white)
box(x, z, 84.3, 14, 14, 0.45, "696563")
v = np.asarray(s.v)
print("centre", (v.max(0) + v.min(0)) / 2)
s.export("florence-174", False, limestone=True)
