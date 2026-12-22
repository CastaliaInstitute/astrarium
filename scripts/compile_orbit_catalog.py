"""Compact the existing Space-Track snapshot for the Nautilus orbit layer."""
import gzip
import json
import math
from datetime import datetime
from pathlib import Path

root = Path(__file__).resolve().parents[1]
data = json.loads(gzip.decompress((root / "data/artificial-satellites.json.gz").read_bytes()))
epoch = datetime.fromisoformat(data['generatedAt'].rstrip('Z'))
rows = []
for entry in data['objects']:
    o = entry['omm']
    motion = o['MEAN_MOTION']
    age = (epoch - datetime.fromisoformat(entry['epoch'])).total_seconds()
    n = motion * math.tau / 86400
    radius = (398600.4418 / (n*n))**(1/3) / 6371
    phase = (math.radians(o['MEAN_ANOMALY']) + age * n) % math.tau
    rows.append([int(entry['noradId']), entry['name'], entry['objectType']=='payload',
                 *[round(x,7) for x in (radius, o['ECCENTRICITY'], math.radians(o['INCLINATION']),
                  math.radians(o['RA_OF_ASC_NODE']), math.radians(o['ARG_OF_PERICENTER']), phase, n)]])
out = root / "parent-pwa/atlas-data/orbits.json"
out.write_text(json.dumps(dict(epoch=data['generatedAt'],rows=rows), separators=(',',':'),allow_nan=False))
print(len(rows),sum(row[2] for row in rows),out.stat().st_size)
