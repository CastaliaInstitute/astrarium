"""Tikal exterior studies. Dimensions from Oswaldo Gómez, 1998, table p. 7
https://www.mesoweb.com/Simposio/pdf/11/Gomez.1998.pdf
Alignment from OSM ways 157387707 and 157387708 (© OpenStreetMap contributors).
Use build_heritage_monuments.py's environment and output directory.
"""

from build_heritage_monuments import Site

s = Site()
stone, cap, shadow = "b8ab8b", "d4c7a7", "514a39"


def temple(first):
    start = len(s.v)
    width, depth, h, top = (38.6, 39.3, 29.2, 45) if first else (37.6, 41, 17.9, 39)
    tiers = (
        [3.32, 3.09, 3.10, 3, 2.9, 2.85, 3.05, 3, 3, 1.9]
        if first
        else [6.25, 6.1, 5.60]
    )

    def block(x, z, y, w, d, dy, c=stone):
        s.block(0, x, z, y, w, d, dy, c)

    # Inset corners and battered terrace walls. Side lengths of the upper
    # platform and the crown profile are estimates.
    def terrace(y, level, w, d, batter, c, z=0):
        def outline(r):
            a, b = w / 2 - r, d / 2 - r
            t = min(1.3, a * 0.18, b * 0.18)
            return [
                (x, y0, z + v)
                for x, v in [
                    (-a + t, b),
                    (a - t, b),
                    (a - t, b - t),
                    (a, b - t),
                    (a, -b + t),
                    (a - t, -b + t),
                    (a - t, -b),
                    (-a + t, -b),
                    (-a + t, -b + t),
                    (-a, -b + t),
                    (-a, b - t),
                    (-a + t, b - t),
                ]
                for y0 in [y + (level if r else 0)]
            ]

        low, high = outline(0), outline(batter)
        for k in range(len(low)):
            j = (k + 1) % len(low)
            length = max(abs(low[k][i] - low[j][i]) for i in (0, 2))
            s.panel(
                [low[k], low[j], high[j], high[k]],
                c,
                [(0, y), (length, y), (length, y + level), (0, y + level)],
            )
        a, b = w - 2 * batter, d - 2 * batter
        t = min(1.3, a * 0.09, b * 0.09)
        block(0, z, y + level - 0.08, a, b - 2 * t, 0.08, c)
        for sign in [-1, 1]:
            block(0, z + sign * (b - t) / 2, y + level - 0.08, a - 2 * t, t, 0.08, c)

    y = 0
    for i, height in enumerate(tiers):
        dy = height * h / sum(tiers)
        w = width - (width - (15 if first else 21)) * y / h
        d = depth - (depth - (12 if first else 17)) * y / h
        r = dy * (0.27 if first else 0.46)
        terrace(y, dy - 0.32, w, d, r, stone if i % 2 else "ad9f82")
        terrace(y + dy - 0.32, 0.32, w - 2 * r + 0.44, d - 2 * r + 0.44, 0.025, cap)
        # Shade the recessed masonry beneath the projecting course.
        terrace(
            y + dy - 0.44, 0.12, w - 2 * r + 0.08, d - 2 * r + 0.08, 0.012, "796e56"
        )
        y += dy
    # Continuous stairs down to the plaza, with stepped cheek walls.
    n = round(h / 0.305)
    run = (23.6 - (6 if first else 8)) / n
    for i in range(n):
        z = 23.6 - (i + 0.5) * run
        high = (i + 1) * h / n
        block(0, z, 0, 6.6, run, high, cap)
        for side in (-1, 1):
            block(side * 3.78, z, 0, 0.96, run, high + 0.48, stone)
    if not first:
        terrace(y, 2.3, 19, 13, 0.7, cap, -1)
        for i in range(8):
            block(0, 7 - 0.25 * i, y, 6.6, 0.25, (i + 1) * 2.3 / 8, stone)
        y += 2.3
    w, d = (11, 8) if first else (14, 9.4)
    # Deep door reveal and projecting cornices.
    block(0, -2, y, w, d - 2, 4.6)
    block(0, d / 2 - 2, y, 2.4, 0.12, 4.6, "231e16")
    for k in [-1, 1]:
        block(k * (w + 2.4) / 4, d / 2 - 2, y, (w - 2.4) / 2, 2, 4.6)
    for level, offset, dy, c in [
        (4.6, 0.6, 0.45, cap),
        (5, 0, 2.45, stone),
        (7.45, 0.45, 0.42, cap),
    ]:
        block(0, -1, y + level, w + offset, d + offset, dy, c)
    y += 7.87
    for j in range(5):
        t = (top - y) / (5 - j)
        size = w * (0.82 - 0.074 * j)
        block(0, -2, y, size, 4 - j * 0.38, t, stone)
        for k in [-1, 1]:
            block(
                k * size * 0.34,
                0.03 - 0.19 * j,
                y + 0.07,
                size * 0.16,
                0.32,
                t - 0.12,
                "9a8d72",
            )
            block(
                k * size * 0.23,
                0.12 - 0.19 * j,
                y + 0.09,
                size * 0.055,
                0.35,
                t - 0.18,
                cap,
            )
        block(0, 0.08 - 0.19 * j, y + 0.12, size * 0.34, 0.43, t - 0.23, "b6a57e")
        block(0, 0.32 - 0.19 * j, y + 0.13, size * 0.22, 0.16, 0.28, stone)
        y += t
    # Local +Z is the stair side. The stairways face each other.
    side = 1 if first else -1
    for i in range(start, len(s.v)):
        x, y, z = s.v[i]
        s.v[i] = (side * (58.8 - z), y, side * x)


temple(True)
temple(False)
s.export("tikal-64", True)
