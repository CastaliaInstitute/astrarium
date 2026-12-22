"""Metric reconstruction of Ponte Luiz I. Run with uv run --with numpy --with trimesh --with pillow.
Deck lengths and heights https://www.ulmaconstruction.com/en/projects/restoration-maintenance-works/bridge-luis-oporto-portugal
Geometry follows OSM ways 165660757 and 165660759 © OpenStreetMap contributors.
Member profiles, supports, surface finish and approach grades are illustrative.
"""

import sys
import numpy as np
import trimesh
from PIL import Image
from pathlib import Path

verts = []
cols = []
faces = []
uvs = []
steel = [78, 94, 99]
trim = [117, 135, 137]
dark = [46, 59, 64]
stone = [192, 174, 146]


def beam(a, b, w, h=None, col=steel):
    a, b = np.array(a), np.array(b)
    length = np.linalg.norm(b - a)
    forward = (b - a) / length
    right = np.cross([0, 1, 0] if abs(forward[1]) < 0.98 else [0, 0, 1], forward)
    right /= np.linalg.norm(right)
    up = np.cross(forward, right)
    h = h or w
    r = right * w / 2
    u = up * h / 2
    corners = [
        p + dx * r + dy * u
        for p in (a, b)
        for dx, dy in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    ]
    for j, k, third, m in [
        (0, 3, 2, 1),
        (4, 5, 6, 7),
        (0, 1, 5, 4),
        (1, 2, 6, 5),
        (2, 3, 7, 6),
        (3, 0, 4, 7),
    ]:
        i = len(verts)
        verts.extend([corners[n] for n in (j, k, third, m)])
        faces.extend([[i, i + 1, i + 2], [i, i + 2, i + 3]])
        cols.extend([[*col, 255]] * 4)
        x = np.linalg.norm(corners[j] - corners[k]) / 3
        y = np.linalg.norm(corners[j] - corners[m]) / 3
        uvs.extend([(0, 0), (x, 0), (x, y), (0, y)])


def deck(z0, z1, y, width, upper):
    depth = 2.7 if upper else 1.5
    beam((0, y - 0.22, z0), (0, y - 0.22, z1), width, 0.44, [55, 55, 54])
    # Raised sidewalks and illustrative overhead line supports.
    if upper:
        for z in np.arange(z0 + 4, z1, 27):
            for sign in [-1, 1]:
                beam((sign * 3.22, y, z), (sign * 3.22, y + 5.1, z), 0.12, col=dark)
                beam(
                    (sign * 3.22, y + 4.83, z),
                    (sign * 1.37, y + 4.83, z),
                    0.10,
                    col=dark,
                )
        for sign in [-1, 1]:
            beam(
                (sign * 1.8, y + 4.78, z0), (sign * 1.8, y + 4.78, z1), 0.045, col=dark
            )
    else:
        for sign in [-1, 1]:
            beam(
                (sign * 4.1, y + 0.07, z0),
                (sign * 4.1, y + 0.07, z1),
                1.56,
                0.14,
                [147, 141, 120],
            )
            for z in np.arange(z0 + 1, z1 - 2, 6):
                beam(
                    (0, y + 0.012, z),
                    (0, y + 0.012, z + 2),
                    0.13,
                    0.02,
                    [193, 186, 153],
                )
    for sign in [-1, 1]:
        x = sign * (width / 2 - 0.22)
        for level in [y - depth, y - 0.43, y + 1.08, y + 0.52]:
            beam((x, level, z0), (x, level, z1), 0.29 if level < y else 0.09, col=trim)
        for z in np.arange(z0, z1, 2.0):
            beam((x, y, z), (x, y + 1.12, z), 0.08)
        for z in np.arange(z0, z1 - 3, 4.0):
            for a, b in [(y - depth, y - 0.43), (y - 0.43, y - depth)]:
                beam((x, a, z), (x, b, z + 4), 0.145, col=dark)
        if upper:
            for rail in [-0.7175, 0.7175]:
                x = sign * 1.8 + rail
                beam((x, y + 0.055, z0), (x, y + 0.055, z1), 0.115, 0.11, dark)
    for z in np.arange(z0, z1, 4):
        beam((-width / 2, y - depth, z), (width / 2, y - depth, z), 0.28, 0.3)


