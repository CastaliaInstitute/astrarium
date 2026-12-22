#!/usr/bin/env python3
"""Download and populate the tiled terrain products used by the projectors.

The repo intentionally does not track ``data/terrain`` (21 GB) — the tiled
products live on the projector USB drive and in the local ``data/`` tree, and
byte-identical copies are served from
``https://astrarium.castalia.institute/lcars/terrain-data/<body>/...``.

Every body directory carries a ``manifest.json`` whose layers are
self-describing (``urlTemplate``, ``minLevel``, ``maxLevel``,
``coverageLonLat``, ``tileCount``), so this script can enumerate every tile of
every layer and fetch exactly what is missing:

    # Repopulate the in-repo data tree (skips tiles that already exist)
    python3 scripts/populate_terrain.py

    # Populate a USB drive for the projector (device layout: terrain-data/<body>)
    python3 scripts/populate_terrain.py --root /Volumes/ATLAS/terrain-data

    # Just report what is missing
    python3 scripts/populate_terrain.py --dry-run

Higher-resolution research datasets (data/heritage, data/gaia, MAST cutouts,
...) are not hosted; rebuild them with the scripts/build_*.py pipeline, whose
manifest ``source`` entries point at the public origin products.
"""

from __future__ import annotations

import argparse
import concurrent.futures
import gzip
import json
import math
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

DEFAULT_REMOTE = "https://astrarium.castalia.institute/lcars/terrain-data"
DEFAULT_ROOT = Path(__file__).resolve().parent.parent / "data" / "terrain"

# Bodies published under /lcars/terrain-data. Seeds a fresh machine whose
# local root has no manifests yet; locally present bodies are auto-detected.
BODIES = (
    "ceres", "charon", "earth", "mars", "mercury",
    "moon", "pluto", "titan", "venus", "vesta",
)

GZIP_MAGIC = b"\x1f\x8b"


def http_get(url: str, attempts: int = 4):
    """GET with retries. Returns None on 404 (an empty quadtree quadrant)."""
    last_error: Exception | None = None
    for attempt in range(attempts):
        try:
            request = urllib.request.Request(url, headers={"Accept-Encoding": "identity"})
            with urllib.request.urlopen(request, timeout=60) as response:
                payload = response.read()
                if response.headers.get("Content-Encoding", "").lower() == "gzip":
                    payload = gzip.decompress(payload)
                return payload
        except urllib.error.HTTPError as error:
            if error.code == 404:
                return None
            last_error = error
            time.sleep(min(2 ** attempt, 8))
        except (urllib.error.URLError, TimeoutError, OSError) as error:
            last_error = error
            time.sleep(min(2 ** attempt, 8))
    raise RuntimeError(f"GET {url}: {last_error}")


def fetch_json(url: str):
    return json.loads(http_get(url))


def tile_range(bounds, z: int) -> tuple[int, int, int, int]:
    """Quadtree range covering bounds at level z (matrix of build_terrain_tiles)."""
    west, south, east, north = bounds
    width, height = 1 << (z + 1), 1 << z
    x0 = max(0, min(width - 1, math.floor((west + 180.0) / 360.0 * width)))
    x1 = max(0, min(width - 1, math.floor((east + 180.0) / 360.0 * width)))
    y0 = max(0, min(height - 1, math.floor((90.0 - north) / 180.0 * height)))
    y1 = max(0, min(height - 1, math.floor((90.0 - south) / 180.0 * height)))
    return x0, x1, y0, y1


def layer_tiles(layer: dict):
    """Yield relative paths for every tile the layer's template can serve."""
    template = layer["urlTemplate"]
    for z in range(int(layer["minLevel"]), int(layer["maxLevel"]) + 1):
        x0, x1, y0, y1 = tile_range(layer["coverageLonLat"], z)
        for x in range(x0, x1 + 1):
            for y in range(y0, y1 + 1):
                yield template.format(z=z, x=x, y=y)


