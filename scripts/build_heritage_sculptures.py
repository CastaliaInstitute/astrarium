"""Generate shaded GLB inspection copies from Wikimedia Commons STL files.
Run with numpy, scipy, trimesh and gltfpack on PATH. Both input and output
directories are arguments. Credits and CC BY-SA 4.0 apply to the adapted meshes.
"""

from pathlib import Path
import subprocess
import sys
import tempfile
import numpy as np
import trimesh
from scipy.ndimage import maximum_filter, map_coordinates

import json
import struct


def finish(out, key, author):
    raw = out.read_bytes()
    size = struct.unpack_from("<I", raw, 12)[0]
    gltf = json.loads(raw[20 : 20 + size])
    slug = {
        "pieta": "Piet%C3%A0_(Michelangelo)",
        "torso": "Belvedere_Torso",
        "venus": "Venus_of_Willendorf",
    }[key]
    gltf["asset"]["copyright"] = (
        author
        + " · https://commons.wikimedia.org/wiki/File:Scan_the_World_-_"
        + slug
        + ".stl · Adapted with rotation, scaling, simplification, shading, illustrative stone colours and compression · https://creativecommons.org/licenses/by-sa/4.0/"
    )
    gltf["materials"] = [
        dict(pbrMetallicRoughness=dict(metallicFactor=0.0, roughnessFactor=0.86))
    ]
    for obj in gltf["meshes"]:
        for primitive in obj["primitives"]:
            primitive["material"] = 0
    data = json.dumps(gltf, separators=(",", ":")).encode()
    data += b" " * (-len(data) % 4)
    body = raw[20 + size :]
    out.write_bytes(
        struct.pack(
            "<4sIII4s", b"glTF", 2, 20 + len(data) + len(body), len(data), b"JSON"
        )
        + data
        + body
    )


src, dst = map(Path, sys.argv[1:])
# Material colours are illustrative. Normalize to the viewer's inspection scale.
for key, axis, stone, author in [
    ("pieta", [0, 2, 1], [182, 174, 157], "Scan the World"),
    ("torso", [1, 2, 0], [157, 138, 112], "Scan the World"),
    ("venus", [0, 1, 2], [142, 72, 41], "Unknown author, Scan the World collection"),
]:
    original = trimesh.load(src / (key + ".stl"), process=True)
    v = original.vertices[:, axis].copy()
    if key != "venus":
        v[:, 2] *= -1
    if key == "torso":
        v[:, 0] *= -1
    v -= v.min(0) + np.ptp(v, axis=0) / 2
    v /= np.ptp(v, axis=0).max()
    mesh = trimesh.Trimesh(v, original.faces, process=False)
    mesh.fix_normals()
    normals = mesh.vertex_normals
    # Approximate ambient occlusion using visibility in Fibonacci-sphere directions.
    score = np.zeros(len(v))
    total = np.zeros(len(v))
    for i in range(36):
        y = (i + 0.5) / 18 - 1
        phi = i * 2.399963
        direction = np.array(
            [np.sqrt(1 - y * y) * np.cos(phi), y, np.sqrt(1 - y * y) * np.sin(phi)]
        )
        right = np.array([-np.sin(phi), 0, np.cos(phi)])
        a, b, d = (v @ np.stack([right, np.cross(direction, right), direction]).T).T
        u, w = np.rint(np.array([a, b]) * 500 + 450).astype(int)
        depth = np.full((900, 900), -1.0)
        np.maximum.at(depth, (u, w), d)
        projected = maximum_filter(depth, size=5)[u, w]
        cosine = np.maximum(0, normals @ direction)
        total += cosine
        score += cosine * (projected - d < 0.009)
    shade = 0.31 + 0.69 * score / np.maximum(1, total)
    rng = np.random.default_rng(286)
    for scale, amplitude in [
        (10, 0.032),
        (40, 0.032),
        (145, 0.05 if key == "venus" else 0.019),
    ]:
        field = rng.standard_normal((scale,) * 3)
        shade += amplitude * map_coordinates(
            field, (v.T + 0.5) * scale, order=1, mode="wrap"
        )
    mesh.visual.vertex_colors = np.clip(shade[:, None] * stone, 0, 255).astype("uint8")

    def credit(tree):
        tree["asset"]["copyright"] = (
            author
            + " / CC BY-SA 4.0 / reoriented, scaled, illustrative stone colour and occlusion"
        )

    with tempfile.TemporaryDirectory() as temp:
        inp = Path(temp) / "original.glb"
        inp.write_bytes(
            trimesh.exchange.gltf.export_glb(
                mesh, include_normals=True, tree_postprocessor=credit
            )
        )
        out = dst / ("study-" + key + ".glb")
        subprocess.run(
            [
                "gltfpack",
                "-i",
                str(inp),
                "-o",
                str(out),
                "-cc",
                "-vp",
                "16",
                "-vn",
                "12",
                "-si",
                "0.64",
            ],
            check=True,
        )
        finish(out, key, author)
        print(key, len(mesh.faces), out.stat().st_size)
