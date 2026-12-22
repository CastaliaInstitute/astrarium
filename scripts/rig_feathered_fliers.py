"""Export feathered dinosaur GLBs with illustrative flap and glide loops.

Run Blender in background with this script and pass INPUT_DIR OUTPUT_DIR after --.
"""

import argparse
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from rig_dinosaur_mesh import blender_point, build_rig, pose_rotation

# (Tail tip to chest, neck to beak, three joints along each spread wing,
# and two landmarks for a tucked hind limb.) Measured in glTF coordinates.
PROFILES = {
    "archaeopteryx": {
        "midline": [(0,.075,-.92),(0,.002,-.61),(0,-.02,-.29),
                    (0,-.023,.19),(0,.125,.477)],
        "head": [(0,.35,.57),(0,.49,.932)],
        "wing": [(.123,.02,.317),(.342,-.105,.38),(.535,-.276,.337),(.707,-.632,.168)],
        "leg": [(.107,-.071,.27),(.19,-.25,.285),(.27,-.371,.201)],
        "frames": 32,
        "stroke": .38,
    },
    "microraptor": {
        "midline": [(0,-.031,-.915),(0,-.175,-.644),(0,-.165,-.41),
                    (0,-.051,.107),(0,.145,.414)],
        "head": [(0,.252,.53),(0,.355,.891)],
        "wing": [(.151,.064,.295),(.44,.094,.26),(.68,.115,.31),(.92,.107,.409)],
        "leg": [(.09,-.081,.123),(.124,-.277,.087),(.166,-.515,-.001)],
        "frames": 38,
        "stroke": .25,
    },
}


def anatomy(profile):
    tip, mid, base, hip, shoulder = profile["midline"]
    neck, beak = profile["head"]
    segments = {
        "trunk": (hip, shoulder, None),
        "tail_base": (hip, base, "trunk"),
        "tail_mid": (base, mid, "tail_base"),
        "tail_tip": (mid, tip, "tail_mid"),
        "neck": (shoulder, neck, "trunk"),
        "head": (neck, beak, "neck"),
    }
    for side, sign in (("left", -1), ("right", 1)):
        for limb, names in (("wing", ("upper", "outer", "feathers")), ("leg", ("thigh", "foot"))):
            points = [(sign * x, y, z) for x, y, z in profile[limb]]
            parent = "trunk"
            for name, start, end in zip(names, points[:-1], points[1:], strict=True):
                bone = f"{side}_{limb}_{name}"
                segments[bone] = (start, end, parent)
                parent = bone
    return {name: (blender_point(start), blender_point(end), parent)
            for name, (start, end, parent) in segments.items()}


def bake(rig, profile):
    rig.animation_data_create()
    trunk = rig.pose.bones["trunk"]
    local_up = trunk.bone.matrix_local.to_3x3().inverted() @ Vector((0, 0, 1))
    for name, duration, power in (("Flap", profile["frames"], profile["stroke"]), ("Glide", 72, .037)):
        action = bpy.data.actions.new(name)
        rig.animation_data.action = action
        for frame in range(duration + 1):
            phase = math.tau * frame / duration
            trunk.location = local_up * (.11 * power * math.cos(phase))
            trunk.keyframe_insert(data_path="location", frame=frame, group="trunk")
            for side, sign in (("left", -1), ("right", 1)):
                for part, scale, delay in (("upper", 1, 0), ("outer", .58, .46), ("feathers", .31, .93)):
                    axis = (.15, 1, .12) if part == "upper" else (.12, 1, .28)
                    roll = sign * scale * power * math.sin(phase - delay)
                    pose_rotation(rig, f"{side}_wing_{part}", axis, roll, frame)
                pose_rotation(rig, f"{side}_leg_thigh", (1, 0, 0), -.09 * power * math.sin(phase), frame)
            for bone, multiplier in (("tail_base", -.32), ("tail_mid", -.15), ("head", .17)):
                pose_rotation(rig, bone, (1, 0, 0), multiplier * power * math.cos(phase - .5), frame)
        rig.animation_data.action = None
        track = rig.animation_data.nla_tracks.new()
        track.name = name
        track.strips.new(name, 0, action)
        track.mute = True
    for track in rig.animation_data.nla_tracks:
        track.mute = False


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("inputs", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    args.output.mkdir(parents=True, exist_ok=True)
    for slug, profile in PROFILES.items():
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.context.scene.render.fps = 24
        bpy.ops.import_scene.gltf(filepath=str(args.inputs / f"{slug}.glb"))
        mesh, = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
        rig = build_rig(mesh, anatomy(profile), spread=.0035)
        bake(rig, profile)
        bpy.ops.export_scene.gltf(filepath=str(args.output / f"{slug}-atlas.glb"),
                                  export_format="GLB", export_animation_mode="NLA_TRACKS")


if __name__ == "__main__":
    main()
