"""Exterior studies with architectural dimensions in metres.
OSM ways 878891273, 229726934 and 43977851 (© OpenStreetMap contributors).
https://whc.unesco.org/uploads/nominations/1113.pdf Table 5
https://www.unesco-hist.org/uploads/files/20160125/Fo%20Xiangge-Summer%20Palace.pdf
https://www.scirp.org/pdf/oalib2024%2011null_1111937.pdf
Run with the same environment and destination as build_heritage_monuments.py.
"""

from math import pi, cos, sin, tan
from build_heritage_monuments import Site, tau

wood = "7a3021"
red = "ad3521"
gold = "f4bf56"
teal = "226356"
shadow = "302123"
stone = "d4c6a9"
slate = "464644"


def roof(s, y, outer, inner, rise, tile, ridge):
    # A quadratic eave profile sweeps upward at the eight hip ridges.
    steps = 16

    def p(i, j):
        a = tau * i / 8
        u = j / steps
        r = outer + (inner - outer) * u
        h = (
            y
            + rise * (0.27 * u + 0.73 * u * u)
            + 1.02 * abs(2 * (i % 1) - 1) ** 4 * (1 - u)
        )
        return (
            r
            * (
                (1 - i % 1) * sin(a - i % 1 * pi / 4)
                + i % 1 * sin(a + (1 - i % 1) * pi / 4)
            ),
            h,
            r
            * (
                (1 - i % 1) * cos(a - i % 1 * pi / 4)
                + i % 1 * cos(a + (1 - i % 1) * pi / 4)
            ),
        )

    for i in range(8):
        for k in range(48):
            segment = i + k / 48
            r = i + (k + 1) / 48
            a, b = p(segment, 0), p(r, 0)
            s.panel(
                [(a[0], a[1] - 0.34, a[2]), (b[0], b[1] - 0.34, b[2]), b, a],
                ridge,
                [(0, 0), (0.2, 0), (0.2, 0.34), (0, 0.34)],
            )
            for j in range(steps):
                c = (
                    ridge
                    if k in (0, 47)
                    else tile
                    if k % 2
                    else ("bd7424" if tile == "d98e21" else "38443e")
                )
                s.panel(
                    [p(segment, j), p(r, j), p(r, j + 1), p(segment, j + 1)],
                    c,
                    [(0, 0), (0.2, 0), (0.2, 0.44), (0, 0.44)],
                )
        x = outer * cos(pi / 8)
        s.block(
            (i + 0.5) * pi / 4,
            0,
            x - 1.5,
            y - 0.43,
            2 * x * tan(pi / 8) - 0.5,
            1.15,
            0.37,
            teal,
        )
    s.ring(y - 0.29, outer - 0.35, y - 0.5, inner, wood, 8)


def tower(beijing):
    s = Site()
    base = 20 if beijing else 9.7
    radius = 10.3 if beijing else 14.3
    tile = "d98e21" if beijing else "534f42"
    trim = gold if beijing else "988155"
    # Stone platform, perimeter posts and rails.
    if beijing:
        for j in range(4):
            s.block(0, 0, 0, 5 * j, 35 - j * 0.7, 35 - j * 0.7, 5, "aa9680")
            s.block(0, 0, 0, 5 * j + 4.7, 35.6 - j * 0.7, 35.6 - j * 0.7, 0.3, stone)
        # OSM stairs 534625242/3 and 1414634194. The plan records the
        # approach and two branches, the individual risers are inferred.
        for sign in [-1, 1]:
            for j in range(56):
                x = sign * (19.9 - 0.33 * j)
                y = 8 + 12 * (j + 1) / 56
                s.block(0, x, 21, 0, 0.34, 3.3, y, "ae997b")
                for edge in (19.5, 22.5):
                    s.block(0, x, edge, y, 0.35, 0.21, 0.32, stone)
                    if j % 4 == 0:
                        s.block(0, x, edge, y, 0.22, 0.22, 0.99, stone)
                    s.block(0, x, edge, y + 0.82, 0.36, 0.14, 0.18, stone)
            for j in range(38):
                z = 4.1 + j * 0.41
                y = 8 * (j + 1) / 38
                s.block(0, sign * 19.7, z, 0, 3.2, 0.42, y, "ae997b")
                s.block(0, sign * 21.16, z, y, 0.22, 0.42, 0.48, stone)
            s.block(0, sign * 19.66, 21, 0, 3.25, 3.28, 8, stone)
        s.block(0, 0, 19.4, 0, 3.6, 6.55, 20, "aa9680")
        for j in range(4):
            for i in range(-11, 12):
                if j == 0 and abs(i) < 2:
                    continue
                s.block(j * pi / 2, i * 1.4, 16, base, 0.22, 0.22, 1.23, stone)
            for h in [0.4, 1]:
                if j == 0:
                    for sign in [-1, 1]:
                        s.block(0, sign * 9, 16, base + h, 14, 0.16, 0.13, stone)
                else:
                    s.block(j * pi / 2, 0, 16, base + h, 32.2, 0.16, 0.13, stone)
    else:
        for j in range(4):
            s.course(j * base / 4, 30 - j, 0.01, base / 4, stone, 8)
        for i in range(8):
            a = (i + 0.5) * pi / 4
            for x in range(-10, 11):
                s.block(a, x, 24.8, base, 0.2, 0.22, 1.16, stone)
            s.block(a, 0, 24.8, base + 0.84, 20.6, 0.21, 0.17, stone)
    n = 3 if beijing else 5
    height = 9.55 if beijing else 8.6
    for level in range(n):
        b = base + height * level
        r = radius - level * (0.47 if beijing else 0.78)
        # Exposed galleries with inset window bays and timber bracketing.
        s.course(b, r + 1, 0.01, 0.46, red if beijing else "6f4b37", 8)
        s.ring(b + 0.46, r - 1.7, b + height, r - 1.7, shadow, 8)
        for i in range(8):
            a = (i + 0.5) * pi / 4
            z = r * cos(pi / 8)
            width = 2 * z * tan(pi / 8)
            for j in range(4):
                x = width * (j / 4 - 0.5)
                s.block(a, x, z, b + 0.37, 0.38, 0.38, height - 0.7, red)
                s.block(a, x, z, b + 0.5, 0.6, 0.6, 0.52, stone)
                for k in range(3):
                    s.block(
                        a,
                        x,
                        z + 0.19 * k,
                        b + height - 2.03 + k * 0.33,
                        0.7 + k * 0.34,
                        0.88 + k * 0.5,
                        0.28,
                        teal if k != 1 else gold,
                    )
            for j in range(16):
                x = (j / 16 - 0.5) * width
                s.block(a, x, z + 0.8, b + 0.43, 0.105, 0.11, 1.17, red)
                s.block(a, x * 0.82, z - 1.5, b + 1.1, 0.092, 0.13, 4.4, wood)
            for dy in [0.84, 1.48]:
                s.block(a, 0, z + 0.8, b + dy, width + 0.57, 0.18, 0.12, red)
            for dy in [1.2, 3.45, 5.32]:
                s.block(a, 0, z - 1.5, b + dy, width * 0.82, 0.17, 0.13, red)
            s.block(a, 0, z, b + height - 2.41, width, 0.5, 0.57, teal)
            s.block(a, 0, z, b + height - 1.8, width, 0.6, 0.13, gold)
        top = b + height - 1.1
        if beijing and level == 0:
            roof(s, b + 4.62, r + 3.35, r - 0.5, 2.49, tile, trim)
        final = level == n - 1
        roof(
            s,
            top,
            r + 3.98,
            0.24 if final else r - 1.1,
            10.2 if beijing and final else 6.6 if final else 3.15,
            tile,
            trim,
        )
    tip = 61 if beijing else 71.679
    start = top + (10.2 if beijing else 6.6)
    s.ring(start, 0.48, tip, 0.065, gold, 32)
    for j in range(6 if beijing else 12):
        h = start + j * (tip - start) / 15
        s.course(h, 1.04 - 0.059 * j, 0.06, 0.17, trim, 32)
    s.export("foxiang-880" if beijing else "leifeng-1334", False)


