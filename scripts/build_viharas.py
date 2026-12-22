"""Metric plan studies. Run in build_heritage_monuments environment plus
mapbox-earcut. Plans © OpenStreetMap contributors, ODbL. Sources:
https://whc.unesco.org/en/list/322
https://www.isro.gov.in/media_isro/pdf/Publications/book/Atlasfinal28pril_2023spread.pdf#page=19
"""

import math, sys, json, urllib.request
from pathlib import Path
from xml.etree import ElementTree as ET
import numpy as np
from mapbox_earcut import triangulate_float64
from build_heritage_monuments import Site


def plan(id, lat, lon, box):
    p = Path(f"/tmp/masonry{id}.osm")
    if not p.exists():
        urllib.request.urlretrieve(
            "https://api.openstreetmap.org/api/0.6/map?bbox=" + box, p
        )
    t = ET.parse(p)
    nodes = {
        n.get("id"): (
            (float(n.get("lon")) - lon) * 100800,
            (lat - float(n.get("lat"))) * 111195,
        )
        for n in t.findall("node")
    }
    return {
        int(e.get("id")): [nodes[n.get("ref")] for n in e.findall("nd")][:-1]
        for e in t.findall("way")
        if e.find("tag[@k='historic'][@v='ruins']") is not None
    }


brick, lip, dark, paving = "a55939", "c78354", "6d392c", "b07957"


def slab(poly, y, h, c, hole=None):
    xy = np.array(poly + (hole or []), dtype=float)
    ends = [len(poly)] + ([len(xy)] if hole else [])
    for a, b in zip(poly, poly[1:] + poly[:1]):
        d = math.dist(a, b)
        s.panel(
            [(x, Y, z) for (x, z), Y in [(a, y), (b, y), (b, y + h), (a, y + h)]],
            c,
            [(0, 0), (d, 0), (d, h), (0, h)],
        )
    for i, j, k in triangulate_float64(xy, np.array(ends, dtype="uint32")).reshape(
        -1, 3
    ):
        t = [xy[l] for l in [i, j, k, k]]
        s.panel([(x, y + h, z) for x, z in t], c, t)


def row(a, x, z, length, n, depth, h):
    def block(X, Z, w, d, H, c=brick, y=0):
        s.block(a, x + X, z + Z, y, w, d, H, c)

    step = length / n
    block(0, 0, length, depth, 0.32, paving)
    block(0, depth / 2, length, 0.95, h, dark)
    block(0, depth / 2, length + 0.08, 1, h * 0.035, lip, h)
    for i in range(n + 1):
        X = i * step - length / 2
        block(X, 0, 0.63, depth, h * 0.88)
        block(X, 0, 0.68, depth, 0.1, lip, h * 0.88)
        if i < n:
            for sign in [-1, 1]:
                block(
                    X + step / 2 + sign * (step + 1.2) / 4,
                    -depth / 2,
                    (step - 1.2) / 2,
                    0.74,
                    h * 0.76,
                )
            block(X + step / 2, -depth / 2 - 1.38, step, 2.2, 0.21, paving)


def export(name, lat, lon):
    q = np.array(s.v)
    x, y, z = (q.min(axis=0) + q.max(axis=0)) / 2
    print("anchor", lat - z / 111195, lon + x / 100800)
    s.export(name, True)


s = Site()
ways = plan(322, 25.031424, 88.978166, "88.973,25.027,88.981,25.035")
# 177 cells in four wings, interrupted by north entrance.
start = len(s.v)
for i in [0, 1, 3]:
    row(i * math.pi / 2, 0, 135, 261, 45, 10, 1.9)
for k in [-1, 1]:
    row(math.pi, k * 70, 135, 121, 21, 10, 1.9)
    s.block(math.pi, 9 * k, 139, 0, 9, 24, 3.6, brick)
    s.block(math.pi, 9 * k, 139, 3.6, 9.4, 24.2, 0.22, lip)
a = 0.111
for j in range(start, len(s.v)):
    x, y, z = s.v[j]
    s.v[j] = (
        x * math.cos(a) - z * math.sin(a) - 128,
        y,
        z * math.cos(a) + x * math.sin(a) + 22,
    )
# Outlines recorded for outlying ruins, excluding perimeter and shrine.
for k, poly in ways.items():
    if k in [397276965, 1421924783]:
        continue
    for u, v in zip(poly, poly[1:] + poly[:1]):
        X, Z = np.subtract(v, u)
        angle = math.atan2(-Z, X)
        x, z = np.add(u, v) / 2
        s.block(
            angle,
            x * math.cos(angle) - z * math.sin(angle),
            z * math.cos(angle) + x * math.sin(angle),
            0,
            math.hypot(X, Z),
            0.67,
            0.98,
            brick,
        )
