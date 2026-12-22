"""Build the simulator's CC BY-NC Tholos mesh from the local D6N012 survey.

Run from repository root with numpy, scipy, pymeshlab and gltfpack on PATH.
The local scan has no CRS. An approximate 2D similarity fit places its top
projection (5 px per local unit, north toward negative Z) in a 640 px aerial
view spanning 160 m centered at 38.48015 N, 22.50770 E. Parameters u,v are
the image position of scan pixel 195,82. Rotation is clockwise in radians.
The last parameter is the aerial to scan pixel ratio. The flight uses the
printed bounding-box center. The perimeter is blended outside the structure.
"""

import tempfile
import subprocess
import sys
from pathlib import Path
import numpy as np
import struct
import json
import hashlib
from scipy.spatial import cKDTree
import pymeshlab as m

f = "delphi-athena-pronaia-tholos-cloud.glb"
meta = next(
    v
    for v in json.loads(Path("scripts/heritage-models.json").read_text())["393"]
    if v["filename"] == f
)
data = Path("data/heritage", f).read_bytes()
assert hashlib.sha256(data).hexdigest() == meta["sha256"]
json_length = struct.unpack_from("<I", data, 12)[0]
n = meta["points"]
p = np.frombuffer(data, "<f4", 3 * n, 28 + json_length).reshape(-1, 3).astype(float)
c = np.frombuffer(data, "u1", 4 * n, 28 + json_length + 12 * n).reshape(-1, 4)[:, :3]
u, v, r, s = (
    385.2327871865016,
    310.0993641480486,
    0.1502854497187831,
    1.2862203480428585,
)
z = (
    ((p[:, 0] * 5 - 195) + 1j * ((p[:, 2] - p[:, 2].min()) * 5 - 82))
    * s
    * np.exp(1j * r)
    / 4
)
p = np.c_[z.real, p[:, 1] * s * 1.25, z.imag]
mask = (abs(z) < 13) & (c.max(1) > 0)
p = p[mask]
c = c[mask]
print(np.percentile(p[:, 1], [0, 2, 20, 50, 90, 99, 100]))
_, i = np.unique(np.floor(p / 0.06).astype("i4"), axis=0, return_index=True)
ms = m.MeshSet()
ms.add_mesh(m.Mesh(vertex_matrix=p[i]))
ms.compute_normal_for_point_clouds(
    k=23, flipflag=True, viewpos=np.array([0.0, 18.0, 4.0])
)
ms.generate_surface_reconstruction_screened_poisson(depth=9, threads=2)
mesh = ms.current_mesh()
V = mesh.vertex_matrix()
t = mesh.face_matrix()
d, k = cKDTree(p).query(V, k=6, workers=4)
t = t[(d[t, 0] < 0.32).all(1)]
ids, idx = np.unique(t.flatten(), return_inverse=True)
V = V[ids]
rgb = np.median(c[k[ids]], axis=1)
bad = (rgb[:, 1] > rgb[:, 0] * 1.7) & (rgb[:, 1] > rgb[:, 2] * 1.7)
rgb[bad] = np.median(rgb[~bad], axis=0)
cx, cy, cz = (V.max(0) + V.min(0)) / 2
print(
    "bounds",
    V.min(0),
    V.max(0),
    "center",
    cx,
    cy,
    cz,
    "lat",
    38.48015 - ((v - 320) / 4 + cz) / 111195,
    "lon",
    22.5077 + ((u - 320) / 4 + cx) / (111195 * np.cos(np.radians(38.48015))),
)


def save(f, p, c, t, alpha=None):
    pos = p.astype("<f4")
    color = np.c_[c, np.full(len(c), 255) if alpha is None else alpha * 255].astype(
        "u1"
    )
    idx = t.flatten().astype("<u4")
    blob = b""
    views = []
    acc = []
    for a, kind, ctype in [
        (pos, "VEC3", 5126),
        (color, "VEC4", 5121),
        (idx, "SCALAR", 5125),
    ]:
        acc.append(
            dict(bufferView=len(views), componentType=ctype, count=len(a), type=kind)
        )
        views.append(dict(buffer=0, byteOffset=len(blob), byteLength=a.nbytes))
        blob += a.tobytes()
    acc[0].update(min=pos.min(0).tolist(), max=pos.max(0).tolist())
    acc[1]["normalized"] = True
    d = dict(
        asset=dict(
            version="2.0",
            copyright=meta["credit"]
            + " / "
            + meta["source"]
            + " / CC BY-NC / cropped, aligned, meshed and colour filtered",
        ),
        scene=0,
        scenes=[dict(nodes=[0])],
        nodes=[dict(mesh=0)],
        meshes=[
            dict(
                primitives=[
                    dict(attributes=dict(POSITION=0, COLOR_0=1), indices=2, material=0)
                ]
            )
        ],
        materials=[
            dict(
                doubleSided=True,
                alphaMode="BLEND" if alpha is not None else "OPAQUE",
                pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=1),
            )
        ],
        buffers=[dict(byteLength=len(blob))],
        bufferViews=views,
        accessors=acc,
    )
    j = json.dumps(d).encode()
    j += b" " * (-len(j) % 4)
    open(f + ".glb", "wb").write(
        struct.pack("<4sIII4s", b"glTF", 2, len(blob) + len(j) + 28, len(j), b"JSON")
        + j
        + struct.pack("<I4s", len(blob), b"BIN\0")
        + blob
    )
    print(f, len(p), len(t), flush=True)


v = V.astype("f4")
c = rgb.astype("u1")
t = idx.reshape(-1, 3)

r = np.hypot(v[:, 0], v[:, 2])
alpha = np.clip((12.85 - r) / 4.7, 0, 1)
alpha = alpha**2 * (3 - 2 * alpha)
v[:, 1] = 3.25 + (v[:, 1] - 3.25) * alpha
rgb = 255 * (c[:, :3] / 255) ** 1.7 * 0.76

with tempfile.TemporaryDirectory() as work:
    output = (
        Path(sys.argv[1])
        if len(sys.argv) > 1
        else Path("artifacts/nautilus-heritage/inspect/surfaces/tholos.glb")
    )
    base = str(Path(work) / "tholos")
    save(base, v, rgb, t, alpha)
    subprocess.run(
        ["gltfpack", "-i", base + ".glb", "-o", str(output), "-cc", "-vp", "16"],
        check=True,
    )
