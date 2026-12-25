#!/usr/bin/env python3
"""Regenerate every cataloged data/heritage model, resumably.

Walks scripts/heritage-models.json and rebuilds missing or invalid GLBs:
terrain recipes through the terrain builder, geometry recipes through the
geometry builder (one subprocess per site), pinned downloads from their
source URLs, and PLATEAU tiles through the Node extractor. Models without
a recipe are reported for manual handling. Safe to interrupt and rerun;
valid checksums are skipped.
"""
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from shutil import copyfileobj
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_heritage_catalog import MODELS, ROOT, valid_model  # noqa: E402

HERITAGE = ROOT / 'data/heritage'
BLENDER = '/Applications/Blender.app/Contents/MacOS/Blender'
PYTHON = sys.executable
PROGRESS = Path(__file__).resolve().parents[1] / 'artifacts/heritage-rebuild'


def download(model, target):
    with tempfile.NamedTemporaryFile(dir=HERITAGE, delete=False) as output:
        temporary = Path(output.name)
        try:
            request = Request(model['download'], headers={'User-Agent': 'Atlas Projector/1.0'})
            with urlopen(request, timeout=300) as response:
                copyfileobj(response, output)
            output.flush()
            if not valid_model(temporary, model):
                raise ValueError(f'Checksum or size mismatch for {target.name}')
            temporary.replace(target)
        finally:
            temporary.unlink(missing_ok=True)


def plateau(model, target):
    recipe = model['plateau']
    with tempfile.TemporaryDirectory(dir=HERITAGE) as scratch:
        tile = Path(scratch) / 'tile.b3dm'
        request = Request(recipe['tileUrl'], headers={'User-Agent': 'Atlas Projector/1.0'})
        with urlopen(request, timeout=300) as response, tile.open('wb') as output:
            copyfileobj(response, output)
        environment = dict(os.environ)
        subprocess.run(['node', str(Path(__file__).resolve().parent / 'extract_plateau_building.cjs'),
                        str(tile), str(target), *recipe['buildingIds']],
                       check=True, cwd=str(Path(__file__).resolve().parent),
                       env=environment)
        if not valid_model(target, model):
            raise ValueError(f'Extracted model differs from the catalog checksum for {target.name}')


def main():
    HERITAGE.mkdir(parents=True, exist_ok=True)
    PROGRESS.mkdir(parents=True, exist_ok=True)
    manual = []
    failed = []
    sites = sorted(MODELS, key=int)
    total = sum(len(entries) for entries in MODELS.values())
    done = 0
    for index, site in enumerate(sites, 1):
        entries = MODELS[site]
        geometry = [model for model in entries if 'geometry' in model]
        if geometry and not all(valid_model(HERITAGE / model['filename'], model)
                                for model in geometry):
            result = subprocess.run(
                [PYTHON, str(Path(__file__).resolve().parent / 'build_heritage_geometry.py'),
                 '--site', site],
                env={**os.environ, 'BLENDER': BLENDER},
                cwd=str(Path(__file__).resolve().parent),
                capture_output=True, text=True)
            if result.returncode:
                log = PROGRESS / f'geometry-{site}.log'
                log.write_text(result.stdout + result.stderr)
                failed.append(f'geometry {site}')
                print(f'FAILED geometry site {site} (log {log.name})', flush=True)
        for model in entries:
            target = HERITAGE / model['filename']
            kind = ('terrain' if 'terrain' in model else
                    'geometry' if 'geometry' in model else
                    'plateau' if 'plateau' in model else
                    'download' if 'download' in model else 'manual')
            try:
                if valid_model(target, model):
                    pass
                elif kind == 'terrain':
                    from build_heritage_terrain import build_terrain
                    build_terrain(model, target)
                elif kind == 'geometry':
                    if not valid_model(target, model):
                        raise ValueError('geometry build did not produce a valid model')
                elif kind == 'plateau':
                    plateau(model, target)
                elif kind == 'download':
                    download(model, target)
                else:
                    manual.append(model['filename'])
                    print(f'MANUAL {model["filename"]}: no recipe', flush=True)
            except Exception as failure:
                failed.append(f'{kind} {model["filename"]}: {failure}')
                print(f'FAILED {kind} {model["filename"]}: {failure}', flush=True)
            done += 1
            if done % 25 == 0:
                print(f'progress {done}/{total} (site {index}/{len(sites)})', flush=True)
    report = {'failed': failed, 'manual': sorted(set(manual)), 'total': total}
    (PROGRESS / 'report.json').write_text(json.dumps(report, indent=1))
    print(f'done: {total} models, {len(failed)} failed, {len(set(manual))} manual',
          flush=True)


if __name__ == '__main__':
    main()
