"""Pisa, metre-scale exterior study, using build_heritage_monuments environment.
© OpenStreetMap contributors ODbL ways 22945162, 22945163, 35667218–20.
Origin 43.723285,10.395727. +x east, +z south. Heights and details illustrative.
https://whc.unesco.org/en/list/395/
https://www.webcae.com/en/showcase/leaning_tower_pisa
"""

from build_heritage_monuments import Site, tau
from math import sin, cos, pi
import numpy as np

s = Site()
white, ivory, grey, slate, black, red = (
    "dfdbc8",
    "c4bfae",
    "777872",
    "464949",
    "292522",
    "914d33",
)


def box(x, z, y, w, d, h, c):
    s.block(0, x, z, y, w, d, h, c)


def ring(x, z, y, r, Y, R, c, n=64):
    s.ring(y, r, Y, R, c, n, centre=(x, z))


def drum(x, z, y, r, h, c):
    ring(x, z, y, r, y + h, r, c)
    ring(x, z, y + h, r, y + h, 0, c)


def arcade(n, y, h, r=0, x=0, z=0, length=0, a=0):
    # True semicircular openings, cylindrical shafts, imposts and arch soffits.
    pitch = (tau * r or length) / n
    rise = pitch * 0.405
    spring = y + h - rise - 0.26

    def at(i):
        t = a + i * tau / n if r else a
        u = 0 if r else (i / n - 0.5) * length
        return x + r * sin(t) + u * cos(t), z + r * cos(t) - u * sin(t)

    for i in range(n + (not r)):
        X, Z = at(i)
        R = min(0.36, pitch * 0.107)
        ring(X, Z, y, R * 1.18, spring, R, white, 8)
        for Y in [y, spring - 0.22]:
            box(X, Z, Y, R * 3, R * 3, 0.23, ivory)
        if i == n:
            break

        def point(j, d, upper=False):
            t = pi * j / 7
            u = i + 0.5 - 0.409 * cos(t)
            X, Z = at(u)
            angle = a + (u * tau / n if r else 0)
            return (
                X + d * sin(angle),
                y + h if upper else spring + rise * sin(t),
                Z + d * cos(angle),
            )

        for j in range(7):
            for d in [-R, R]:
                s.panel(
                    [
                        point(j, d),
                        point(j + 1, d),
                        point(j + 1, d, True),
                        point(j, d, True),
                    ],
                    ivory,
                    [(0, 0), (0.3, 0), (0.3, 1), (0, 1)],
                )
            s.panel(
                [point(j, -R), point(j, R), point(j + 1, R), point(j + 1, -R)],
                grey,
                [(0, 0), (1, 0), (1, 0.4), (0, 0.4)],
            )


# Tower inclines toward the south. Set the pivot at ground level.
drum(0, 0, 0, 8.25, 0.56, grey)
drum(0, 0, 0.56, 7.16, 8.94, ivory)
arcade(15, 0.6, 8.6, 7.22)
drum(0, 0, 9.2, 7.77, 0.3, white)
drum(0, 0, 9.5, 5.82, 35.5, grey)
for i in range(6):
    y = 9.5 + i * 35.5 / 6
    arcade(30, y, 35.5 / 6 - 0.36, 7.26)
    drum(0, 0, y + 35.5 / 6 - 0.36, 7.77, 0.36, white)
    for j in range(3):
        ring(0, 0, y + j * 1.7, 5.86, y + j * 1.7 + 0.18, 5.86, ivory)
arcade(12, 45, 9.7, 5.03)
drum(0, 0, 45, 3.8, 10, slate)
drum(0, 0, 54.7, 5.44, 0.55, ivory)
drum(0, 0, 55.25, 5.2, 0.75, white)
tilt = 3.97 * pi / 180
for i, (x, y, z) in enumerate(s.v):
    s.v[i] = (
        x + 72.835,
        0 if y == 0 else max(0.21, y * cos(tilt) - z * sin(tilt)),
        30.93 + z * cos(tilt) + y * sin(tilt),
    )
