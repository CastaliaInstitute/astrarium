"""Package one relief per US National Park and Monument stop for the HY320F.

Follows the same pack format as scripts/heritage_relief.py: a 257x257
elevation grid (.dem), a shaded color relief (.jpg) and one .json record
per stop, merged into the existing UNESCO close-flight relief directory
under reserved numeric IDs (900001 and above) so the Gradle stageHeritage
task can stage one route. The itinerary is re-ordered nearest-neighbor
from Yellowstone National Park (UNESCO property 28), which remains in the
route as the opening stop.
"""
import concurrent.futures
import io
import json
import math
import pathlib
import shutil
import struct
import sys
import time
import urllib.request

import numpy as np
from PIL import Image

UNESCO_RELIEF = pathlib.Path(__file__).resolve().parents[1] / \
    'artifacts/hy320f/unesco/close'
OUTPUT = pathlib.Path(__file__).resolve().parents[1] / \
    'artifacts/hy320f/national-parks/relief'
CACHE = pathlib.Path(tempfile := '/tmp') / 'astrarium-terrarium'
START_ID = '28'  # Yellowstone National Park: the first national park.

# Curated first batch. Landmark points favor overlooks and named features
# with good terrarium coverage. Keep IDs stable across reruns: append new
# stops rather than renumbering.
PARKS = [
    dict(id='900001', name='Zion National Park', designation='National Park',
         country='United States of America',
         latitude=37.26359, longitude=-113.11443, feature='Angels Landing'),
    dict(id='900002', name='Bryce Canyon National Park', designation='National Park',
         country='United States of America',
         latitude=37.62720, longitude=-112.17450, feature='Bryce Amphitheater'),
    dict(id='900003', name='Arches National Park', designation='National Park',
         country='United States of America',
         latitude=38.74361, longitude=-109.49930, feature='Delicate Arch'),
    dict(id='900004', name='Canyonlands National Park', designation='National Park',
         country='United States of America',
         latitude=38.39170, longitude=-110.79640, feature='Grand View Point'),
    dict(id='900005', name='Death Valley National Park', designation='National Park',
         country='United States of America',
         latitude=36.41671, longitude=-116.81391, feature='Zabriskie Point'),
    dict(id='900006', name='Joshua Tree National Park', designation='National Park',
         country='United States of America',
         latitude=34.00593, longitude=-116.16997, feature='Hidden Valley'),
    dict(id='900007', name='Rocky Mountain National Park', designation='National Park',
         country='United States of America',
         latitude=40.31190, longitude=-105.64580, feature='Dream Lake'),
    dict(id='900008', name='Great Sand Dunes National Park', designation='National Park',
         country='United States of America',
         latitude=37.77806, longitude=-105.52583, feature='High Dune'),
    dict(id='900009', name='Grand Teton National Park', designation='National Park',
         country='United States of America',
         latitude=43.75655, longitude=-110.51965, feature='Snake River Overlook'),
    dict(id='900010', name='Mount Rainier National Park', designation='National Park',
         country='United States of America',
         latitude=46.91440, longitude=-121.64240, feature='Sunrise'),
    dict(id='900011', name='Crater Lake National Park', designation='National Park',
         country='United States of America',
         latitude=42.90340, longitude=-122.15200, feature='Watchman Overlook'),
    dict(id='900012', name='Acadia National Park', designation='National Park',
         country='United States of America',
         latitude=44.35245, longitude=-68.22465, feature='Cadillac Mountain'),
    dict(id='900013', name='Sequoia National Park', designation='National Park',
         country='United States of America',
         latitude=36.54551, longitude=-118.76756, feature='Moro Rock'),
    dict(id='900014', name='Shenandoah National Park', designation='National Park',
         country='United States of America',
         latitude=38.55474, longitude=-78.37470, feature='Hawksbill Summit'),
    dict(id='900015', name='Devils Tower National Monument', designation='National Monument',
         country='United States of America', zoom=14,
         latitude=44.59063, longitude=-104.71474, feature='Tower Trail viewpoint'),
    dict(id='900016', name='Muir Woods National Monument', designation='National Monument',
         country='United States of America', zoom=14,
         latitude=37.89056, longitude=-122.58373, feature='Bohemian Grove'),
]

LEVELS = [-9000, -100, -1, 0, 3, 70, 450, 1200, 2250, 3000, 4700, 6000]
COLORS = ['09263b', '0b546f', '138fa1', '6b9e97', 'd9c799', '91a36b',
          '6b8d57', '698650', '93815f', '9d937e', 'babacf', 'f5f8ff']


def tile(z, x, y):
    path = CACHE / f'{z}-{x}-{y}.png'
    for attempt in range(4):
        try:
            raw = path.read_bytes() if path.exists() else urllib.request.urlopen(
                f'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png',
                timeout=18).read()
            array = np.array(Image.open(io.BytesIO(raw)).convert('RGB'), np.float32)
            if not path.exists():
                path.write_bytes(raw)
            return array[:, :, 0] * 256 + array[:, :, 1] + array[:, :, 2] / 256 - 32768
        except Exception:
            if attempt == 3:
                raise
            time.sleep(1.5 ** attempt)


