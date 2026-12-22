#!/usr/bin/env python3
"""Build Astrarium tiles for every Gaia DR3 source from a pinned Parquet mirror.

Reads only the rendering columns via HTTP ranges. Source shards are committed
individually and can be resumed. The final manifest is only written after the
official release count has been reproduced.
"""
import argparse
import concurrent.futures
import fcntl
from collections import defaultdict
import io
import json
from pathlib import Path
import re
import shutil
import time

import numpy as np
import pyarrow as pa
import pyarrow.parquet as pq
import requests

from gaia_pack import PC_BOX, OCT_DEPTH, RA_BINS, DEC_BINS, pack_band_2d, pack_band_3d, runs, write_index

MIRROR = "https://huggingface.co/datasets/astro-legacy-archive/gaia-dr3-source"
REVISION = "abc391758a5a0e19702a68ea8d3edc1660bed587"
ESAC = "https://cdn.gea.esac.esa.int/Gaia/gdr3/gaia_source/"
SOURCE_COUNT = 1_811_709_771
SHARD_COUNT = 3386
COLUMNS = ("ra", "dec", "parallax", "pmra", "pmdec", "phot_g_mean_mag", "bp_rp")
MAGNITUDES = (8, 10, 13, 14, 15, 16, 17, 18, 19, 20, 21)
SHIFTS = {"space": 10, "shell": 17, "sky": 17}
RECORD_BYTES = {"space": 12, "shell": 8, "sky": 12}
BLOCK = 256 * 1024
PART_FORMAT = 1
INDEX_RECORD = np.dtype([("key", "<u8"), ("offset", "<u4"), ("count", "<u4")])


class RangeReader(io.RawIOBase):
    """Read a seekable remote file without accepting a full-file response."""

    def __init__(self, session, url):
        self.session = session
        self.url = url
        self.offset = 0
        self.buffer = b""
        self.buffer_start = 0
        self.transferred = 0
        self.size = None
        self._range(0, 0)

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.offset

    def seek(self, offset, whence=io.SEEK_SET):
        if whence == io.SEEK_CUR:
            offset += self.offset
        elif whence == io.SEEK_END:
            offset += self.size
        elif whence != io.SEEK_SET:
            raise ValueError("invalid seek mode")
        if offset < 0:
            raise ValueError("negative seek")
        self.offset = offset
        return offset

    def _range(self, start, end):
        # The explicit range in the cache key also prevents a CDN from
        # recycling a redirect to a different signed Xet byte range.
        url = f"{self.url}?download=1&range={start}-{end}"
        with self.session.get(url, headers={"Range": f"bytes={start}-{end}", "Accept-Encoding": "identity"},
                              stream=True, timeout=(12, 45)) as response:
            if response.status_code != 206:
                raise IOError(f"expected HTTP 206, got {response.status_code}")
            match = re.fullmatch(r"bytes (\d+)-(\d+)/(\d+)", response.headers.get("Content-Range", ""))
            if not match or tuple(map(int, match.groups()[:2])) != (start, end):
                raise IOError("unexpected Content-Range")
            size = int(match[3])
            if self.size is not None and self.size != size:
                raise IOError("remote shard changed length")
            self.size = size
            data = response.raw.read(end - start + 2)
            if len(data) != end - start + 1:
                raise IOError("incomplete remote byte range")
            self.transferred += len(data)
            return data

    def read(self, size=-1):
        remaining = max(0, self.size - self.offset)
        size = remaining if size is None or size < 0 else min(size, remaining)
        if not size:
            return b""
        if size > 24 * 1024 * 1024:
            raise IOError("refusing to fetch an unexpectedly large contiguous byte range")
        start = self.offset
        end = start + size
        if not (self.buffer_start <= start and end <= self.buffer_start + len(self.buffer)):
            self.buffer_start = start
            self.buffer = self._range(start, min(self.size, start + max(BLOCK, size)) - 1)
        self.offset = end
        at = start - self.buffer_start
        return self.buffer[at:at + size]


