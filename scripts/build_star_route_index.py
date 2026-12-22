#!/usr/bin/env python3
"""Build a spatially tiled, compact Gaia/HYG index for galaxy journeys.

The app keeps the existing all-sky catalogs for ordinary sky browsing. This
index lets a mission read only the equatorial sky tiles intersecting its view
cone, then apply the exact route brightness filter to those rows.
"""
import json
import math
import os
import shutil
import struct
import zlib

ROOT = os.path.join(os.path.dirname(__file__), "..")
SKY = os.path.join(ROOT, "player", "app", "src", "main", "assets", "sky")
BASE_PATH = os.path.join(ROOT, "player", "catalog-source", "stars3d.json")
MOTION_PATH = os.path.join(SKY, "gaia3d-motion.json")
GAIA_PATH = os.path.join(SKY, "gaia3d.bin")
OUT_PATH = os.path.join(SKY, "stars3d-route-index.bin")

# One-degree cells give the route query a fine sky mask. Cells are stored in
# compressed 6-by-6-degree regions to balance regional reads against inflate
# overhead. The route query applies an exact 3-D cone and brightness filter,
# so tile dimensions affect I/O only, not which stars are eligible.
RA_BINS = 360
DEC_BINS = 180
RECORD = struct.Struct("<9f")  # xyz, abs mag, color, pmRA, pmDec, RV, epoch
HEADER = struct.Struct("<8sIIIIIII")
CELL_ENTRY = struct.Struct("<III")  # tile index, row offset within tile, count
TILE_ENTRY = struct.Struct("<III")  # compressed byte offset, compressed size, raw size
MAGIC = b"ASRIX04\0"
TILE_RA_CELLS = 6
TILE_DEC_CELLS = 6


def cell_for_xyz(x, y, z):
    distance = math.sqrt(x * x + y * y + z * z)
    if distance <= 1e-12:
        ra_deg = dec_deg = 0.0
    else:
        ra_deg = math.degrees(math.atan2(y, x)) % 360.0
        dec_deg = math.degrees(math.asin(max(-1.0, min(1.0, z / distance))))
    ra_bin = min(RA_BINS - 1, int(ra_deg / 360.0 * RA_BINS))
    dec_bin = min(DEC_BINS - 1, int((dec_deg + 90.0) / 180.0 * DEC_BINS))
    return dec_bin * RA_BINS + ra_bin


def main():
    with open(BASE_PATH, encoding="utf-8") as fh:
        base_rows = json.load(fh)["stars"]
    with open(MOTION_PATH, encoding="utf-8") as fh:
        motion_rows = json.load(fh).get("matches", [])
    motion_by_index = {int(row[0]): row for row in motion_rows if len(row) >= 10}

    cells = [bytearray() for _ in range(RA_BINS * DEC_BINS)]
    counts = [0] * len(cells)

    def append(x, y, z, abs_mag, color, pm_ra=0.0, pm_dec=0.0, radial_velocity=float("nan"), epoch=2000.0):
        index = cell_for_xyz(x, y, z)
        cells[index].extend(RECORD.pack(x, y, z, abs_mag, color, pm_ra, pm_dec, radial_velocity, epoch))
        counts[index] += 1

    for index, row in enumerate(base_rows):
        x, y, z, apparent_mag, color = map(float, row[:5])
        distance = math.sqrt(x * x + y * y + z * z)
        motion = motion_by_index.get(index)
        if motion is not None:
            ra = math.radians(float(motion[1]) * 15.0)
            dec = math.radians(float(motion[2]))
            distance = float(motion[7])
            x = distance * math.cos(dec) * math.cos(ra)
            y = distance * math.cos(dec) * math.sin(ra)
            z = distance * math.sin(dec)
            apparent_mag = float(motion[3])
            color = float(motion[4])
            pm_ra = float(motion[5])
            pm_dec = float(motion[6])
            epoch = float(motion[8])
            radial_velocity = float(motion[9]) if motion[9] is not None else float("nan")
        else:
            pm_ra = pm_dec = 0.0
            epoch = 2000.0
            radial_velocity = float("nan")
        abs_mag = apparent_mag - 5.0 * (math.log10(max(distance, 1e-9)) - 1.0)
        append(x, y, z, abs_mag, color, pm_ra, pm_dec, radial_velocity, epoch)

    gaia_rows = 0
    with open(GAIA_PATH, "rb") as fh:
        while raw := fh.read(20):
            if len(raw) != 20:
                raise ValueError("Gaia binary has a partial row")
            x, y, z, abs_mag, color = struct.unpack("<5f", raw)
            append(x, y, z, abs_mag, color)
            gaia_rows += 1

    tile_ra_bins = (RA_BINS + TILE_RA_CELLS - 1) // TILE_RA_CELLS
    tile_dec_bins = (DEC_BINS + TILE_DEC_CELLS - 1) // TILE_DEC_CELLS
    tile_count = tile_ra_bins * tile_dec_bins
    tile_cells = [[] for _ in range(tile_count)]
    cell_directory = [None] * len(cells)
    tile_records = [0] * tile_count
    for cell, raw in enumerate(cells):
        ra_bin = cell % RA_BINS
        dec_bin = cell // RA_BINS
        tile = (dec_bin // TILE_DEC_CELLS) * tile_ra_bins + ra_bin // TILE_RA_CELLS
        cell_directory[cell] = (tile, tile_records[tile], counts[cell])
        tile_records[tile] += counts[cell]
        tile_cells[tile].append(raw)

    compressed_tiles = []
    raw_sizes = []
    for chunks in tile_cells:
        raw = b"".join(chunks)
        raw_sizes.append(len(raw))
        compressed_tiles.append(zlib.compress(raw, level=6) if raw else b"")
    offsets = []
    cursor = 0
    for compressed in compressed_tiles:
        offsets.append(cursor)
        cursor += len(compressed)
    with open(OUT_PATH, "wb") as out:
        out.write(HEADER.pack(
            MAGIC, RA_BINS, DEC_BINS, TILE_RA_CELLS, TILE_DEC_CELLS,
            RECORD.size, len(base_rows) + gaia_rows, tile_count,
        ))
        for tile, row_offset, count in cell_directory:
            out.write(CELL_ENTRY.pack(tile, row_offset, count))
        for offset, compressed, raw_size in zip(offsets, compressed_tiles, raw_sizes):
            out.write(TILE_ENTRY.pack(offset, len(compressed), raw_size))
        for compressed in compressed_tiles:
            out.write(compressed)
    old_tiles = os.path.join(SKY, "route-index")
    if os.path.isdir(old_tiles):
        shutil.rmtree(old_tiles)

    total = len(base_rows) + gaia_rows
    print(f"wrote {OUT_PATH}: {total} stars in {len(cells)} sky cells, {tile_count} compressed regions ({os.path.getsize(OUT_PATH) / 1e6:.2f} MB)")


if __name__ == "__main__":
    main()