# Baptistery
X, Z = -123, 1.85
drum(X, Z, 0, 19.8, 1, ivory)
drum(X, Z, 1, 18.5, 26, ivory)
arcade(20, 1, 11.6, 18.74, X, Z)
arcade(60, 13, 7.4, 19.22, X, Z)
for y in [12.6, 20.4, 25.7]:
    drum(X, Z, y, 19.7, 0.42, white)
for i in range(20):
    a = i * tau / 20
    x, z = X + 19.1 * sin(a), Z + 19.1 * cos(a)
    ring(x, z, 20.8, 0.68, 29, 0.03, white, 8)
    for j in range(7):
        t = a + tau / 40
        s.block(
            t,
            X * cos(t) - Z * sin(t),
            19 + X * sin(t) + Z * cos(t),
            20.8 + j * 0.61,
            5.5 - j * 0.84,
            0.6,
            0.65,
            white,
        )
    t = a + tau / 40
    s.block(
        t,
        X * cos(t) - Z * sin(t),
        18.55 + X * sin(t) + Z * cos(t),
        23,
        1.2,
        0.4,
        2.6,
        slate,
    )
for j in range(16):

    def roof(t):
        return 26 + 24 * sin(t), 18.55 * cos(t)

    y, r = roof(j * pi / 32)
    Y, R = roof((j + 1) * pi / 32)
    ring(X, Z, y, r, Y, R, red, 80)
ring(X, Z, 45, 7.7, 53, 1.5, ivory)
drum(X, Z, 53, 1.55, 2, grey)


# Cathedral. Gabled nave, transept and apses.
def hall(x, z, w, d, h, rise):
    box(x, z, 0, w, d, h, ivory)
    for j in range(1, int(h / 2)):
        box(x, z, j * 2, w + 0.08, d + 0.08, 0.13, grey)
    for k in [-1, 1]:
        if w > d:
            pts = [
                (x + u * w / 2, y, z + k * v * d / 2)
                for u, v, y in [
                    (-1, 1, h),
                    (1, 1, h),
                    (1, 0, h + rise),
                    (-1, 0, h + rise),
                ]
            ]
        else:
            pts = [
                (x + k * v * w / 2, y, z + u * d / 2)
                for u, v, y in [
                    (-1, 1, h),
                    (1, 1, h),
                    (1, 0, h + rise),
                    (-1, 0, h + rise),
                ]
            ]
        # Standing seams run down both slopes.
        for i in range(1, round(max(w, d) / 2)):
            f = i / round(max(w, d) / 2)

            def rib(u, v):
                a, b, c, e = map(np.asarray, pts)
                return (
                    (a * (1 - u) + b * u) * (1 - v)
                    + (e * (1 - u) + c * u) * v
                    + [0, 0.045, 0]
                )

            g = f + 0.095 / max(w, d)
            s.panel(
                [rib(f, 0), rib(g, 0), rib(g, 1), rib(f, 1)],
                "292a28",
                [(0, 0), (0.1, 0), (0.1, 9), (0, 9)],
            )
        s.panel(pts, slate, [(0, 0), (w, 0), (w, d), (0, d)])
    for k in [-1, 1]:

        def pt(u, h0):
            return (
                (x + k * w / 2, h0, z + u * d / 2)
                if w > d
                else (x + u * w / 2, h0, z + k * d / 2)
            )

        s.panel(
            [pt(-1, h), pt(1, h), pt(0, h + rise), pt(0, h + rise)],
            ivory,
            [(0, 0), (w, 0), (w / 2, rise), (w / 2, rise)],
        )


hall(-5, 0, 88, 35, 13, 4)
hall(16, 0, 24, 64, 16, 4)
hall(-5, 0, 88, 16, 24, 5)
for k in [-1, 1]:
    arcade(16, 0, 11, x=-22, z=k * 17.6, length=54)
    arcade(23, 17, 6, x=-22, z=k * 8.15, length=54)
    drum(16, k * 31, 0, 4.7, 14, ivory)