def download_tile(remote_root: str, body: str, relative: str, destination: Path):
    """Fetch one tile into destination; returns written byte count, or None
    when the tile does not exist on the origin (empty quadrant)."""
    payload = http_get(f"{remote_root}/{body}/{relative}")
    if payload is None:
        return None
    if not payload.startswith(GZIP_MAGIC):
        raise ValueError("unexpected payload")
    destination.parent.mkdir(parents=True, exist_ok=True)
    temp = destination.with_name(f"{destination.name}.part{int(time.time())}")
    temp.write_bytes(payload)
    temp.replace(destination)
    return len(payload)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--root", type=Path, default=DEFAULT_ROOT,
                        help="destination terrain root (default: %(default)s)")
    parser.add_argument("--remote-root", default=DEFAULT_REMOTE,
                        help="site root that mirrors the terrain tree")
    parser.add_argument("--bodies", nargs="*", choices=BODIES,
                        help="restrict to these bodies (default: all)")
    parser.add_argument("--layers", nargs="*",
                        help="restrict to these layer ids")
    parser.add_argument("--jobs", type=int, default=8, help="parallel downloads")
    parser.add_argument("--force", action="store_true",
                        help="re-download tiles even if they exist locally")
    parser.add_argument("--dry-run", action="store_true",
                        help="report what is missing without downloading")
    parser.add_argument("--limit", type=int, default=None,
                        help="stop after this many downloads (for testing)")
    args = parser.parse_args()

    root = args.root
    if root.is_dir():
        present = sorted(p.name for p in root.iterdir()
                         if (p / "manifest.json").is_file())
        bodies = args.bodies or present or list(BODIES)
    else:
        bodies = args.bodies or list(BODIES)

    missing: list[tuple[str, str, Path]] = []
    for body in bodies:
        body_root = root / body
        try:
            manifest_bytes = http_get(f"{args.remote_root}/{body}/manifest.json")
            manifest = json.loads(manifest_bytes)
        except RuntimeError as error:
            print(f"{body}: cannot read remote manifest: {error}", file=sys.stderr)
            continue
        if not args.dry_run or not (body_root / "manifest.json").is_file():
            body_root.mkdir(parents=True, exist_ok=True)
            (body_root / "manifest.json").write_bytes(manifest_bytes)
        for layer in manifest.get("layers", []):
            if args.layers and layer["id"] not in args.layers:
                continue
            for relative in layer_tiles(layer):
                destination = body_root / relative
                if not args.force and destination.is_file() and destination.stat().st_size > 0:
                    continue
                missing.append((body, relative, destination))

    per_layer: dict[str, int] = {}
    for body, relative, _ in missing:
        key = f"{body}/{relative.split('/')[0]}"
        per_layer[key] = per_layer.get(key, 0) + 1
    for key in sorted(per_layer):
        print(f"missing  {key}: {per_layer[key]} tiles")
    if not missing:
        print("terrain tree already complete")
        return 0
    if args.dry_run:
        print(f"dry run: {len(missing)} tiles would be downloaded "
              f"(empty quadrants that 404 on the origin are skipped)")
        return 0

    def work(item):
        body, relative, destination = item
        return body, relative, download_tile(args.remote_root, body, relative, destination)

    failures: list[str] = []
    downloaded = 0
    empty = 0
    started = time.monotonic()
    queue = missing[:args.limit] if args.limit else missing
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.jobs) as pool:
        futures = {pool.submit(work, item): item for item in queue}
        for future in concurrent.futures.as_completed(futures):
            item = futures[future]
            body, relative = item[0], item[1]
            try:
                _, _, size = future.result()
            except Exception as error:  # noqa: BLE001
                failures.append(f"{body}/{relative}")
                print(f"\nFAILED {body}/{relative}: {error}", file=sys.stderr)
                continue
            if size is None:
                empty += 1
                continue
            downloaded += size
            elapsed = max(time.monotonic() - started, 1e-6)
            print(f"\r{downloaded / 1_000_000:8.1f} MB  "
                  f"{downloaded / elapsed / 1_000_000:5.1f} MB/s  {body}/{relative}          ",
                  end="", flush=True)
    print()
    for path in failures:
        print(f"failed: {path}", file=sys.stderr)
    print(f"downloaded {downloaded / 1e6:.1f} MB in {time.monotonic() - started:.0f}s "
          f"({empty} empty quadrants skipped), {len(failures)} failures")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
