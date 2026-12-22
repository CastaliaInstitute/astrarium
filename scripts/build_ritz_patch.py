# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "rasterio"]
# ///
"""Build the Ritz-Carlton Reality View landing patch: island DEM and aerial.

Writes parent-pwa/models/landmarks/ritz-carlton-grand-cayman-dem.tif
(1024x1024 float32, EPSG:4326, Terrarium z14 heights, ocean pushed below the
simulator's opaque sea) and -aerial.webp (Esri World Imagery z17 mosaic).
"""
import math
import io
import concurrent.futures as cf
import urllib.request
import numpy as np
from PIL import Image

LAT0, LON0 = 19.33590, -81.38100
KM = 3.2
dlon = KM * 1000 / (111320 * math.cos(math.radians(LAT0)))
dlat = KM * 1000 / 111320
west, east = LON0 - dlon, LON0 + dlon
south, north = LAT0 - dlat, LAT0 + dlat


def tll(lat, lon, z):
    n = 2 ** z
    x = (lon + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return x, y


def fetch(url, decode):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(
                    url, headers={'User-Agent': 'atlas-projector-dev'}), timeout=30) as r:
                return decode(r.read())
        except Exception:
            if attempt == 2:
                raise


def fetch_tiles(z, kind):
    x0, y0 = tll(north, west, z)
    x1, y1 = tll(south, east, z)
    tx0, ty0 = math.floor(x0), math.floor(y0)
    tx1, ty1 = math.floor(x1), math.floor(y1)
    jobs = [(tx, ty) for ty in range(ty0, ty1 + 1) for tx in range(tx0, tx1 + 1)]
    grids = {}

    def one(job):
        tx, ty = job
        if kind == 'terrarium':
            url = f"https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{tx}/{ty}.png"

            def decode(data):
                img = np.asarray(Image.open(io.BytesIO(data)).convert('RGB'), float)
                return img[:, :, 0] * 256 + img[:, :, 1] + img[:, :, 2] / 256 - 32768
        else:
            url = ("https://server.arcgisonline.com/ArcGIS/rest/services/"
                   f"World_Imagery/MapServer/tile/{z}/{ty}/{tx}")

            def decode(data):
                return Image.open(io.BytesIO(data))
        return (tx, ty), fetch(url, decode)

    with cf.ThreadPoolExecutor(12) as ex:
        for (tx, ty), value in ex.map(one, jobs):
            grids[(tx, ty)] = value
    print(kind, 'tiles', len(grids), 'range',
          tx0, ty0, '->', tx1, ty1)
    return (tx0, ty0, tx1, ty1), grids


# ------------------------------------------------------------------- DEM tif
TERR_Z = 14
(TX0, TY0, TX1, TY1), grids = fetch_tiles(TERR_Z, 'terrarium')
N = 1024
lons = np.linspace(west, east, N)
lats = np.linspace(north, south, N)
dem = np.zeros((N, N), np.float32)
for j, lat in enumerate(lats):
    row = np.empty(N, np.float32)
    for i, lon in enumerate(lons):
        x, y = tll(lat, lon, TERR_Z)
        tx, ty = math.floor(x), math.floor(y)
        grid = grids.get((tx, ty))
        row[i] = 0.0 if grid is None else 0.0
        if grid is None:
            continue
        px = min(max(x - tx * 256, 0), 255 - 1e-6)
        py = min(max(y - ty * 256, 0), 255 - 1e-6)
        c, r = int(px), int(py)
        fx, fy = px - c, py - r
        row[i] = ((1 - fy) * ((1 - fx) * grid[r, c] + fx * grid[r, c + 1])
                  + fy * ((1 - fx) * grid[r + 1, c] + fx * grid[r + 1, c + 1]))
    dem[j] = row
print('raw dem range', round(float(dem.min()), 2), round(float(dem.max()), 2))
dem[dem <= 0.25] = -1.5
dem = np.clip(dem, -1.5, 60)

import rasterio
from rasterio.transform import from_bounds

with rasterio.open(
        'parent-pwa/models/landmarks/ritz-carlton-grand-cayman-dem.tif', 'w',
        driver='GTiff', width=N, height=N, count=1, dtype='float32',
        crs='EPSG:4326',
        transform=from_bounds(west, south, east, north, N, N),
        compress='deflate') as dst:
    dst.write(dem, 1)
print('dem tif written', round(float(dem.min()), 2), round(float(dem.max()), 2))

# --------------------------------------------------------------- aerial webp
AIR_Z = 17
(TX0, TY0, TX1, TY1), images = fetch_tiles(AIR_Z, 'imagery')
W, H = (TX1 - TX0 + 1) * 256, (TY1 - TY0 + 1) * 256
mosaic = Image.new('RGB', (W, H))
for (tx, ty), image in images.items():
    mosaic.paste(image, ((tx - TX0) * 256, (ty - TY0) * 256))
mosaic = mosaic.resize((4096, 4096), Image.LANCZOS)
mosaic.save('parent-pwa/models/landmarks/ritz-carlton-grand-cayman-aerial.webp',
            quality=82, method=4)
print('aerial webp written', W, H, '->', 4096)