def discover_shards():
    url = f"https://huggingface.co/api/datasets/astro-legacy-archive/gaia-dr3-source/revision/{REVISION}"
    response = requests.get(url, timeout=30)
    response.raise_for_status()
    release = response.json()
    if release["sha"] != REVISION:
        raise ValueError("mirror returned a different revision")
    found = []
    for file in release["siblings"]:
        path = file["rfilename"]
        match = re.fullmatch(r"data/GaiaSource_(\d{6})-(\d{6})\.parquet", path)
        if match:
            found.append((int(match[1]), int(match[2]), path))
    found.sort()
    first = 0
    for lo, hi, _ in found:
        if lo != first or hi < lo:
            raise ValueError("source shard ranges overlap or have gaps")
        first = hi + 1
    if len(found) != SHARD_COUNT or first != 12 * 4**8:
        raise ValueError("the mirror listing does not cover the full release")
    return [path for _, _, path in found]


def record_type(kind):
    return np.dtype([("key", "<u4"), ("data", "u1", RECORD_BYTES[kind])])


def spool(directory, level, kind, records, keys):
    shards = keys >> SHIFTS[kind]
    for shard in np.unique(shards):
        select = shards == shard
        encoded = np.empty(int(np.count_nonzero(select)), dtype=record_type(kind))
        encoded["key"] = keys[select]
        encoded["data"] = records[select]
        with (directory / f"L{level}.{kind}.{int(shard):03x}.part").open("ab") as handle:
            encoded.tofile(handle)


def encode(directory, table):
    ra, dec, plx, pmra, pmdec, mag, color = [
        table[name].to_numpy(zero_copy_only=False) for name in COLUMNS
    ]
    if not np.isfinite(ra).all() or not np.isfinite(dec).all():
        raise ValueError("a source is missing sky coordinates")
    # Preserve position-only sources and use a flagged sentinel for missing G.
    unmeasured = ~np.isfinite(mag)
    g = np.where(unmeasured, 655.35, np.clip(mag.astype(np.float64), 0, 100))
    levels = np.searchsorted(MAGNITUDES, g, side="right")
    pmra = np.nan_to_num(pmra, nan=0, neginf=0, posinf=0)
    pmdec = np.nan_to_num(pmdec, nan=0, neginf=0, posinf=0)
    color = np.nan_to_num(color, nan=-999, neginf=-999, posinf=-999)
    # Keep sources beyond the 3D display volume in the sky shell instead of
    # piling them up on the edge of the octree.
    ra_rad, dec_rad = np.radians(ra), np.radians(dec)
    largest = np.maximum.reduce([
        np.abs(np.cos(ra_rad) * np.cos(dec_rad)),
        np.abs(np.sin(ra_rad) * np.cos(dec_rad)),
        np.abs(np.sin(dec_rad))
    ])
    has3d = np.isfinite(plx) & (plx > (1000 / PC_BOX) * largest)
    for level in np.unique(levels):
        points = levels == level
        space = points & has3d
        if space.any():
            records, keys, zones = pack_band_3d(
                ra[space], dec[space], plx[space], pmra[space], pmdec[space], g[space], color[space])
            missing_g = records[:, 7] == 255
            records[missing_g, 6:8] = 255
            records[missing_g, 11] |= 8
            spool(directory, level, "space", records, keys)
            if level < 4:
                spool(directory, level, "sky", records, zones)
        shell = points & ~has3d
        if shell.any():
            records, keys = pack_band_2d(ra[shell], dec[shell], g[shell], color[shell])
            missing_g = records[:, 5] == 255
            records[missing_g, 4:6] = 255
            records[missing_g, 7] |= 8
            spool(directory, level, "shell", records, keys)
    return len(table), int(np.count_nonzero(has3d)), int(np.count_nonzero(unmeasured))


