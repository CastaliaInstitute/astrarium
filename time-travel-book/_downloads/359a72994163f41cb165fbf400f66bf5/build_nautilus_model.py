# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy","trimesh>=4.10","manifold3d>=3.3","scipy","networkx"]
# ///
"""Build a digital flight model and two single-print adaptations. Run from the project root."""

from pathlib import Path
import json
import subprocess
from math import sin, cos, pi, sqrt, degrees
import numpy as np
import trimesh as tm
from manifold3d import Manifold as M, Mesh

out = Path("artifacts/nautilus-model")
out.mkdir(parents=True, exist_ok=True)
source = json.loads(subprocess.check_output(["node", "scripts/nautilus_ship.mjs"]))
scale = source["unit"] * 1000 / 200
stretch = source["stretch"]
scene = tm.Scene()
scene.graph.update(frame_to="CabinLining", translation=[0, 0, 0])
scene.graph.update(frame_to="Cockpit", translation=[0, 0, 0])
for name, pivot in source["pivots"].items():
    scene.graph.update(frame_to=name, translation=pivot)
for index, o in enumerate(source["objects"]):
    mesh = tm.Trimesh(o["points"], np.reshape(o["faces"], (-1, 3)), process=False)
    mesh.update_faces(mesh.nondegenerate_faces())
    mesh.remove_unreferenced_vertices()
    mesh.merge_vertices()
    if o["backSide"]:
        mesh.invert()
    mesh.visual = tm.visual.TextureVisuals(
        material=tm.visual.material.PBRMaterial(
            name=o["name"],
            baseColorFactor=[*bytes.fromhex(o["color"]), round(255 * o["opacity"])],
            alphaMode="BLEND" if o["opacity"] < 1 else "OPAQUE",
            roughnessFactor=o["rough"],
            metallicFactor=o["metal"],
            doubleSided=o["opacity"] == 1 and not o["backSide"],
        )
    )
    parent = o.get("parent")
    if parent in source["pivots"]:
        mesh.apply_translation(-np.array(source["pivots"][parent]))
    scene.add_geometry(mesh, parent_node_name=parent, node_name=f"{index:03} {o['name']}")
scene.export(out / "nautilus.glb")
print("Digital geometry", len(scene.geometry), scene.bounds, scene.extents)


# Ship coordinates here are bow, port, up. All dimensions before conversion
# use the same nonuniform longitudinal factor as Astrarium.
def oval(pos, r, angle=0, n=64):
    return M.sphere(1, n).scale(r).rotate((0, 0, angle)).translate(pos)


def post(p, h, r1, r2=-1):
    return M.cylinder(h, r1, r2, 40).translate(p)


def bead(a, b, r):
    return M.batch_hull([M.sphere(r, 16).translate(p) for p in (a, b)])


def sole(pos, r, edge, base):
    # Match the upper profile down to its widest section, then chamfer to the bed.
    x, y, z = pos
    a, b, h = r
    cap = oval(pos, r, n=96).trim_by_plane((0, 0, 1), z - 0.002)
    rim = M.cylinder(0.014, 1, 1, 96).scale((a, b, 1)).translate((x, y, z - 0.012))
    foot = (
        M.cylinder(0.012, 1, 1, 96)
        .scale((a - edge / stretch, b - edge, 1))
        .translate((x, y, base))
    )
    return cap + M.batch_hull([foot, rim])


spec = source["geometrySpec"]


def print_axes(xyz):
    # Three.js is X forward, Y up, Z starboard. Mirror the entire symmetric
    # print across its centreline so the bed plane is XY.
    x, y, z = xyz
    return x, z, y


cx, cy, cz = print_axes(spec["canopyCenter"])
rx, ry, rz = print_axes(spec["canopyRadii"])


def pane(start, end, top, bottom):
    # Raised pane panel bounded by the actual Three.js canopy angles.
    vertices = []
    triangles = []
    nx = 42
    ny = 15
    for radius in (0.96, 1.025):
        for j, t in enumerate(np.linspace(top, bottom, ny + 1)):
            for i, a in enumerate(np.linspace(start, end, nx + 1)):
                vertices.append(
                    [
                        cx - rx * radius * cos(a) * sin(t),
                        cy + ry * radius * sin(a) * sin(t),
                        cz + rz * radius * cos(t),
                    ]
                )
    offset = (nx + 1) * (ny + 1)

    def quad(a, b, c, d):
        triangles.extend([[a, b, c], [a, c, d]])

    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i
            b = a + 1
            c = b + nx + 1
            d = c - 1
            quad(a, b, c, d)
            quad(d + offset, c + offset, b + offset, a + offset)
            for edge, p, q in [
                (j == 0, a, b),
                (i == nx - 1, b, c),
                (j == ny - 1, c, d),
                (i == 0, d, a),
            ]:
                if edge:
                    quad(q, p, p + offset, q + offset)
    tri = tm.Trimesh(vertices, triangles)
    tri.fix_normals()
    return M(Mesh(tri.vertices.astype("float32"), tri.faces.astype("uint32")))


