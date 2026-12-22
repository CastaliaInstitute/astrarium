"""Borobudur exterior. Run like build_heritage_monuments.py.
OSM ways © OpenStreetMap contributors ODbL, local metres east and south.
https://whc.unesco.org/en/list/592/
https://repositori.kemendikdasmen.go.id/4189/1/6.KAJIAN%20PENANGANAN%20NAT%20SELAS...pdf
35.4 m overall. Intermediate heights, parapets, openings and finials illustrative.
"""

from build_heritage_monuments import Site, tau
from math import sin, cos, hypot, atan2
import xml.etree.ElementTree as ET
import urllib.request
from pathlib import Path

src = Path("/tmp/masonry592.osm")
if not src.exists():
    urllib.request.urlretrieve(
        "https://api.openstreetmap.org/api/0.6/map?bbox=110.201,-7.610,110.206,-7.605",
        src,
    )
doc = ET.parse(src)
nodes = {
    n.get("id"): (
        (float(n.get("lon")) - 110.203818) * 110330,
        (-7.60794 - float(n.get("lat"))) * 110594,
    )
    for n in doc.findall("node")
}
ways = {
    int(w.get("id")): [nodes[n.get("ref")] for n in w.findall("nd")]
    for w in doc.findall("way")
}
s = Site()
stone, light, dark, grey = "534f47", "827868", "292824", "45443c"


def block(x, z, y, w, d, h, c, a=0):
    s.block(a, x * cos(a) - z * sin(a), x * sin(a) + z * cos(a), y, w, d, h, c)


def terrace(way, y, h, rail):
    p = ways[way]
    for (x, z), (u, v) in zip(p, p[1:]):
        length = hypot(u - x, v - z)
        a = atan2(z - v, u - x)
        X, Z = (x + u) / 2, (z + v) / 2
        s.panel(
            [(x, y, z), (u, y, v), (u, h, v), (x, h, z)],
            stone,
            [(0, y), (length, y), (length, h), (0, h)],
        )
        s.panel(
            [(x, h, z), (u, h, v), (0, h, 0), (0, h, 0)],
            grey,
            [(x, z), (u, v), (0, 0), (0, 0)],
        )
        for base, thick, c in [
            (y, 0.21, grey),
            (h - 0.43, 0.14, dark),
            (h - 0.28, 0.28, light),
        ]:
            block(X, Z, base, length + 0.14, 0.39, thick, c, a)
        if not rail:
            continue
        n = max(1, round(length / 2.85))
        for j in range(n):
            k = (j + 0.5) / n
            px, pz = x + (u - x) * k, z + (v - z) * k
            if min(abs(px), abs(pz)) < 2.6:
                continue
            for dy, w, d, dh, c in [
                (0, length / n + 0.04, 0.83, 1.14, stone),
                (1.13, length / n + 0.1, 0.98, 0.18, light),
                (1.31, 1.25, 0.93, 0.52, grey),
                (1.83, 1.45, 1.06, 0.17, light),
                (2, 0.91, 0.83, 0.25, stone),
            ]:
                block(px, pz, h + dy, w, d, dh, c, a)
            s.ring(h + 2.25, 0.39, h + 3.02, 0.045, stone, 8, centre=(px, pz))


levels = [0, 2.1, 5.6, 9.1, 12.6, 16.1, 18.3, 19.6, 20.9, 22.2]
for i, w in enumerate(
    [
        122741626,
        888702919,
        888702918,
        888702917,
        888702916,
        888702915,
        570627807,
        570627808,
        570627809,
    ]
):
    terrace(w, levels[i], levels[i + 1], 1 <= i <= 4)
for k in range(4):
    a = k * tau / 4
    for i, (outer, inner) in enumerate(
        zip(
            [60.5, 57, 48, 43, 39, 35, 29, 24, 18], [57, 48, 43, 39, 35, 29, 24, 18, 12]
        )
    ):
        n = round((levels[i + 1] - levels[i]) / 0.19)
        for j in range(n):
            z = outer - (outer - inner) * (j + 0.5) / n
            h = (levels[i + 1] - levels[i]) * (j + 1) / n
            s.block(a, 0, z, levels[i], 3.6, (outer - inner) / n + 0.05, h, light)
            for sign in [-1, 1]:
                s.block(
                    a,
                    sign * 1.9,
                    z,
                    levels[i],
                    0.37,
                    (outer - inner) / n + 0.06,
                    h + 0.53,
                    grey,
                )


def bell(x, z, y, scale, style):
    def ring(h, r, H, R, c, n=24):
        s.ring(y + h * scale, r * scale, y + H * scale, R * scale, c, n, centre=(x, z))

    # Soft contact shading where the stone base meets the paving.
    start = len(s.v)
    ring(0.014, 1.62, 0.014, 1.91, "22221e" if style else "51493e")
    for j in range(start, len(s.v), 4):
        s.c[j + 2] = s.c[j + 3] = [69, 68, 60, 255] if style else [130, 120, 104, 255]
    for h, r, H, R, c in [
        (0, 1.65, 0.22, 1.65, grey),
        (0.22, 1.65, 0.35, 1.46, light),
        (0.35, 1.46, 0.55, 1.42, stone),
        (0.55, 1.42, 0.64, 1.52, light),
        (2.29, 0.72, 2.45, 0.46, stone),
        (2.45, 0.46, 2.55, 0.53, light),
        (2.55, 0.53, 2.69, 0.37, grey),
        (2.69, 0.37, 3.85, 0.025, stone),
    ]:
        ring(h, r, H, R, c, 64 if not style else 24)
    if style:
        ring(0.64, 1.1, 2.29, 0.49, "161511")
    for row, (r, R) in enumerate(
        zip([1.52, 1.41, 1.25, 1.04], [1.41, 1.25, 1.04, 0.72])
    ):
        h = 0.64 + row * 0.4125
        if not style:
            ring(h, r, h + 0.4125, R, stone, 64)
            continue
        for j in range(18):

            def point(u, v):
                a = tau * (j + u) / 18
                radius = (r + (R - r) * v) * scale
                return (
                    x + radius * sin(a),
                    y + (h + 0.4125 * v) * scale,
                    z + radius * cos(a),
                )

            outer = [(0, 0), (1, 0), (1, 1), (0, 1)]
            inner = (
                [(0.5, 0.08), (0.87, 0.5), (0.5, 0.92), (0.13, 0.5)]
                if style == 1
                else [(0.24, 0.21), (0.76, 0.21), (0.76, 0.79), (0.24, 0.79)]
            )
            for i in range(4):
                q = [outer[i - 1], outer[i], inner[i], inner[i - 1]]
                s.panel(
                    [point(*uv) for uv in q],
                    stone,
                    [(a * 0.37, b * 0.37) for a, b in q],
                )


for i, n in enumerate([32, 24, 16]):
    for j in range(n):
        a = tau * (j + 0.5) / n
        radius = [23, 16.85, 11.3][i]
        bell(radius * sin(a), radius * cos(a), levels[7 + i], 1, 2 if i == 2 else 1)
s.ring(22.2, 8.9, 23, 8.9, stone)
s.ring(23, 8.9, 23, 0, light)
bell(0, 0, 23, 12.4 / 3.85, 0)
s.export("borobudur-592", False, limestone=True)
