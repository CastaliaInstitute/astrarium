#!/usr/bin/env python3
"""Discover USGS 3DEP raster windows for National Park landmarks.

For each landmark, query The National Map access API for 1 meter DEM tiles
near the point, then pick the first tile whose raster actually contains the
landmark AND has a mostly-valid 1200x1200 window around it (validity scanned
with rasterio's HTTP range reader, walking outward from the landmark while
keeping the landmark inside the window). Parks without 1 meter coverage fall
back to the 1/3 arc-second seamless product (10 m).
"""
import json
import math
import pathlib
import sys
from urllib.parse import urlencode
from urllib.request import Request, urlopen

import numpy as np
import rasterio
from rasterio.windows import Window
from rasterio.warp import transform as warp_transform

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from national_parks_relief import PARKS  # noqa: E402

HALF_DEGREE = 0.03
API = 'https://tnmaccess.nationalmap.gov/api/v1/products'
METER_TOKENS = ('1 Meter', '1 meter', 'one meter')
OUT = pathlib.Path(__file__).resolve().parents[1] / 'artifacts' / 'national-parks-web'
PARK_TOKENS = {'900001': 'Zion', '900002': 'Bryce', '900003': 'Arches',
               '900004': 'Canyonlands', '900005': 'Death', '900006': 'Joshua',
               '900007': 'DRCOG', '900008': 'Sand', '900009': 'GrandTetonNP',
               '900011': 'Crater', '900012': 'Acadia', '900013': 'Sierra',
               '900014': 'Shenandoah', '900015': 'BlackHills', '900016': 'Muir'}


def query(lat, lon):
    params = urlencode({'f': 'json', 'q': '1 meter',
                        'bbox': f'{lon-HALF_DEGREE},{lat-HALF_DEGREE},{lon+HALF_DEGREE},{lat+HALF_DEGREE}',
                        'max': 100})
    request = Request(f'{API}?{params}', headers={'User-Agent': 'Atlas Projector/1.0'})
    with urlopen(request, timeout=60) as response:
        return json.loads(response.read())['items']


def seamless_10m(lat, lon):
    # Cell names use their north and west edges.
    north = math.ceil(lat)
    west = math.floor(lon)
    south_letter = 'n' if lat >= 0 else 's'
    west_letter = 'w' if lon < 0 else 'e'
    return (f'https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/TIFF/current/'
            f'{south_letter}{abs(north):02d}{west_letter}{abs(west):03d}/'
            f'USGS_13_{south_letter}{abs(north):02d}{west_letter}{abs(west):03d}.tif')


def window_for(path, lat, lon, size=1200):
    with rasterio.open(path) as source:
        xs, ys = warp_transform('EPSG:4326', source.crs, [lon], [lat])
        row, col = source.index(xs[0], ys[0])
        height, width = source.height, source.width
        if not (0 <= row < height and 0 <= col < width):
            return None
        margin = 100

        def candidate(dx, dy):
            col0 = min(max(col - size // 2 + dx, 0), width - size)
            row0 = min(max(row - size // 2 + dy, 0), height - size)
            # Keep the landmark inside the window with a small margin.
            col0 = min(max(col0, col - size + margin), max(col - margin, 0))
            row0 = min(max(row0, row - size + margin), max(row - margin, 0))
            return col0, row0

        base_col, base_row = candidate(0, 0)
        offsets = [(0, 0)]
        for radius in (size // 2, size, 3 * size // 2):
            for dx in (-radius, 0, radius):
                for dy in (-radius, 0, radius):
                    if dx or dy:
                        offsets.append((dx, dy))
        best = None
        for dx, dy in offsets:
            col0, row0 = candidate(dx, dy)
            values = source.read(1, window=Window(col0, row0, size, size), masked=True)
            valid = 1 - float(np.ma.getmaskarray(values).mean())
            if valid >= .97:
                return {'url': path[9:], 'window': [col0, row0, size, size],
                        'valid': round(valid, 3)}
            if best is None or valid > best['valid']:
                best = {'url': path[9:], 'window': [col0, row0, size, size],
                        'valid': round(valid, 3)}
        if best and best['valid'] >= .5:
            return best
        return None


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    results = {}
    for stop in PARKS:
        key = stop['id']
        lat, lon = stop['latitude'], stop['longitude']
        try:
            items = query(lat, lon)
        except Exception as failure:
            print(key, stop['name'], 'API error', failure, flush=True)
            items = []
        seen = set()
        candidates = []
        for item in items:
            title = item.get('title', '')
            if not any(token in title for token in METER_TOKENS):
                continue
            url = (item.get('urls') or {}).get('TIFF') or item.get('downloadURL')
            if not url or url in seen:
                continue
            seen.add(url)
            candidates.append((0 if PARK_TOKENS.get(key, '') in title else 1, url, title))
        found = None
        fallback = None
        for rank, url, title in sorted(candidates):
            try:
                result = window_for(f'/vsicurl/{url}', lat, lon)
            except Exception:
                continue
            if not result:
                continue
            result['title'] = title
            if result['valid'] >= .97:
                found = result
                break
            if not fallback or result['valid'] > fallback['valid']:
                fallback = result
        if not found:
            found = fallback
        if not found:
            try:
                found = window_for('/vsicurl/' + seamless_10m(lat, lon), lat, lon)
                if found:
                    found['title'] = 'USGS 1/3 arc-second seamless'
                    found['resolutionMeters'] = 10
            except Exception as failure:
                print(key, '10 m fallback failed', failure, flush=True)
        results[key] = found
        label = found['title'] if found else 'NO COVERAGE'
        print(key, stop['name'], '->', label,
              '' if not found else f"valid={found['valid']}", flush=True)
    (OUT / 'terrain-discovery.json').write_text(json.dumps(results, indent=1))
    missing = [stop['name'] for stop in PARKS if not results[stop['id']]]
    print(len(results) - len(missing), 'covered,', len(missing), 'missing:',
          ', '.join(missing) or 'none')
