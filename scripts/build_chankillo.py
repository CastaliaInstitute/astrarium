"""Thirteen Towers. Pass the surfaces directory. Requires rasterio plus the
build_heritage_monuments environment. OSM way 157857600 and aerial alignment.
Ghezzi and Ruggles https://whc.unesco.org/document/177744#page=232
Individual tower heights, widths, courses and stair geometry are illustrative.
"""

from pathlib import Path
import base64, math, sys, json, urllib.request
import numpy as np
import rasterio
from rasterio.windows import Window
from build_heritage_monuments import Site

out = Path(sys.argv[1])
file = Path("/tmp/S10_00_W079.tif")
tile = "Copernicus_DSM_COG_10_S10_00_W079_00_DEM"
if not file.exists():
    urllib.request.urlretrieve(
        f"https://copernicus-dem-30m.s3.amazonaws.com/{tile}/{tile}.tif", file
    )
lat, lon = -9.56125, -78.22742
with rasterio.open(file) as d:
    i, j = d.index(lon, lat)
    grid = d.read(1, window=Window(j - 48, i - 48, 97, 97), masked=True)
    assert not grid.mask.any() and grid.min() > 0
    west, south = d.xy(i + 48, j - 48)
    grid = grid.data[::-1].astype("<f4")
    # Carry the measured crest with its placement even offline.
    core = base64.b64encode(grid[32:65, 32:65].tobytes()).decode()
dx = 111195 * math.cos(math.radians(lat))


def elevation(x, z):
    c = (lon + x / dx - west) * 3600
    r = (lat - z / 111195 - south) * 3600
    x0, y0 = int(c), int(r)
    a, b = c - x0, r - y0
    return float(
        np.array([1 - b, b]) @ grid[y0 : y0 + 2, x0 : x0 + 2] @ np.array([1 - a, a])
    )


s = Site()
# North to south, westward bend at the southern end. ~4.9 m clear gaps.
centres = [
    (-10, -99),
    (-9, -83),
    (-9, -67),
    (-8, -51),
    (-7, -35),
    (-6, -19),
    (-5, -3),
    (-4, 13),
    (-4, 29),
    (-5, 45),
    (-8, 61),
    (-13, 76),
    (-21, 90),
]
for i, (x, z) in enumerate(centres):
    H = elevation(x, z)
    angle = [
        0.06,
        0.04,
        0.04,
        0.06,
        0.07,
        0.06,
        0.06,
        0.04,
        -0.03,
        -0.13,
        -0.25,
        -0.41,
        -0.56,
    ][i]
    w = [10, 10, 9, 9, 9, 8, 9, 9, 10, 10, 10, 10, 11][i]
    height = [5.6, 5.3, 4.8, 4.2, 3.7, 3.3, 3.2, 3.3, 3.5, 3.6, 4, 4.5, 5][i]
    # Bound the exposed height on the downhill side, including the summit cap.
    corners = [
        elevation(
            x + u * math.cos(angle) + v * math.sin(angle),
            z + v * math.cos(angle) - u * math.sin(angle),
        )
        for u in (-w / 2, w / 2)
        for v in (-5.55, 5.55)
    ]
    height = min(height, 5.78 + min(corners) - H)
    assert height >= 2 and H + height > max(corners)
    a = len(s.v)
    # Slightly wider foundation courses at the base.
    for k in range(3):
        s.block(
            angle,
            0,
            0,
            H - 0.48 + k * 0.27,
            w + 0.42 - 0.12 * k,
            11.52 - 0.12 * k,
            0.27,
            "856b4a",
        )

    def box(X, Z, Y, W, D, B, c):
        s.block(angle, X, Z, H + Y, W, D, B, c)

    # Below-ground skirts intersect the curved terrain on both sides.
    box(0, 0, -4, w, 5.9, 4 + height, "a98761")
    for side in [-1, 1]:
        for k in [-1, 1]:
            box(
                k * (w / 4 + 0.56),
                side * 4.25,
                -4,
                w / 2 - 1.12,
                2.6,
                4 + height,
                "c1a179",
            )
        for k in range(16):
            h = height * (k + 1) / 16
            box(
                0,
                side * (5.55 - (k + 0.5) * 2.6 / 16),
                -3,
                2.24,
                2.6 / 16,
                h + 3,
                "cfb28b",
            )
        for k in range(3):
            box(
                side * w / 2, 0, height * (0.28 + 0.25 * k), 0.055, 10.9, 0.08, "8d714f"
            )
    box(0, 0, height - 0.015, w, 5.9, 0.09, "d8bb91")
    for j in range(a, len(s.v)):
        X, Y, Z = s.v[j]
        s.v[j] = (X + x, Y, Z + z)
v = np.array(s.v)
X, Y, Z = (v.min(0) + v.max(0)) / 2
s.export("chankillo-1624", True)
anchor = dict(
    lat=lat - Z / 111195,
    lon=lon + X / dx,
    elevationMetres=Y,
    basis="Approximate ridge alignment · OpenStreetMap way 157857600",
    elevationGrid=dict(
        url="data:application/octet-stream;base64," + core,
        width=33,
        height=33,
        west=west + 32 / 3600,
        south=south + 32 / 3600,
        lonStep=1 / 3600,
        latStep=1 / 3600,
        blendCells=7,
    ),
)
(out / "chankillo.js").write_text(
    "export const ridge = " + json.dumps(anchor, indent=2) + ";\n"
)