drum(40, 0, 0, 9.7, 15, ivory)
ring(40, 0, 15, 9.7, 20, 0, slate)
for i, L in enumerate([35, 34, 21, 16]):
    arcade([15, 15, 9, 7][i], 10 + 4.1 * i, 4.1, x=-49.68, length=L, a=-pi / 2)
    box(-49.5, 0, 14.1 + 4.1 * i, 1.8, L, 0.25, white)
    box(-48.65, 0, 10 + 4.1 * i, 1, L, 4.1, grey)
arcade(7, 0, 10, x=-49.6, length=35, a=-pi / 2)
for i in [-1, 0, 1]:
    box(-49.2, 10 * i, 0, 0.46, 3.5, 6.8, black)
drum(16, 0, 23, 11, 6, white)
arcade(32, 26, 4, 11.3, 16, 0)
for j in range(12):
    t, u = j * pi / 24, (j + 1) * pi / 24
    ring(16, 0, 30 + 13 * sin(t), 11.7 * cos(t), 30 + 13 * sin(u), 11.7 * cos(u), grey)
drum(16, 0, 42, 1.25, 3, white)


# Tall recessed openings contrast with the pale horizontal courses.
def window(x, z, y, w, h, a=0):
    def panel(u, v, b, d, c):
        s.block(
            a,
            x * cos(a) - z * sin(a) + u,
            x * sin(a) + z * cos(a),
            y + v,
            b,
            0.13,
            d,
            c,
        )

    panel(0, 0, w, h, black)
    for j in range(6):
        panel(0, h + j * w / 12, w * (1 - ((j + 0.5) / 6) ** 2) ** 0.5, w / 12, black)
    for k in [-1, 1]:
        panel(k * (w / 2 + 0.13), -0.1, 0.19, h + 0.24, white)
    panel(0, -0.28, w + 0.63, 0.22, grey)


for k in [-1, 1]:
    for i in range(16):
        window(-49 + (i + 0.5) * 54 / 16, k * 17.57, 5.5, 0.81, 3.15)
    for i in range(11):
        window(-49 + (2 * i + 1.5) * 54 / 23, k * 8.07, 18.65, 0.86, 2.74)
    for i in range(4):
        window(27.99, k * (18 + 3.8 * i), 6, 1.12, 5, pi / 2)
        window(4.01, k * (18 + 3.8 * i), 6, 1.12, 5, pi / 2)
    for i in range(3):
        window(
            16 + (i - 1) * 2.1,
            k * (31 + 4.7 * cos((i - 1) * 0.46)),
            5,
            0.89,
            4,
            -k * (i - 1) * 0.46,
        )
for i in range(9):
    a = pi * (i + 1) / 10
    window(40 + 9.7 * sin(a), 9.7 * cos(a), 6, 0.92, 4.3, a)
for i in range(20):
    a = (i + 0.5) * tau / 20
    window(X + 18.52 * sin(a), Z + 18.52 * cos(a), 4, 1.35, 4.5, a)
# Camposanto galleries around a courtyard left open to the aerial image.
for k in [-1, 1]:
    hall(-62.25, -79.5 + k * 21.5, 135, 14, 10, 2.8)
    hall(-62.25 + k * 60.5, -79.5, 14, 29, 10, 2.8)
    arcade(24, 0, 9.9, x=-62.25, z=-79.5 + k * 14.3, length=107)
    arcade(6, 0, 9.9, x=-62.25 + k * 53.3, z=-79.5, length=29, a=pi / 2)
arcade(30, 0, 9.9, x=-62.25, z=-50.8, length=135)
v = np.asarray(s.v)
print("midpoint", (v.max(0) + v.min(0)) / 2)
s.export("pisa-395", False, limestone=True)