base = -0.36
hull = spec["hull"]
origin, radii = print_axes(hull["center"]), print_axes(hull["radii"])
ship = sole(origin, radii, 0.27, base)
ship += oval((cx, cy, cz), (rx, ry, rz), n=128).trim_by_plane((0, 0, 1), 0.08)
for window in spec["windows"]:
    ship += pane(window["from"], window["to"], window["top"], window["bottom"])


def ridge(x):
    return (x, cy, cz + rz * sqrt(1 - ((x - cx) / rx) ** 2))


samples = np.linspace(*spec["ridgeEnds"], 22)
for start, end in zip(samples, samples[1:]):
    ship += bead(ridge(start), ridge(end), 0.039)
for mast in [spec["mastBase"], spec["mastTip"]]:
    ship += oval(print_axes(mast["center"]), print_axes(mast["radii"]), n=40)
foot = np.array(print_axes(spec["mastBase"]["center"]))
ship += bead(tuple(foot + (-.045, 0, .05)), print_axes(spec["mastTip"]["center"]), .078)
for motor in spec["motors"]:
    x, y, z = print_axes(motor["pivot"])
    mount, fin = motor["mount"], motor["fin"]
    mx, my, mz = print_axes(mount["center"])
    ship += (
        sole((0, 0, mz), print_axes(mount["radii"]), 0.18, base)
        .rotate((0, 0, -degrees(mount["rotation"][1])))
        .translate((mx, my, 0))
    )
    ship += sole((x, y, z), print_axes(motor["casing"]["radii"]), 0.23, base)
    ship += (
        oval((0, 0, 0), print_axes(fin["radii"]))
        .rotate((0, -degrees(fin["rotation"][2]), 0))
        .translate(tuple(np.array((x, y, z)) + print_axes(fin["center"])))
    )
    # Turbine cowling, inset boss and raised radial vanes.
    ship += (
        post((0, 0, 0), 0.245, 0.32, 0.297)
        .rotate((0, 90, 0))
        .translate((x + .39, y, z))
    )
    ship += (
        post((0, 0, 0), 0.055, 0.302, 0.285)
        .rotate((0, 90, 0))
        .translate((x + .626, y, z))
    )
    ship -= post((0, 0, 0), 0.14, 0.241).rotate((0, 90, 0)).translate((x + .616, y, z))
    ship += oval((x + .62, y, z), (0.09, 0.084, 0.084), n=32)
    for k in range(12):
        a = k * pi / 6
        ship += bead(
            (x + .618, y + 0.102 * cos(a), z + 0.102 * sin(a)),
            (x + .618, y + 0.217 * cos(a + 0.16), z + 0.217 * sin(a + 0.16)),
            0.021,
        )

# Thicken the lamp shells and rolled seam for a one-piece print.
for lamp in spec["lamps"]:
    a, b, h = print_axes(lamp["radii"])
    _, yaw, pitch = lamp["rotation"]
    ship += (
        oval((0, 0, 0), (a * 1.08, b, h))
        .rotate((0, -degrees(pitch), -degrees(yaw)))
        .translate(print_axes(lamp["center"]))
    )
hx, hy, _ = origin
a, b, _ = radii
ship += M.cylinder(.068, 1, 1, 128).scale((a + .016, b + .02, 1)).translate((hx, hy, -.053))
for angle in np.linspace(0, 2 * pi, spec["rivets"], endpoint=False):
    ship += oval(
        (hx + (a - .01) * cos(angle), hy + (b - .002) * sin(angle), .016),
        (.028, .033, .034), n=16
    )
ship = ship.translate((0.27, 0, -base)).scale((stretch * scale, scale, scale))


def save(name, obj):
    raw = obj.to_mesh()
    model = tm.Trimesh(raw.vert_properties[:, :3], raw.tri_verts)
    print(
        name,
        model.extents,
        model.bounds[0],
        model.is_volume,
        len(model.split(only_watertight=False)),
        model.euler_number,
    )
    assert model.is_volume and len(model.split(only_watertight=False)) == 1
    assert abs(model.bounds[0, 2]) < 1e-4 and max(model.extents[:2]) < 175
    assert model.euler_number == (2 if name == "nautilus" else -6)
    model.apply_translation([90, 90, 0])
    model.export(out / (name + ".stl"))
    return model


save("nautilus", ship)
holes = [
    ((x + 0.27) * stretch * scale, s * y * scale)
    for x, y in [(-1.85, 0.84), (1.54, 0.79)]
    for s in (-1, 1)
]
fly = ship
for x, y in holes:
    fly -= post((x, y, -1), 65, 1.35)
save("nautilus-flight", fly)


# A matching rigid frame keeps the lines vertical when held level.
def rail(a, b):
    return M.batch_hull([post((*p, 0), 6, 5.5) for p in [a, b]])


yoke = rail(holes[0], holes[1]) + rail(holes[2], holes[3])
yoke += M.cube((99, 16, 6), center=True).translate((3, 0, 3))
for x, y in holes:
    yoke -= post((x, y, -1), 8, 1.35)
save("flight-handle", yoke)
(out / "suspension.json").write_text(
    json.dumps(dict(scale="1:200", hole_diameter_mm=2.7, positions_mm=holes), indent=2)
)
