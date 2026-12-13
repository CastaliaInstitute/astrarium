"""Blender script: export Z-Anatomy's bones and vessels in the same native pose.

blender -b Startup.blend --factory-startup --python scripts/build_z_anatomy_layers.py -- /path/to/output
Then use gltfpack -c -kn -vp 16 -si .45 -slb for each exported GLB.
"""
from pathlib import Path
import sys

import bpy

output = Path(sys.argv[sys.argv.index("--") + 1])
output.mkdir(parents=True, exist_ok=True)
context = bpy.context
deps = context.evaluated_depsgraph_get()
export = bpy.data.collections.new("Astrarium export")
context.scene.collection.children.link(export)

layers = {
    "limb-bones": list(set(bpy.data.collections["Appendicular skeleton"].all_objects) |
                      set(bpy.data.collections["Axial skeleton"].all_objects)),
    "limb-vessels": list(bpy.data.collections["5: Cardiovascular system"].all_objects),
}
for name, sources in layers.items():
    converted = []
    bpy.ops.object.select_all(action="DESELECT")
    for source in sorted(sources, key=lambda item: item.name):
        if source.type not in {"MESH", "CURVE"} or source.name.endswith((".j", ".t")):
            continue
        if source.name.lower().startswith(("beziercircle", "beziercurve", "reference", "text")):
            continue
        evaluated = source.evaluated_get(deps)
        mesh = bpy.data.meshes.new_from_object(evaluated, depsgraph=deps)
        if not mesh.polygons:
            bpy.data.meshes.remove(mesh)
            continue
        obj = bpy.data.objects.new("ZA " + source.name, mesh)
        export.objects.link(obj)
        obj.matrix_world = evaluated.matrix_world
        obj.select_set(True)
        converted.append(obj)
    if not converted:
        raise RuntimeError("No meshes exported for " + name)
    context.view_layer.objects.active = converted[0]
    bpy.ops.export_scene.gltf(filepath=str(output / (name + ".glb")), export_format="GLB",
                             use_selection=True, export_yup=True, export_materials="NONE",
                             export_cameras=False, export_lights=False)
    for obj in converted:
        mesh = obj.data
        bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.meshes.remove(mesh)
