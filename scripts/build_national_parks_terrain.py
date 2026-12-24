#!/usr/bin/env python3
"""Build National Parks terrain GLBs and the parks catalog layer.

Reuses the UNESCO terrain builder. Reads the discovery output from
scripts/discover_parks_terrain.py, constructs one USGS 3DEP landmark window
per park, writes GLBs into data/heritage, records bytes/sha256/triangles in
scripts/national-parks-models.json, and emits parent-pwa/heritage/
national-parks.json for the web layer.
"""
import json
import pathlib
import sys
from hashlib import sha256

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from build_heritage_terrain import build_terrain  # noqa: E402
from national_parks_relief import PARKS  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[1]
MODELS = ROOT / 'scripts/national-parks-models.json'
CATALOG = ROOT / 'parent-pwa/heritage/national-parks.json'
DISCOVERY = ROOT / 'artifacts/national-parks-web/terrain-discovery.json'

SLUGS = {
    '900001': ('zion-angels-landing-1m', 'Angels Landing and Zion Canyon'),
    '900002': ('bryce-amphitheater-1m', 'Bryce Amphitheater'),
    '900003': ('arches-delicate-arch-1m', 'Delicate Arch and Salt Valley'),
    '900004': ('canyonlands-grand-view-point-1m', 'Island in the Sky · Grand View Point'),
    '900005': ('death-valley-zabriskie-point-1m', 'Zabriskie Point badlands'),
    '900006': ('joshua-tree-hidden-valley-1m', 'Hidden Valley'),
    '900007': ('rocky-mountain-dream-lake-1m', 'Dream Lake and Hallett Peak'),
    '900008': ('great-sand-dunes-high-dune-1m', 'High Dune and the dune field'),
    '900009': ('grand-teton-snake-river-overlook-1m', 'Snake River Overlook'),
    '900010': ('mount-rainier-sunrise-10m', 'Sunrise and the Emmons Glacier'),
    '900011': ('crater-lake-watchman-overlook-1m', 'Watchman Overlook and Wizard Island'),
    '900012': ('acadia-cadillac-mountain-1m', 'Cadillac Mountain'),
    '900013': ('sequoia-moro-rock-1m', 'Moro Rock and the Giant Forest'),
    '900014': ('shenandoah-hawksbill-1m', 'Hawksbill summit'),
    '900015': ('devils-tower-tower-trail-1m', 'Devils Tower and the Tower Trail'),
    '900016': ('muir-woods-bohemian-grove-1m', 'Bohemian Grove redwoods'),
}

YEARS = {'900001': 1919, '900002': 1928, '900003': 1929, '900004': 1964,
         '900005': 1994, '900006': 1994, '900007': 1915, '900008': 2004,
         '900009': 1929, '900010': 1899, '900011': 1902, '900012': 1919,
         '900013': 1890, '900014': 1935, '900015': 1906, '900016': 1908}

RESOLUTION = {'900010': 10}  # Mount Rainier has no 1 m 3DEP coverage yet.


def recipe_for(stop, found):
    resolution = RESOLUTION.get(stop['id'], found.get('resolutionMeters', 1))
    recipe = {'raster': found['url'], 'window': found['window'],
              'resolutionMeters': resolution}
    if resolution != 1:
        # Seamless products are geographic; pin a local metre UTM grid.
        import math
        from pyproj import Transformer
        zone = int(math.floor((stop['longitude'] + 180) / 6) + 1)
        crs = f'EPSG:{"326" if stop["latitude"] >= 0 else "327"}{zone:02d}'
        x, y = Transformer.from_crs('EPSG:4326', crs, always_xy=True).transform(
            stop['longitude'], stop['latitude'])
        size = found['window'][2] * resolution
        recipe['projectedGrid'] = {'crs': crs, 'west': x - size / 2,
                                   'north': y + size / 2, 'width': found['window'][2],
                                   'height': found['window'][3]}
        recipe['window'] = [0, 0, found['window'][2], found['window'][3]]
        recipe['allowNoData'] = True
    return recipe


def digest(path):
    state = sha256()
    with path.open('rb') as file:
        for block in iter(lambda: file.read(1024 * 1024), b''):
            state.update(block)
    return path.stat().st_size, state.hexdigest()


def main():
    found = json.loads(DISCOVERY.read_text())
    models = json.loads(MODELS.read_text()) if MODELS.exists() else {}
    for stop in PARKS:
        key = stop['id']
        coverage = found[key]
        if not coverage:
            print(key, 'no terrain coverage; skipping', flush=True)
            continue
        slug, feature = SLUGS[key]
        entry = models.setdefault(key, [])
        if not entry:
            entry.append({
                'filename': slug + '.glb', 'name': feature, 'coverage': feature,
                'credit': 'USGS 3D Elevation Program', 'license': 'Public domain',
                'source': coverage['url'],
                'notes': f"1200 × 1200 elevation samples on a {RESOLUTION.get(key, 1)} m grid. "
                         "Bare-earth terrain with true vertical scale.",
            })
        model = entry[0]
        if 'terrain' not in model:
            model['terrain'] = recipe_for(stop, coverage)
        target = ROOT / 'data/heritage' / model['filename']
        if model.get('sha256'):
            size, checksum = digest(target)
            if size == model['bytes'] and checksum == model['sha256']:
                print('verified', model['filename'], flush=True)
                continue
        model.pop('bytes', None)
        model.pop('sha256', None)
        try:
            model['triangles'] = build_terrain(model, target)
        except ValueError as failure:
            if 'Incomplete DEM window' not in str(failure):
                raise
            # Voids inside the window: keep the valid samples and drop the
            # masked triangles instead of rejecting the landmark.
            model['terrain']['allowNoData'] = True
            model['notes'] = (model.get('notes', '') +
                              ' Masked samples excluded where the survey has voids.')
            model['triangles'] = build_terrain(model, target)
        size, checksum = digest(target)
        model['bytes'] = size
        model['sha256'] = checksum
        print('built', model['filename'], size, flush=True)
        MODELS.write_text(json.dumps(models, indent=1, ensure_ascii=False))

    rows = []
    for stop in PARKS:
        key = stop['id']
        rows.append({
            'id': key, 'name': stop['name'],
            'designation': stop['designation'], 'category': 'Natural',
            'countries': ['United States of America'], 'region': 'North America',
            'year': YEARS[key], 'inDanger': False, 'criteria': '',
            'location': [stop['latitude'], stop['longitude']],
            'feature': stop['feature'], 'componentCount': None, 'landmark': None,
            'models': models.get(key, []), 'surveys': [],
        })
    CATALOG.write_text(json.dumps(rows, ensure_ascii=False, indent=1) + '\n',
                       encoding='utf-8')
    print(len(rows), 'catalog rows at', CATALOG.relative_to(ROOT), flush=True)


if __name__ == '__main__':
    main()
