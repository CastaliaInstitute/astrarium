"""Build Spruce Tree House from Open Heritage 3D, DOI 10.26301/5vwp-yh91.
CC BY-NC-SA 4.0. Units are metres. Run with a destination GLB and gltfpack
on PATH. Requires numpy, scipy, pymeshlab and brotli. Optional absolute
SPRUCE_CACHE path stores the cropped survey for reuse. SPRUCE_SURFACE
optionally caches the triangulation of that same survey before filtering.
"""

from scipy.ndimage import gaussian_filter, grey_opening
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
            + "CyArk, Texas Tech University, University of California at Berkeley, INSIGHT, DOI 10.26301/5vwp-yh91"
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
cache = os.getenv("SPRUCE_CACHE", "full.npz")
if not Path(cache).exists():
    u = "https://pointcloud.ucsd.edu/archive_temp/oh3d_store/oh3d-vis/datasets/5vwp-yh91/potree/5vwp-yh91_lidar_terrestrial/metadata.json"
    meta = json.loads(response_bytes(u))
    p, c, e = load_cloud(
        u,
        meta,
        24000000,
        dict(bounds=[723063.727, 4118179.12, 723101.431, 4118264.12], crs="EPSG:26912"),
    )
    print(p.shape, e)
    p -= np.array([0.077, 11.497, -76.054])
    np.savez(cache, p=p, c=c[:, :3])

# Optional cached Poisson surface from the same crop and source.
base_cache = os.getenv("SPRUCE_SURFACE")
if base_cache and Path(base_cache).exists():
    with np.load(base_cache) as raw:
        v, t, rgb = raw["v"], raw["t"], raw["rgb"]
else:
    a = np.load(cache)
    p = a["p"].astype(float)
    c = a["c"]
    x, y, z = p.T
    front = np.interp(
        z, [0, 6, 14, 20, 50, 56, 68, 76], [6, 8, 14, 18, 17.9, 15, 10, 6]
    )
    ok = (
        (z >= 0)
        & (z <= 76)
        & (y >= -0.1)
        & (y < 22.3)
        & (x >= 0)
        & (x < 37.63)
        & ((x > front) | (y < 4.5) | (y > 10.5))
        & (c.max(1) > 0)
    )
    p = p[ok]
    c = c[ok]
    _, i = np.unique(np.floor(p / 0.046).astype("i4"), axis=0, return_index=True)
    print(len(p), len(i), flush=True)
    s = m.MeshSet()
    s.add_mesh(m.Mesh(vertex_matrix=p[i]))
    s.compute_normal_for_point_clouds(
        k=18, flipflag=True, viewpos=np.array([-12.0, 6.0, 38.0])
    )
    s.generate_surface_reconstruction_screened_poisson(depth=10, threads=2)
    r = s.current_mesh()
    v = r.vertex_matrix()
    t = r.face_matrix()
    d, n = cKDTree(p).query(v, k=5, workers=4)
    t = t[(d[t, 0] < 0.52).all(1)]
    g = coo_matrix(
        (np.ones(t.size), (t.flatten(), np.roll(t, 1, axis=1).flatten())),
        shape=(len(v), len(v)),
    )
    _, labels = connected_components(g, directed=False)
    t = t[np.bincount(labels)[labels[t[:, 0]]] > 500]
    ids, idx = np.unique(t.flatten(), return_inverse=True)
    rgb = np.median(c[n[ids]], axis=1)
    v = v[ids]
    print(v.min(0), v.max(0), len(t))
    t = idx.reshape(-1, 3)
    del p, c, s, r, d, n

    if base_cache:
        np.savez(base_cache, v=v, t=t, rgb=rgb)

# Suppress overexposed seams in the scan, preserving the survey's local hues.
lum = rgb @ np.array([0.3, 0.59, 0.11])
tone = 190 * (np.clip(lum, 2, 225) / 225) ** 1.18
rgb = (
    0.55 * rgb / np.maximum(1, lum[:, None]) + 0.45 * np.array([1.29, 0.95, 0.68])
) * tone[:, None]
rgb = np.clip(rgb, 2, 235)
g = coo_matrix(
    (np.ones(t.size), (t.flatten(), np.roll(t, 1, axis=1).flatten())),
    shape=(len(v), len(v)),
)
g = (g + g.T).tocsr()
s = np.maximum(1, np.asarray(g.sum(1)))
for i in range(2):
    rgb = 0.48 * rgb + 0.52 * (g @ rgb / s)
# Suppress disconnected foreground vegetation from below the occupation level.
x, y, z = v.T
edge = np.interp(
    z, [0, 7, 15, 22, 29, 45, 52, 58, 65, 76], [7, 10, 15, 17, 19, 20, 18, 13, 11, 7]
)
t = t[((y > 9.8) | ((x > edge) & (y > 3.1)))[t].all(1)]

g = coo_matrix(
    (np.ones(t.size), (t.flatten(), np.roll(t, 1, axis=1).flatten())),
    shape=(len(v), len(v)),
)
_, labels = connected_components(g, directed=False)
t = t[np.bincount(labels)[labels[t[:, 0]]] > 650]
ids, idx = np.unique(t.flatten(), return_inverse=True)
v = v[ids]
rgb = rgb[ids]
t = idx.reshape(-1, 3)
# Interpolate low terrestrial returns across the foreground at 20 cm spacing.
rng = np.random.default_rng(27)
h, w = 169, 385
i = np.arange(h * w).reshape(h, w)[:-1, :-1].flatten()
tris = np.r_[np.c_[i, i + w, i + 1], np.c_[i + 1, i + w, i + w + 1]]
x, z = np.indices((h, w)) * 0.2
noise = (
    gaussian_filter(rng.normal(size=x.shape), 5) * 2.8
    + gaussian_filter(rng.normal(size=x.shape), 1) * 0.085
)
y = (
    4.42
    + noise * 0.68
    - 0.145 * np.maximum(0, 16 - x) ** 1.45
    - 0.04 * np.maximum(0, x - 25)
)
y -= 0.12 * np.maximum(0, abs(z - 38) - 29) ** 1.45
y = np.maximum(0, y)
with np.load(cache) as raw:
    cloud = raw["p"]
    X, Y, Z = cloud.T
    keep = (X >= 0) & (X <= 22) & (Z >= 0) & (Z <= 76) & (Y < 6)
    X, Y, Z = cloud[keep].T
    colors = raw["c"][keep].astype(float)
    del cloud
