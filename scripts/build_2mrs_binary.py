#!/usr/bin/env python3
"""Pack the public 2MRS tabular catalog into a compact Android runtime asset."""

import csv
import os
import struct

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE = os.path.join(ROOT, "player", "app", "src", "main", "assets", "sky", "2mrs-galaxies.tsv")
OUTPUT = os.path.join(ROOT, "player", "app", "src", "main", "assets", "sky", "2mrs-galaxies.bin")
HEADER = struct.Struct("<8sI")
ROW = struct.Struct("<6f")  # RA, Dec, cz, cz error, Ks magnitude, log isophotal radius
MAGIC = b"AS2MRS01"


def main() -> None:
    with open(SOURCE, newline="", encoding="utf-8") as source:
        reader = csv.DictReader(source, delimiter="\t")
        rows = [
            ROW.pack(
                float(row["ra_deg"]),
                float(row["dec_deg"]),
                float(row["cz_km_s"]),
                float(row["e_cz_km_s"] or 0.0),
                float(row["ks_mag"]),
                float(row["riso_log_arcsec"]),
            )
            for row in reader
        ]
    with open(OUTPUT, "wb") as output:
        output.write(HEADER.pack(MAGIC, len(rows)))
        output.writelines(rows)
    print(f"Wrote {len(rows):,} 2MRS rows ({os.path.getsize(OUTPUT):,} bytes) to {OUTPUT}")


if __name__ == "__main__":
    main()
