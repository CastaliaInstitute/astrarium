# /// script
# requires-python = ">=3.11"
# dependencies = ["trimesh>=4.10", "numpy"]
# ///
"""Check the Ritz-Carlton Grand Cayman study model. Run with `uv run`."""
import gzip
import json
from pathlib import Path
import numpy as np
import trimesh as tm

out = Path(__file__).resolve().parents[1] / 'artifacts/ritz-carlton-grand-cayman'
scene = tm.load_scene(out / 'ritz-carlton-grand-cayman.glb')

total = 0
report = {}
for name, geom in scene.geometry.items():
    faces = len(geom.faces)
    total += faces
    extent = geom.bounds[1] - geom.bounds[0]
    report[name] = dict(faces=faces, extent=[round(float(v), 1) for v in extent],
                        textured=bool(getattr(geom.visual, 'uv', None) is not None
                                      and len(geom.visual.uv)))
print(json.dumps(report, indent=1))
assert total > 50000, 'model too small'
ground = next(g for n, g in scene.geometry.items() if 'draped' in n)
assert ground.bounds[0][1] < -1 and ground.bounds[1][1] > 2, \
    'ground should span the beach and sea bed'
towers = next(g for n, g in scene.geometry.items() if 'tower' in n and 'plant' not in n)
assert towers.bounds[1][1] > 20, 'towers should reach about 24 m'

with open(out / 'ritz-carlton-grand-cayman.glb.gz', 'rb') as f:
    assert gzip.decompress(f.read()) == (out / 'ritz-carlton-grand-cayman.glb').read_bytes(), \
        'gz copy differs'
print('triangles', total, '— ok')