cell = np.rint(X * 5).astype(int) * w + np.rint(Z * 5).astype(int)
order = np.lexsort((Y, cell))
keys, start, count = np.unique(cell[order], return_index=True, return_counts=True)
index = order[start + ((count - 1) * 0.22).astype(int)]
samples = np.full(h * w, np.nan)
samples[keys] = Y[index]
samples = samples.reshape(h, w)


def fill(a, sigma):
    weights = np.isfinite(a)
    norm = gaussian_filter(weights.astype(float), sigma)
    return gaussian_filter(np.nan_to_num(a), sigma) / np.maximum(0.0001, norm), norm


surface, confidence = fill(samples, 1.55)
blend = (
    np.clip(confidence * 3, 0, 1)
    * np.clip((x - 1) / 5, 0, 1)
    * np.clip((21 - x) / 5, 0, 1)
)
# Trunks and shrubs can be the only returns in a cell. Estimate the lower
# envelope over 2.6 m, retaining short-scale stone relief close to it.
filled = np.where(confidence > 0.05, surface, y)
lower = gaussian_filter(grey_opening(filled, size=(13, 13)), 2)
surface = np.clip(surface, lower - 0.18, lower + 0.17)
surface = gaussian_filter(np.clip(surface, y - 0.92, y + 0.6), 1.15)
surface = np.maximum(0, surface)
y = np.maximum(0, y * (1 - blend) + surface * blend)
ledge = np.stack([x, y, z], axis=2)
# Use the colours nearest the measured floor, rejecting black and clipped returns.
lum = colors @ np.array([0.30, 0.59, 0.11])
good = (abs(Y - samples.ravel()[cell]) < 0.24) & (lum > 10) & (lum < 235)
n = np.bincount(cell[good], minlength=h * w)
sand = (1 + noise * 0.4 + rng.normal(0, 0.05, x.shape))[:, :, None] * [95, 76, 53]
for k in range(3):
    a = np.bincount(cell[good], weights=colors[good, k], minlength=h * w) / np.maximum(
        n, 1
    )
    a[n == 0] = np.nan
    color, weight = fill(a.reshape(h, w), 0.9)
    mix = blend * np.clip(weight * 3, 0, 1) * 0.65
    sand[:, :, k] = sand[:, :, k] * (1 - mix) + np.clip(color * 0.64, 35, 128) * mix
print("ledge cells", len(keys), "coloured samples", good.sum())
# Fill small gaps between scan lines along the top rim, behind measured rock.
a = np.where(v[:, 1] > 13)[0]
yy = x * 0.36 + 12.8
dist, nb = cKDTree(v[a, 1:]).query(np.stack([yy, z], axis=2))
rim = np.stack([gaussian_filter(v[a[nb], 0], 2) + 0.6, yy, z], axis=2)
rock = gaussian_filter(rgb[a[nb]], (2, 2, 0)) * 0.83
valid = (dist.flatten()[tris] < 1.25).all(1)
t = np.vstack([t, tris + len(v), tris[valid] + len(v) + w * h])
v = np.vstack([v, ledge.reshape(-1, 3), rim.reshape(-1, 3)])
rgb = np.vstack([rgb, sand.reshape(-1, 3), rock.reshape(-1, 3)])

# Close sight lines through the unmeasured rear of the recess.
h, w = 51, 366
y, z = np.indices((h, w))
y = y * 0.21 + 2
z = z * 0.21
d, nearest = cKDTree(v[:, 1:]).query(np.stack([y, z], axis=2))
back = np.stack([gaussian_filter(np.maximum(34, v[nearest, 0] + 2), 3), y, z], axis=2)
color = gaussian_filter(rgb[nearest], (3, 3, 0)) * 0.16
i = np.arange(h * w).reshape(h, w)[:-1, :-1].flatten()
faces = np.r_[np.c_[i, i + w, i + 1], np.c_[i + 1, i + w, i + w + 1]]
faces = faces[(d.flatten()[faces] < 1.55).all(1)]
t = np.vstack([t, len(v) + faces])
v = np.vstack([v, back.reshape(-1, 3)])
rgb = np.vstack([rgb, color.reshape(-1, 3)])
ids, idx = np.unique(t.flatten(), return_inverse=True)
v = v[ids]
rgb = rgb[ids]
x, y, z = v.T
fade = np.minimum.reduce([x / 4, z / 5, (76 - z) / 5, (22 - y) / 3, (y + 0.15) / 2])
fade = np.minimum(fade, np.where((x > 30) & (y > 10), (12.3 - y) * 0.55, 1))
fade = np.clip(fade, 0, 1)
save("mesa-hd", v, np.clip(rgb, 0, 255), idx.reshape(-1, 3), fade)

subprocess.run(
    [
        "gltfpack",
        "-i",
        "mesa-hd.glb",
        "-o",
        str(out),
        "-cc",
        "-vp",
        "16",
        "-si",
        "0.70",
    ],
    check=True,
)