def prepare(stop):
    key = stop['id']
    record = OUTPUT / f'{key}.json'
    if record.exists() and (OUTPUT / f'{key}.dem').exists() and (OUTPUT / f'{key}.jpg').exists():
        old = json.loads(record.read_text())
        if old['latitude'] == stop['latitude'] and old['longitude'] == stop['longitude']:
            return {**old, **stop}
    try:
        lat = math.radians(stop['latitude'])
        lon = stop['longitude']
        z = stop.get('zoom', 11)  # Natural-scale opening span; landmarks may request finer.
        initial = z
        span = round(.80 * 40030174 * math.cos(lat) / (1 << z))
        for z in range(initial, initial - 5, -1):
            n = 1 << z
            x = (lon / 360 + .5) * n
            y = (.5 - math.asinh(math.tan(lat)) / (2 * math.pi)) * n
            units = 40030174 * math.cos(lat) / n
            d = span / (2 * units)
            i0, j0 = math.floor(x - d), math.floor(y - d)
            i1, j1 = math.ceil(x + d), math.ceil(y + d)
            data = np.vstack([np.hstack([tile(z, i % n, j) for i in range(i0, i1)])
                              for j in range(j0, j1)])
            bad = (data < -12000) | (data > 9500) | ~np.isfinite(data)
            box = tuple(256 * v for v in (x - i0 - d, y - j0 - d, x - i0 + d, y - j0 + d))
            if not bad[max(0, int(box[1]) - 1):math.ceil(box[3]) + 1,
                       max(0, int(box[0]) - 1):math.ceil(box[2]) + 1].any():
                break
        else:
            raise ValueError('No contiguous elevation samples')
        h = np.asarray(Image.fromarray(data).resize((257, 257), Image.Resampling.BILINEAR, box=box))
        if not np.isfinite(h).all() or h.min() < -12000 or h.max() > 9500:
            raise ValueError('Invalid terrain samples')
        step = span / 256
        dz, dx = np.gradient(h, step)
        slope = np.hypot(dx, dz)
        light = np.clip((.73 + .56 * dx + .39 * dz) / np.sqrt(1 + slope * slope), .03, 1)
        ramp = np.array([list(bytes.fromhex(c)) for c in COLORS])
        color = np.stack([np.interp(h, LEVELS, v) for v in ramp.T], axis=-1)
        rel = h - np.mean(h)
        std = np.std(rel)
        tint = np.clip(rel / (6 * max(1, std)), -.18, .18)
        pixels = np.uint8(np.clip(color * (.44 + .75 * light + tint)[:, :, None], 0, 255))
        Image.fromarray(pixels).save(OUTPUT / f'{key}.jpg', quality=94)
        (OUTPUT / f'{key}.dem').write_bytes(
            struct.pack('>i', span) + np.rint(h * 2).astype('>i2').tobytes())
        center = h[64:193, 64:193]
        void = float(bad[int(box[1]):math.ceil(box[3]), int(box[0]):math.ceil(box[2])].mean())
        spacing = round(units / 256, 3)
        info = dict(stop, need=stop['feature'], fallback=initial - z, void=round(void, 6), span=span, zoom=z,
                    spacing=spacing, minimum=round(float(h.min()), 1),
                    maximum=round(float(h.max()), 1), std=round(float(std), 2),
                    slope99=round(float(np.percentile(slope, 99)), 2),
                    altitude=round(float(center.max()) + .14 * span),
                    speed=round(span * .028, 2),
                    flat=round(float((slope < .001).mean()), 3),
                    grade='ABCDE'[sum(spacing > limit for limit in (1, 5, 10, 30))])
        record.write_text(json.dumps(info, ensure_ascii=False))
        return info
    except Exception as e:
        print(key, str(e), flush=True)
        return None


def xyz(stop):
    lat = math.radians(stop['latitude'])
    lon = math.radians(stop['longitude'])
    return (math.cos(lat) * math.cos(lon), math.cos(lat) * math.sin(lon), math.sin(lat))


if __name__ == '__main__':
    CACHE.mkdir(exist_ok=True)
    if OUTPUT.exists():
        shutil.rmtree(OUTPUT)
    OUTPUT.mkdir(parents=True)
    # Hardlink the existing UNESCO close-flight assets; only route.json is replaced.
    for path in UNESCO_RELIEF.iterdir():
        if path.name == 'route.json':
            continue
        target = OUTPUT / path.name
        if path.is_dir():
            shutil.copytree(path, target)
        else:
            try:
                target.hardlink_to(path.resolve())
            except OSError:
                shutil.copy2(path, target)
    unesco = json.loads((UNESCO_RELIEF / 'route.json').read_text())
    with concurrent.futures.ThreadPoolExecutor(8) as pool:
        parks = [row for row in pool.map(prepare, PARKS) if row]
    if len(parks) != len(PARKS):
        sys.exit(1)
    # Nearest-neighbor itinerary starting at Yellowstone (the first park).
    sites = unesco + [{k: v for k, v in park.items() if k != 'xyz'} for park in parks]
    for site in sites:
        site['xyz'] = xyz(site)
    position = next(s['xyz'] for s in sites if s['id'] == START_ID)
    ordered = []
    remaining = list(sites)
    current = remaining.pop(next(i for i, s in enumerate(remaining) if s['id'] == START_ID))
    ordered.append(current)
    position = current['xyz']
    while remaining:
        nearest = min(remaining, key=lambda item: math.dist(position, item['xyz']))
        remaining.remove(nearest)
        position = nearest.pop('xyz')
        ordered.append(nearest)
    print(len(ordered), 'stops,', len(parks), 'parks, opening at',
          ordered[0]['name'], flush=True)
    (OUTPUT / 'route.json').write_text(
        json.dumps(ordered, ensure_ascii=False, separators=(',', ':')))
