"""Extract a preview surface from the undeformed WH-74 Autodesk FEM edge mesh.

Source: Snively, Fahlke & Welsh (2015), PLOS ONE, S1 Dataset, CC BY.
https://doi.org/10.1371/journal.pone.0118380.s001
"""
import argparse
import hashlib
from pathlib import Path

import numpy as np


def extract(source: Path, output: Path) -> None:
    raw = source.read_bytes()
    if hashlib.sha256(raw).hexdigest() != (
        "eef4a560c7a43bc281929c98cc978a7287d040f1062744de583450ddc884a97d"
    ):
        raise ValueError("Expected the exact WH-74 S1 Dataset file")

    nodes = np.dtype({
        "names": ["id", "position"],
        "formats": ["<u4", ("<f8", 3)],
        "offsets": [0, 4],
        "itemsize": 40,
    })
    coordinates = np.frombuffer(raw, nodes, 394875, 0x5BEFEC)["position"]
    records = np.frombuffer(raw, "<u4", 146667 * 8, 0x14CF3C4).reshape(-1, 8)
    edges = records[:, 1:4].astype(np.int64) - 1
    if not np.allclose(
        coordinates[edges[:, 2]], coordinates[edges[:, :2]].mean(axis=1), atol=1e-6
    ):
        raise ValueError("Expected quadratic edges with midpoint nodes")

    neighbors = {}
    for first, second in edges[:, :2].tolist():
        neighbors.setdefault(first, set()).add(second)
        neighbors.setdefault(second, set()).add(first)

    # Three mutually connected corner nodes give a candidate face. The edge
    # table alone cannot distinguish a face from every incidental 3-cycle.
    faces = [
        (first, second, third)
        for first, adjacent in neighbors.items()
        for second in sorted(adjacent) if second > first
        for third in sorted(adjacent & neighbors[second]) if third > second
    ]
    referenced, indices = np.unique(faces, return_inverse=True)
    positions = coordinates[referenced] / 1000
    positions -= (positions.min(axis=0) + positions.max(axis=0)) / 2
    polygons = np.empty(len(faces), dtype=[("count", "u1"), ("indices", "<i4", 3)])
    polygons["count"] = 3
    polygons["indices"] = indices.reshape(-1, 3)
    header = (
        "ply\nformat binary_little_endian 1.0\n"
        f"element vertex {len(positions)}\n"
        "property float x\nproperty float y\nproperty float z\n"
        f"element face {len(polygons)}\n"
        "property list uchar int vertex_indices\nend_header\n"
    )
    with output.open("wb") as stream:
        stream.write(header.encode("ascii"))
        stream.write(positions.astype("<f4").tobytes())
        stream.write(polygons.tobytes())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    extract(args.source, args.output)
