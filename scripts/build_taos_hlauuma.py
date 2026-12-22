"""Reconstruct the south face of Hlauuma from the Open Heritage 3D survey.
Source https://doi.org/10.26301/yva5-pc90 by Nolte Engineering, URC Ventures,
CyArk. CC BY-NC-SA 4.0. Requires numpy, scipy, pymeshlab, brotli and gltfpack.
Run with the destination GLB as the only argument. All units are metres.
"""

import subprocess
import tempfile
import os
from pathlib import Path
import numpy as np
import json
import struct
import sys
from scipy.spatial import cKDTree
from build_heritage_potree import load_cloud, response_bytes
import pymeshlab as m
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components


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
            copyright="Open Heritage 3D / "
            + "Nolte Engineering, URC Ventures, CyArk, DOI 10.26301/yva5-pc90"
            + " / CC BY-NC-SA 4.0 / triangulated and colour filtered",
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


out = Path(sys.argv[1]).resolve()
scratch = tempfile.TemporaryDirectory()
os.chdir(scratch.name)
url = "https://pointcloud.ucsd.edu/archive_temp/oh3d_store/oh3d-vis/datasets/yva5-pc90/potree/yva5-pc90_lidar_terrestrial/metadata.json"

cache = os.getenv("HLAUUMA_CACHE")
if cache and Path(cache).is_file():
    data = np.load(cache)
else:
    meta = json.loads(response_bytes(url))
    o = np.array(meta["boundingBox"]["min"][:2])
    lo = [248, 391]
    hi = [361, 493]
    p, c, e = load_cloud(url, meta, 4500000, dict(bounds=[o + lo, o + hi], crs="local"))
    p += [lo[0], 0, -lo[1]]
    print(p.shape, e["finestNominalSpacingMeters"], np.percentile(p[:, 1], [2, 50, 98]))
    data = dict(p=p, c=c)
    if cache:
        np.savez(cache, p=p, c=c)
p = data["p"].astype(float)
c = data["c"][:, :3].astype(float)
x, y, z = p.T
ok = (
    (x >= 266)
    & (x <= 341)
    & (z >= -476)
    & (z <= -415)
    & (y >= 128)
    & (y <= 145)
    & (c.max(1) > 0)
)
p = p[ok]
c = c[ok]
_, i = np.unique(np.floor(p / 0.082).astype("i4"), axis=0, return_index=True)
print(len(p), len(i), flush=True)
s = m.MeshSet()
s.add_mesh(m.Mesh(vertex_matrix=p[i]))
s.compute_normal_for_point_clouds(
    k=19, flipflag=True, viewpos=np.array([306.0, 138.0, -388.0])
)
s.generate_surface_reconstruction_screened_poisson(depth=10, threads=2)
r = s.current_mesh()
v = r.vertex_matrix()
t = r.face_matrix()
d, n = cKDTree(p).query(v, k=5, workers=4)
t = t[(d[t, 0] < 0.73).all(1)]
g = coo_matrix(
    (np.ones(t.size), (t.flatten(), np.roll(t, 1, axis=1).flatten())),
    shape=(len(v), len(v)),
)
_, labels = connected_components(g, directed=False)
t = t[np.bincount(labels)[labels[t[:, 0]]] > 85]
ids, idx = np.unique(t.flatten(), return_inverse=True)
rgb = np.median(c[n[ids]], axis=1)
rgb = (np.clip(rgb / 255, 0, 1) ** 2.2) * 255
v = v[ids]
print(v.min(0), v.max(0), v.mean(0), len(t))
v -= v.min(0)
v = v.astype("<f4")
c = rgb.astype("u1")
t = idx.reshape(-1, 3)
# Crop stray foreground returns and fade the plaza edge over three metres.
x, y, z = v.T
edge = np.minimum.reduce([x - 2, 74 - x, 49 - z - 0.13 * (x - 38), z - 1])
t = t[(edge[t] > 0).all(1)]
graph = coo_matrix(
    (np.ones(t.size), (t.flatten(), np.roll(t, 1, axis=1).flatten())),
    shape=(len(v), len(v)),
)
_, label = connected_components(graph, directed=False)
t = t[np.bincount(label)[label[t[:, 0]]] > 3200]
ids, idx = np.unique(t.flatten(), return_inverse=True)
q = v[ids].copy()
rgb = c[ids, :3].astype(float)
t = idx.reshape(-1, 3)
g = coo_matrix(
    (np.ones(t.size), (t.flatten(), np.roll(t, 1, axis=1).flatten())),
    shape=(len(ids), len(ids)),
)
g = (g + g.T).tocsr()
s = np.asarray(g.sum(1))
for i in range(5):
    rgb = 0.39 * rgb + 0.61 * (g @ rgb / s)
    q = 0.68 * q + 0.32 * (g @ q / s)
# Suppress sky-coloured returns on adobe edges, retaining luminance.
lum = rgb @ np.array([0.30, 0.59, 0.11])
rgb = 0.62 * rgb + 0.38 * lum[:, None] * [1.33, 0.94, 0.63]
rgb = np.clip(rgb * 0.87 + [5, 3, 2], 0, 255)
e = edge[ids]
q[:, 1] -= np.minimum(q[:, 1], 2.5) * np.clip(1 - e / 4, 0, 1) ** 2
print(q.min(0), q.max(0))
save("clean", q, rgb, t, np.clip(e / 3, 0, 1))

subprocess.run(
    ["gltfpack", "-i", "clean.glb", "-o", str(out), "-cc", "-vp", "15", "-si", "0.52"],
    check=True,
)
