"""Merge HY320F samples with the close-flight route, separately labeling archived evidence."""
import argparse
import collections
import csv
import json
from pathlib import Path
import time


def read(path):
    return json.loads(path.read_text())


RECHECK = {
    'clipping': 'Check clearance at the closest pass and adjust the path or near plane.',
    'seams': 'Check adjacent tile boundaries at both zoom levels.',
    'floating geometry': 'Compare the model base and terrain elevations.',
    'stretching': 'Check texture registration on slopes and vertical surfaces.',
    'distant camera': 'Frame the defining feature with a safe closer approach.',
    'urban clutter': 'Check the approach sightline against neighboring rooftops.',
    'flat view': 'Check parallax from an oblique angle.',
    'canopy': 'Check for a clear approach above the tree line.',
    'block geometry': 'Compare the silhouette and roof profile with the reference.',
    'target mismatch': 'Reconcile the historic camera target with the selected component.',
    'voids': 'Check for gaps in the elevation grid and missing tiles.',
}


def build(folder, flight):
    route = read(folder / 'close/route.json')
    inventory = {x['id']: x for x in read(folder / 'properties.json')}
    history = collections.defaultdict(list)
    for shot in read(folder / 'stops.json'):
        history[shot['id']].append(shot['review'])
    notes_file = folder / 'projector-notes.json'
    notes = read(notes_file) if notes_file.exists() else {}
    samples = flight['rows']
    assert len(route) == len({s['id'] for s in route}) == len(inventory)
    assert samples.keys() <= inventory.keys()
    rows = []
    for i, site in enumerate(route, 1):
        key = site['id']
        meta = inventory[key]
        sample = samples.get(key, {})
        flags = sample.get('screen', {}).get('flags', [])
        investigate = []
        if set(flags) & {'very dark', 'highlights', 'low contrast'}:
            investigate.append('Check exposure, missing tiles and camera occlusion at arrival and closest pass.')
        if sample and (sample['fps'] < 27 or sample['moving'] < .8 * sample['draws']):
            investigate.append('Replay with frame timing and check stalls during tile loading.')
        urgent = bool(investigate)
        if site['offset'] > 5 or 'representative point' in site['flag']:
            investigate.append('Confirm the selected component and boundary before sourcing assets.')
        if 'limited fine detail' in flags:
            investigate.append('Compare a lower pass with a sharper orthophoto before requesting imagery.')
        if site['spacing'] > 10 or site['flat'] > .95 or site['fallback']:
            investigate.append('Check local elevation coverage and replace coarse or flattened relief.')
        action = meta['action']
        if site.get('modelHeight'):
            action = 'Check the packaged model against the footprint, roof height, orientation and ground contact.'
        observation = notes.get(key, {})
        if observation:
            investigate.insert(0,observation['action'])
        checks = [RECHECK[t] for t in meta['archiveFlags'] if t in RECHECK]
        priority = 'P0' if urgent else site['priority']
        if priority == 'P3' and investigate:
            priority = 'P2'
        rows.append({'Priority': priority, 'Stop': i, 'UNESCO ID': key, 'Site': site['name'],
                     'Country': site['country'], 'Component': site['component'], 'Category':site['category'],
                     'HY320F': 'Sampled' if sample else 'Pending', 'Work': site['need'],
                     'Next steps': ' '.join(investigate + [action]),
                     'Visual observation': observation.get('finding',''),
                     'Screenshot': f'projector/{key}.jpg' if (folder/'projector'/f'{key}.jpg').exists() else '',
                     'Recheck prior issues': ' '.join(checks),
                     'Screen flags': ', '.join(flags) or ('None detected' if sample else ''),
                     'FPS': sample.get('fps',''), 'Output': sample.get('size',''),
                     'Layer': sample.get('layer',''), 'Moving frames':sample.get('moving',''),
                     'Draws':sample.get('draws',''), 'DEM grade':site['grade'], 'DEM spacing m':site['spacing'],
                     'Terrain checks':site['flag'], 'Verified local assets':meta['local'],
                     'Candidate': meta['candidate'], 'Model source':site.get('modelSource',''),
                     'Prior flags': ', '.join(meta['archiveFlags']), 'Prior review':' | '.join(history[key]),
                     'Latitude': site['latitude'], 'Longitude':site['longitude']})
    rows.sort(key=lambda x:(x['Priority'],x['HY320F']!='Sampled',x['Stop']))
    tmp = folder / 'worklist.csv.part'
    with tmp.open('w', newline='', encoding='utf-8-sig') as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)
    tmp.replace(folder / 'worklist.csv')
    counts = collections.Counter(r['Priority'] for r in rows)
    print(f"{flight['asOf']} {len(samples)}/{len(route)} {dict(counts)}", flush=True)
    return len(samples) == len(route)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path)
    parser.add_argument('--watch',action='store_true')
    args = parser.parse_args()
    last = None
    while True:
        flight = read(args.folder / 'flight.json')
        if flight['asOf'] != last:
            if build(args.folder,flight):
                break
            last = flight['asOf']
        if not args.watch:
            break
        time.sleep(10)
