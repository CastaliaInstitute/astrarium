#!/usr/bin/env python3
"""Fetch and convert Gaia Sky's Gaia DR3 H II region mesh for the image studio.

The OBJ is in Gaia Sky's galactic Cartesian frame. Output binary payload (before
gzip): uint32 vertex_count, uint32 triangle_count, float32 equatorial XYZ
vertices in parsecs, then uint32 triangle indices. Equatorial XYZ uses the
project's catalog convention: X toward RA=0, Y toward RA=6h, Z north.
"""
import gzip
import hashlib
import io
import os
import struct
import tarfile
import urllib.request

URL = "https://gaia.ari.uni-heidelberg.de/gaiasky/repository/meshes/dr3/hii/v01_20221117/mesh-hii-dr3.tar.gz"
SHA256 = "a1a92505ec707012f1ee78c01db00b66b7ab51699a7523cd0980378b2ef636b0"
OBJ = "mesh-hii-dr3/meshes/dr3/hii/dr3-hii.obj"
OUT = os.path.join(os.path.dirname(__file__), "..", "parent-pwa", "hii-regions-dr3.bin.gz")

# IAU Galactic Cartesian -> ICRS Cartesian rotation (J2000). These are the
# transpose of the standard equatorial-to-Galactic matrix.
GAL_TO_EQ = (
    (-0.0548755604162154,  0.4941094278755837, -0.8676661490190047),
    (-0.8734370902348850, -0.4448296299600112, -0.1980763734312015),
    (-0.4838350155487132,  0.7469822444972189,  0.4559837761750669),
)


def galactic_to_equatorial(x, y, z):
    # Gaia Sky internal galactic XYZ is (toward l=90, north, toward l=0).
    # Convert that engine convention to standard Galactic (GC, l=90, north).
    gx, gy, gz = z, x, y
    return tuple(row[0] * gx + row[1] * gy + row[2] * gz for row in GAL_TO_EQ)


def main():
    req = urllib.request.Request(URL, headers={"User-Agent": "AtlasProjector/nebula-mesh-ingest"})
    with urllib.request.urlopen(req, timeout=180) as response:
        archive = response.read()
    digest = hashlib.sha256(archive).hexdigest()
    if digest != SHA256:
        raise SystemExit(f"Gaia Sky source checksum mismatch: {digest}")

    with tarfile.open(fileobj=io.BytesIO(archive), mode="r:gz") as tar:
        member = tar.extractfile(OBJ)
        if member is None:
            raise SystemExit(f"Source archive is missing {OBJ}")
        vertices = []
        faces = []
        for raw in member:
            line = raw.decode("ascii").strip()
            if line.startswith("v "):
                x, y, z = map(float, line.split()[1:4])
                vertices.append(galactic_to_equatorial(x, y, z))
            elif line.startswith("f "):
                polygon = [int(item.split("/", 1)[0]) - 1 for item in line.split()[1:]]
                for i in range(1, len(polygon) - 1):
                    faces.append((polygon[0], polygon[i], polygon[i + 1]))

    if not vertices or not faces or max(max(face) for face in faces) >= len(vertices):
        raise SystemExit("Converted H II mesh is empty or has invalid indices")

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    tmp = OUT + ".tmp"
    with open(tmp, "wb") as raw, gzip.GzipFile(fileobj=raw, mode="wb", compresslevel=9, mtime=0) as out:
        out.write(struct.pack("<II", len(vertices), len(faces)))
        for vertex in vertices:
            out.write(struct.pack("<3f", *vertex))
        for face in faces:
            out.write(struct.pack("<3I", *face))
    os.replace(tmp, OUT)
    print(f"Wrote {OUT}: {len(vertices):,} vertices, {len(faces):,} triangles, "
          f"{os.path.getsize(OUT):,} compressed bytes; source SHA-256 {digest}")


if __name__ == "__main__":
    main()