def completion(stage, path):
    marker = stage / Path(path).stem / "shard.json"
    if not marker.is_file():
        return None
    data = json.loads(marker.read_text())
    if data.get("revision") != REVISION or data.get("format") != PART_FORMAT or data.get("path") != path:
        raise ValueError(f"incompatible checkpoint at {marker}")
    return data


def process_shard(stage, path, reserve):
    prior = completion(stage, path)
    if prior:
        return prior, False
    if shutil.disk_usage(stage).free < reserve:
        raise OSError("catalog disk reserve reached; move the staging directory to a larger volume")
    directory = stage / Path(path).stem
    temporary = directory.with_suffix(".partial")
    for delay in (0, 2, 6):
        if delay:
            time.sleep(delay)
        shutil.rmtree(temporary, ignore_errors=True)
        temporary.mkdir()
        try:
            with requests.Session() as session, RangeReader(session, f"{MIRROR}/resolve/{REVISION}/{path}") as reader:
                file = pq.ParquetFile(reader, pre_buffer=False)
                totals = [0, 0, 0]
                for batch in file.iter_batches(batch_size=131072, columns=COLUMNS):
                    totals = [a + b for a, b in zip(totals, encode(temporary, batch))]
                if totals[0] != file.metadata.num_rows or not totals[0]:
                    raise ValueError("Parquet footer row count does not match")
                result = dict(zip(("rows", "positions3d", "missing_magnitude"), totals))
                result.update(path=path, revision=REVISION, format=PART_FORMAT, bytes_read=reader.transferred)
            (temporary / "shard.json").write_text(json.dumps(result) + "\n")
            temporary.rename(directory)
            return result, True
        except (OSError, requests.RequestException, ValueError, pa.ArrowException) as error:
            last_error = error
    shutil.rmtree(temporary, ignore_errors=True)
    raise RuntimeError(f"{path}: {last_error}") from last_error