def tulou():
    s = Site()
    for outside, inside, levels, bays in [
        (36.5, 24, 4, 72),
        (21, 15, 2, 42),
        (13.5, 9, 1, 30),
        (5, 2, 1, 16),
    ]:
        h = levels * 3.15
        n = bays * 3
        mid = (outside + inside) / 2
        s.ring(0, outside, h, outside - 0.22, "c49361", n)
        s.ring(0, inside + 1.58, h, inside + 1.58, wood, n)
        s.ring(0, outside + 0.06, 1.07, outside + 0.06, "826e57", n)
        s.ring(h, outside + 1.26, h + 2.05, mid, slate, n)
        s.ring(h + 2.05, mid, h, inside - 0.73, "535351", n)
        s.course(h + 1.96, mid + 0.16, mid - 0.16, 0.23, shadow, n)
        s.course(h - 0.25, outside + 1.26, inside - 0.73, 0.25, wood, n)
        for j in range(bays):
            a = tau * j / bays
            if levels == 4:
                for k in [2, 3]:
                    s.block(
                        a, 0, outside - 0.13, k * 3.15 + 1.02, 0.72, 0.16, 1.03, shadow
                    )
                    s.block(
                        a, 0, outside - 0.03, k * 3.15 + 0.92, 0.86, 0.15, 0.13, wood
                    )
            s.block(a, 0, inside, 0, 0.19, 0.2, h, red)
            for k in range(levels):
                y = 3.15 * k
                s.block(a, 0, inside + 1.5, y, 1.12, 0.25, 2.32, shadow)
                s.block(
                    a,
                    0,
                    inside,
                    y + 2.85,
                    inside * tau / bays + 0.15,
                    0.44,
                    0.26,
                    "bf6236",
                )
                if k:
                    for t in [0.18, 1.08]:
                        s.block(
                            a,
                            0,
                            inside,
                            y + t,
                            inside * tau / bays + 0.12,
                            0.18,
                            0.12,
                            wood,
                        )
                    for segment in [-1, 1]:
                        s.block(
                            a,
                            segment * inside * pi / (2 * bays),
                            inside,
                            y,
                            0.09,
                            0.13,
                            1,
                            wood,
                        )
        for k in range(levels):
            s.course(k * 3.15, inside + 1.6, inside - 0.08, 0.14, "a9855a", n)
    # Light plaster portal and red trim on the outward-facing earthen wall.
    for z, w, h, c in [
        (36.56, 7.4, 6.75, "ead7b0"),
        (36.61, 6.7, 6.2, red),
        (36.67, 6.15, 5.92, "f3ddbb"),
    ]:
        s.block(0, 0, z, 0, w, 0.12, h, c)
    s.block(0, 0, 36.77, 0, 3.42, 0.22, 4.17, shadow)
    s.block(0, 0, 36.78, 5.02, 2.73, 0.17, 0.58, wood)
    s.block(0, 0, 36.71, 4.29, 5.14, 1.56, 0.43, slate)
    s.export("chengqi-1113", False)


tower(True)
tower(False)
tulou()