deck(-195.625, 195.625, 62, 8.5, True)
centre = 29.3
deck(centre - 87, centre + 87, 10, 10, False)


def rib(t, sign, high):
    # The chord widens toward the stone springings.
    x = sign * (4 + 4 * t * t)
    y = 7.1 + 45.1 * (1 - t * t) + (7.1 - 4 * t * t if high else 0)
    return x, y, centre + 86 * t


for i in range(48):
    t = i / 24 - 1
    nxt = (i + 1) / 24 - 1
    for sign in [-1, 1]:
        for high in [0, 1]:
            a = rib(t, sign, high)
            b = rib(nxt, sign, high)
            beam(a, b, 0.70, 0.54, trim)
            beam(a, rib(nxt, sign, 1 - high), 0.24, 0.20, steel)
            if sign == 1:
                beam(a, rib(nxt, -sign, high), 0.19, 0.2, dark)
                beam(rib(t, -sign, high), b, 0.19, 0.2, dark)
        beam(rib(t, sign, 0), rib(t, sign, 1), 0.27)
        if i % 4 == 0 and 0 < i < 48:
            x, y, z = rib(t, sign, 0)
            beam((sign * 4.8, 9, z), (x, y, z), 0.36, 0.4)
            if i != 24:
                beam((x, rib(t, sign, 1)[1], z), (sign * 4, 59.3, z), 0.56)
# Open lattice piers and abutments
for z, base in [
    (-191, 48),
    (-150, 29),
    (-103, 12),
    (centre - 86, 0),
    (centre + 86, 0),
    (156, 22),
    (191, 49),
]:
    if abs(z - centre) < 90:
        beam((0, 0, z), (0, 8, z), 18, 9, stone)
        beam((0, 7.7, z), (0, 8.15, z), 18.5, 9.5, [216, 196, 170])
    else:
        beam((0, base, z), (0, base + 7, z), 18, 6, stone)
    for sign in [-1, 1]:
        for side in [-1, 1]:
            beam(
                (sign * 7, base + 7, z + side * 2),
                (sign * 3.85, 59.3, z + side),
                0.66,
                0.58,
                trim,
            )
    for a, b in zip(
        np.linspace(base + 7, 59.3, 10)[:-1], np.linspace(base + 7, 59.3, 10)[1:]
    ):

        def span(h):
            return 7 - 3.15 * (h - base - 7) / (59.3 - base - 7)

        for sign in [-1, 1]:
            beam((sign * span(a), a, z), (-sign * span(b), b, z), 0.27, col=trim)
            beam((sign * span(a), a, z - 2), (sign * span(b), b, z + 2), 0.25)
        beam((-span(a), a, z), (span(a), a, z), 0.4)
rng = np.random.default_rng(755)
grain = rng.normal(228, 12, (512, 512))
for n in [12, 48]:
    grain += np.asarray(
        Image.fromarray(rng.normal(0, 6, (n, n)).astype("f")).resize((512, 512))
    )
tex = Image.fromarray(np.clip(grain, 0, 255).astype("uint8")).convert("RGB")
mesh = trimesh.Trimesh(verts, faces, process=False)
mesh.visual = trimesh.visual.TextureVisuals(
    uv=np.array(uvs),
    material=trimesh.visual.material.PBRMaterial(
        baseColorTexture=tex, roughnessFactor=0.8, metallicFactor=0.1
    ),
)
mesh.visual.vertex_attributes["color"] = np.array(cols, dtype="uint8")
print(mesh.bounds, len(faces))
Path(sys.argv[1]).write_bytes(mesh.export(file_type="glb"))