def assemble(stage, shards, output):
    checkpoints = [completion(stage, path) for path in shards]
    if any(row is None for row in checkpoints):
        raise ValueError("catalog cannot be published while source shards are missing")
    source_total = sum(row["rows"] for row in checkpoints)
    if source_total != SOURCE_COUNT:
        raise ValueError(f"expected {SOURCE_COUNT:,} sources, found {source_total:,}")
    if output.exists():
        raise FileExistsError(f"output already exists: {output}")

    buckets = defaultdict(list)
    for path in shards:
        for part in (stage / Path(path).stem).glob("*.part"):
            buckets[part.stem].append(part)
    temporary = output.with_suffix(".building")
    if temporary.exists():
        raise FileExistsError(f"remove or archive the incomplete build at {temporary} before retrying")
    required = sum(part.stat().st_size for files in buckets.values() for part in files)
    if shutil.disk_usage(output.parent).free < required + 10 * 2**30:
        raise OSError("insufficient free space for the published tile catalog")
    temporary.mkdir(parents=True)
    counts = defaultdict(lambda: defaultdict(int))
    for tag, files in sorted(buckets.items()):
        level, kind, shard = tag.split(".")
        dtype = record_type(kind)
        total_bytes = sum(part.stat().st_size for part in files)
        # Partition sizes deliberately bound both RAM and the 32-bit wire offsets.
        if total_bytes > 1024**3 or total_bytes % dtype.itemsize:
            raise ValueError(f"unexpected staging size for {tag}")
        records = np.empty(total_bytes // dtype.itemsize, dtype=dtype)
        position = 0
        for part in files:
            chunk = np.fromfile(part, dtype=dtype)
            records[position:position + len(chunk)] = chunk
            position += len(chunk)
        records.sort(order="key")
        folder = temporary / level / kind / shard
        folder.mkdir(parents=True)
        packed = records["data"]
        packed.tofile(folder / "data.bin")
        first, sizes = runs(records["key"])
        write_index(folder / "index.bin", records["key"][first], first * RECORD_BYTES[kind], sizes)
        if int(level[1:]) < 4:
            # The existing device bootstrap API still consumes contiguous core files.
            core = temporary / level
            core_data = core / f"{kind}.bin"
            with core_data.open("ab") as handle:
                base = handle.tell()
                if base + packed.nbytes >= 2**32:
                    raise ValueError(f"core exceeds its wire-format offset limit: {level}/{kind}")
                packed.tofile(handle)
            core_index = np.empty(len(first), dtype=INDEX_RECORD)
            core_index["key"] = records["key"][first]
            core_index["offset"] = first * RECORD_BYTES[kind] + base
            core_index["count"] = sizes
            with (core / f"{kind}_index.bin").open("ab") as handle:
                core_index.tofile(handle)
        counts[level][kind] += len(records)
        print(f"{tag}: {len(records):,} records / {len(first):,} tiles", flush=True)

    positions = sum(kind.get("space", 0) for kind in counts.values())
    shell = sum(kind.get("shell", 0) for kind in counts.values())
    if positions + shell != SOURCE_COUNT or positions != sum(row["positions3d"] for row in checkpoints):
        raise ValueError("packed records do not account for every source")
    manifest = {
        "layout": "sharded-v1", "release": "Gaia DR3", "source_table": "gaiadr3.gaia_source", "source_url": ESAC,
        "mirror_revision": REVISION, "source_shards": SHARD_COUNT, "sources": source_total,
        "sources_without_g_magnitude": sum(row["missing_magnitude"] for row in checkpoints),
        "record_bytes": {"3d": 12, "2d": 8}, "pc_box": PC_BOX, "oct_depth": OCT_DEPTH,
        "ra_bins": RA_BINS, "dec_bins": DEC_BINS, "shard_bits": SHIFTS,
        "levels": {
            level: {"stars3d": value.get("space", 0), "stars2d": value.get("shell", 0),
                    "sky_rows": value.get("sky", 0)}
            for level, value in sorted(counts.items())
        }
    }
    (temporary / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    temporary.rename(output)
    print(f"Verified and packed {source_total:,} sources in {output}", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stage", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--workers", type=int, default=4)
    parser.add_argument("--limit", type=int, help="process only the first N source shards for a pilot run")
    parser.add_argument("--reserve-gib", type=int, default=25)
    parser.add_argument("--assemble", action="store_true", help="assemble only after every shard is verified")
    args = parser.parse_args()
    if args.workers < 1 or args.workers > 16 or args.reserve_gib < 10 or (args.limit is not None and args.limit < 1):
        parser.error("workers must be 1–16, reserve at least 10 GiB, and limit positive")
    if args.assemble and args.limit:
        parser.error("assembly requires the complete release")
    shards = discover_shards()
    args.stage.mkdir(parents=True, exist_ok=True)
    with (args.stage / ".lock").open("w") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            parser.error("another catalog build already owns the staging directory")
        run(args, shards)


def run(args, shards):
    if args.assemble:
        assemble(args.stage, shards, args.output)
        return
    requested = shards[:args.limit] if args.limit else shards
    completed = 0
    rows = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as executor:
        pending = {}
        work = iter(requested)

        def enqueue():
            path = next(work, None)
            if path:
                future = executor.submit(process_shard, args.stage, path, args.reserve_gib * 2**30)
                pending[future] = path

        for _ in range(args.workers):
            enqueue()
        while pending:
            finished, _ = concurrent.futures.wait(pending, return_when=concurrent.futures.FIRST_COMPLETED)
            for future in finished:
                path = pending.pop(future)
                result, downloaded = future.result()
                completed += 1
                rows += result["rows"]
                if downloaded or completed % 100 == 0:
                    print(f"{completed:,}/{len(requested):,} · {rows:,} rows · {Path(path).stem} "
                          f"· {result['bytes_read'] / 1e6:.2f} MB ranges", flush=True)
                enqueue()
    print(f"Staged {completed:,} source shards and {rows:,} rows.", flush=True)
    if args.limit is None:
        assemble(args.stage, shards, args.output)


if __name__ == "__main__":
    main()