base = ways[397276965]
for scale, y, h in [(1, 0, 4), (0.79, 4, 5), (0.57, 9, 5.5)]:
    for delta, lo, rise, c in [
        (0, 0, h - 0.5, brick),
        (0.008, h - 0.5, 0.25, dark),
        (0.015, h - 0.25, 0.25, lip),
    ]:
        slab(
            [
                (-129 + (x + 129) * (scale + delta), 36 + (z - 36) * (scale + delta))
                for x, z in base
            ],
            y + lo,
            rise,
            c,
        )
    # Low rims follow the stepped outline rather than a plain planar shelf.
    for A, B in zip(base, base[1:] + base[:1]):
        X, Z = np.subtract(B, A)
        angle = math.atan2(-Z, X)
        x, z = np.add(A, B) / 2
        x, z = -129 + (x + 129) * scale, 36 + (z - 36) * scale
        s.block(
            angle,
            x * math.cos(angle) - z * math.sin(angle),
            z * math.cos(angle) + x * math.sin(angle),
            y + h,
            math.hypot(X, Z) * scale,
            0.72,
            0.46,
            brick,
        )
# Upper terrace and shaft, https://ignca.gov.in/Asi_data/50352.pdf#page=250
start = len(s.v)
s.block(0, 0, 0, 14.5, 22.2, 22.2, 0.31, paving)
for side in [-1, 1]:
    for y, h, r, c in [
        (14.81, 4.6, 7.8, brick),
        (19.41, 0.4, 7.9, dark),
        (19.81, 1.49, 7.65, brick),
    ]:
        s.block(0, side * (r + 2) / 2, 0, y, r - 2, r * 2, h, c)
        s.block(0, 0, side * (r + 2) / 2, y, 4, r - 2, h, c)
    for k in range(4):
        a = k * math.pi / 2
        s.block(a, side * 4.8, 15.6, 14.5, 1, 9, 1.45, brick)
        s.block(a, side * 3.3, 20, 14.5, 4, 0.85, 1.26, brick)
        s.block(a, side * 8, 10.4, 14.81, 4.9, 0.91, 0.82, dark)
        for j in range(4):
            s.block(a, side * (1.2 + j * 0.82), 18.6, 14.5, 0.48, 0.48, 0.32, lip)
for j in range(start, len(s.v)):
    x, y, z = s.v[j]
    s.v[j] = (
        x * math.cos(0.111) - z * math.sin(0.111) - 129,
        y,
        z * math.cos(0.111) + x * math.sin(0.111) + 36,
    )
for i in range(24):
    s.block(0, -123, -28 + i * 0.49, 0, 8, 0.5, (i + 1) * 0.19, lip)
export("paharpur-322", 25.031424, 88.978166)

s = Site()
ways = plan(1502, 25.136467, 85.4437, "85.440,25.132,85.448,25.140")
for k, poly in ways.items():
    p = np.array(poly)
    x, z = (p.min(0) + p.max(0)) / 2
    a = -0.13
    if k in [
        76585088,
        76585089,
        76585090,
        76585092,
        76585093,
        76585098,
        76585105,
        76585106,
    ]:
        # Align to local axes and leave an entrance in the western wing.
        first = len(s.v)
        d = 17 if k == 76585088 else 22
        hole = [
            (
                x + u * math.cos(a) + v * math.sin(a),
                z + v * math.cos(a) - u * math.sin(a),
            )
            for u, v in [(-19, -d + 7), (-19, d - 7), (19, d - 7), (19, -d + 7)]
        ]
        slab(poly, 0, 0.58, dark, hole)
        first = len(s.v)
        for side in [-1, 1]:
            row(0 if side == 1 else math.pi, 0, d, 61, 9, 8, 2.6)
        row(math.pi / 2, 0, 26, 2 * d - 9, 5, 8, 2.85)
        for sign in [-1, 1]:
            row(-math.pi / 2, sign * d / 2, 26, d - 6, 2, 8, 2.65)
        s.block(0, 18, 0, 0, 6, 9, 3.6, brick)
        s.block(0, -1, 0, -0.58, 41, 2, 0.86, paving)
        for side in [-1, 1]:
            for j in range(-4, 5):
                s.block(0, j * 4, side * (d - 6), 0, 0.78, 0.78, 1.05, brick)
                s.block(0, j * 4, side * (d - 6), 1.05, 0.96, 0.96, 0.17, lip)
            for j in range(5):
                s.block(0, 14 - j * 0.6, side * 1.5, 0, 0.6, 3, 1.65 - j * 0.29, brick)
        for j in range(first, len(s.v)):
            u, y, v = s.v[j]
            s.v[j] = (
                x + u * math.cos(a) + v * math.sin(a),
                y + 0.58,
                z + v * math.cos(a) - u * math.sin(a),
            )
    else:
        slab(poly, 0, 0.58, dark)
        tall = k == 76585091
        for level in range(5 if tall else 3):
            f = 0.88 - level * 0.145
            outline = [(x + (u - x) * f, z + (v - z) * f) for u, v in poly]
            h = 2.5 if tall else 1.55
            slab(outline, 0.58 + level * h, h - 0.16, brick)
            slab(outline, 0.58 + (level + 1) * h - 0.16, 0.16, lip)
export("nalanda-1502", 25.136467, 85.4437)
