# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy","trimesh>=4.10","manifold3d>=3.3","scipy","networkx"]
# ///
"""Removable dragonfly perch for the original 6.6 mm tabletop crew."""

from pathlib import Path
import json
import numpy as np
import trimesh as tm
from manifold3d import Manifold, Mesh

cabin = Path("artifacts/nautilus-model/cabin")
crew = Path("artifacts/marionettes/print-in-place")
layout = json.loads((cabin / "layout.json").read_text())
out = cabin.parent / "Lula-perch.stl"


def solid(mesh):
    return Manifold(Mesh(mesh.vertices.astype("float32"), mesh.faces.astype("uint32")))


# Print on end. Constant cross section including the 4.8 mm socket.
def bar(x, z, w, h):
    return Manifold.cube((w, 32, h)).translate((x - w / 2, -16, z))


part = bar(0, 0, 32, 14)
for side in (-1, 1):
    part += bar(side * 4, -18, 3.2, 19)
raw = part.rotate((90, 0, 0)).translate((90, 90, 16)).to_mesh()
tm.Trimesh(raw.vert_properties[:, :3], raw.tri_verts).export(out)
printed = tm.load(out)
assert printed.is_volume and len(printed.split()) == 1 and printed.bounds[0, 2] == 0
cap = (
    solid(printed)
    .translate((-90, -90, -16))
    .rotate((-90, 0, 0))
    .translate((65.4, 65, 100))
)
shell = [
    solid(tm.load(cabin / (key + ".stl"))).translate(info["offset"])
    for key, info in layout.items()
    if "offset" in info
]
assert len(shell) == 8
actors = {}
offsets = dict(
    mimo=(144, 0, -13),
    bruno=(-144, 130, 13),
    pip=(-144, -130, 13),
    sand=(0, 0, 0),
    pied=(0, 0, 0),
    lula=(194, 65, -13),
)
for name, offset in offsets.items():
    mesh = tm.load(crew / (name + ".stl"))
    mesh.apply_transform(layout[name]["matrix"])
    mesh.apply_translation(offset)
    if name == "lula":
        print(mesh.center_mass, mesh.bounds)
        assert np.linalg.norm(mesh.center_mass[:2] - [65.4, 65]) < 1
        assert mesh.bounds[0, 2] == 114
    actors[name] = solid(mesh)
for key, obj in dict(**actors, cap=cap).items():
    for i, p in enumerate(shell):
        assert (obj ^ p).volume() < 0.0001, (key, i, (obj ^ p).volume())
    for other, p in actors.items():
        if key != other:
            assert (obj ^ p).volume() < 0.0001, (key, other)
    print(key, "clear")
# Fit dogs first. The left dog's head is below the outer wing.
installed = shell.copy()
for key in ["sand", "pied", "bruno", "pip", "mimo", "cap", "lula"]:
    obj = cap if key == "cap" else actors[key]
    for dz in range(1, 182):
        lifted = obj.translate((0, 0, dz))
        for i, p in enumerate(installed):
            assert lifted.min_gap(p, 1) > 0.12, (key, dz, i)
    installed.append(obj)
    print(key, "insertion passed")
print("bearing area", (actors["lula"].slice(114.01) ^ cap.slice(113.99)).area())
assert (actors["lula"].slice(114.01) ^ cap.slice(113.99)).area() > 800
assert (cap.slice(100.01) ^ shell[5].slice(99.99)).area() > 120

# Reuse the painted workshop geometry, including the two visor highlights.
scene = tm.load_scene(cabin.parent / "crew.glb")
tour = tm.Scene()


def display(v):
    x, y, z = v
    return np.array([x, z, -y]) * 0.001


for key, mesh in scene.geometry.items():
    if key == "mar":
        continue
    actor = "mimo" if key.startswith("mimo-eye") else key
    if actor in offsets:
        mesh.apply_translation(display(offsets[actor]))
    tour.add_geometry(mesh, node_name=key, geom_name=key)
raw = cap.to_mesh()
mount = tm.Trimesh([display(v) for v in raw.vert_properties[:, :3]], raw.tri_verts)
mount.visual.vertex_colors = [215, 145, 62, 255]
tour.add_geometry(mount, node_name="perch", geom_name="perch")
tour.export(cabin.parent / "boarding.glb")
preview = tm.load_scene(cabin.parent / "boarding.glb")
print(list(preview.geometry))
for key, obj in dict(**actors, perch=cap).items():
    low, high = np.array(obj.bounding_box()).reshape(2, 3)
    assert np.allclose(
        preview.geometry[key].bounds,
        np.sort([display(low), display(high)], axis=0),
        atol=1e-6,
    ), key
