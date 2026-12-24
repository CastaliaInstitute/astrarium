#!/usr/bin/env python3
"""Reconstruct the UNESCO close-flight relief directory.

The generated relief packs were removed from the working tree while the
processed staging directory survived in the Gradle build directory. This
restores the Gradle input from that output: the per-stop elevation grids,
shaded relief, structures and science specimens are copied unchanged, and
the graded route is written back without the orbit fields that Gradle
recomputes.
"""
import json
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'player/projectorlauncher/build/heritageAssets/scene/unesco'
TARGET = ROOT / 'artifacts/hy320f/unesco/close'


def unpack_structure(path):
    """Invert scripts/pack_heritage_models.py: packed index stream → raw."""
    import struct
    raw = path.read_bytes()
    groups, = struct.unpack_from('>i', raw)
    if groups >= 0 or not 1 <= -groups <= 8:
        raise ValueError('Not a packed structure')
    groups = -groups
    out = bytearray(struct.pack('>I', groups))
    offset = 4
    for _ in range(groups):
        count, size, unique = struct.unpack_from('>III', raw, offset)
        offset += 12
        vertices = raw[offset:offset + unique * 32]
        offset += unique * 32
        records = [vertices[j * 32:(j + 1) * 32] for j in range(unique)]
        fmt = 'H' if unique <= 65535 else 'I'
        indices = struct.unpack_from(f'<{count}{fmt}', raw, offset)
        offset += count * (2 if fmt == 'H' else 4)
        image = raw[offset:offset + size]
        offset += size
        out.extend(struct.pack('>II', count, size))
        out.extend(b''.join(records[i] for i in indices))
        out.extend(image)
    if offset != len(raw):
        raise ValueError('Truncated packed structure')
    return bytes(out)


def main():
    if not SOURCE.is_dir():
        sys.exit('The processed staging directory is missing; rebuild the '
                 'projector APK with a relief pack first.')
    if TARGET.exists():
        shutil.rmtree(TARGET)
    TARGET.mkdir(parents=True)
    copied = 0
    for path in SOURCE.iterdir():
        stem = path.name.split('.')[0]
        if path.name in ('route.bin', 'route.json', 'directory.json') or stem.startswith('9000'):
            continue
        if path.is_file() and path.suffix in ('.dem', '.jpg', '.structure'):
            if path.suffix == '.structure':
                (TARGET / path.name).write_bytes(unpack_structure(path))
            else:
                shutil.copy2(path, TARGET / path.name)
            copied += 1
        elif path.is_dir():
            shutil.copytree(path, TARGET / path.name)
    rows = None
    if (SOURCE / 'route.json').is_file():
        rows = json.loads((SOURCE / 'route.json').read_text())
        rows = [row for row in rows if not row['id'].startswith('9000')]
        for row in rows:
            row.pop('orbitRadius', None)
            row.pop('orbitAltitude', None)
    elif (TARGET / 'route.json').is_file():
        rows = json.loads((TARGET / 'route.json').read_text())
        print('reusing the previously reconstructed graded route')
    else:
        sys.exit('No graded route available; the staged route.json is missing')
    (TARGET / 'route.json').write_text(
        json.dumps(rows, ensure_ascii=False, separators=(',', ':')))
    missing = [row['id'] for row in rows
               if not (TARGET / f"{row['id']}.dem").is_file()
               or not (TARGET / f"{row['id']}.jpg").is_file()]
    print(f'{copied} relief files, {len(rows)} graded rows, '
          f'{len(missing)} missing relief pairs')
    if missing:
        print('missing:', ', '.join(missing[:12]), '…' if len(missing) > 12 else '')
        sys.exit(1)


if __name__ == '__main__':
    main()
