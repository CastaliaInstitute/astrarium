#!/usr/bin/env python3
"""Build the magnitude-limited all-sky asset used by the Android renderer."""

import json
import os
import struct


ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE = os.path.join(ROOT, "player", "catalog-source", "stars3d.json")
OUTPUT = os.path.join(ROOT, "player", "app", "src", "main", "assets", "sky", "stars3d-visible.bin")
VISIBLE_LIMIT = 7.0


def main() -> None:
    with open(SOURCE, encoding="utf-8") as source_file:
        catalog = json.load(source_file)

    visible = [
        (index, *star[:5])
        for index, star in enumerate(catalog["stars"])
        if float(star[3]) <= VISIBLE_LIMIT
    ]
    with open(OUTPUT, "wb") as output_file:
        output_file.write(struct.pack("<8sII", b"ASVIS01\0", len(visible), len(catalog["stars"])))
        for row in visible:
            output_file.write(struct.pack("<I5d", row[0], *map(float, row[1:])))

    print(f"Wrote {len(visible):,}/{len(catalog['stars']):,} stars to {OUTPUT}")


if __name__ == "__main__":
    main()
