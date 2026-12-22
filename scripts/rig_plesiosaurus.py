"""Rig the atlas's textured Plesiosaurus in Blender 4.4.

Run: blender -b --factory-startup --python scripts/rig_plesiosaurus.py
"""
import math
from pathlib import Path
import sys

import bpy
from mathutils import Quaternion, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from rig_dinosaur_mesh import blender_point, build_rig, pose_rotation

ROOT = Path(__file__).resolve().parents[1]
MODELS = ROOT / "parent-pwa" / "dinosaurs"
CENTER = {
    "trunk": ((0, -.16, -.43), (0, -.12, .02), None),
    "tail_base": ((0, -.16, -.43), (0, -.24, -.66), "trunk"),
    "tail_tip": ((0, -.24, -.66), (0, -.24, -.95), "tail_base"),
    "neck_base": ((0, -.12, .02), (0, -.025, .23), "trunk"),
    "neck_middle": ((0, -.025, .23), (0, .19, .45), "neck_base"),
    "neck_tip": ((0, .19, .45), (0, .24, .73), "neck_middle"),
    "head": ((0, .24, .73), (0, .20, .95), "neck_tip"),
}
PAIR = {
    "fore": ((.21, -.24, -.045), (.54, -.275, -.080), (.94, -.27, -.10)),
    "hind": ((.16, -.27, -.48), (.41, -.30, -.57), (.66, -.30, -.60)),
}
FRAMES = 48


def anatomy():
    segments = {name: (blender_point(head), blender_point(tail), parent)
                for name, (head, tail, parent) in CENTER.items()}
    for pair, (root, joint, tip) in PAIR.items():
        for side, sign in (("left", -1), ("right", 1)):
            def flank(point):
                return blender_point((sign * point[0], point[1], point[2]))
            name = pair + "_" + side
            segments[name] = (flank(root), flank(joint), "trunk")
            segments[name + "_tip"] = (flank(joint), flank(tip), name)
    return segments


def flipper_pose(rig, name, sign, roll, sweep, feather, frame):
    bone = rig.pose.bones[name]
    rest = bone.bone.matrix_local.to_3x3().inverted()
    span = (bone.bone.tail_local - bone.bone.head_local).normalized()
    move = Quaternion(rest @ Vector((0, 0, 1)), sign * sweep)
    rise = Quaternion(rest @ Vector((0, 1, 0)), -sign * roll)
    pitch = Quaternion(rest @ span, sign * feather)
    bone.rotation_mode = "QUATERNION"
    bone.rotation_quaternion = move @ rise @ pitch
    bone.keyframe_insert(data_path="rotation_quaternion", frame=frame, group=name)


def animate(rig):
    rig.animation_data_create()
    for clip in ("Swim", "Glide"):
        action = bpy.data.actions.new(clip)
        rig.animation_data.action = action
        for frame in range(FRAMES + 1):
            wave = math.tau * frame / FRAMES
            for i, name in enumerate(("neck_base", "neck_middle", "neck_tip", "head")):
                pose_rotation(rig, name, (0, 0, 1), .027 * math.sin(wave * 2 - i * .37), frame)
            for i, name in enumerate(("tail_base", "tail_tip")):
                pose_rotation(rig, name, (0, 0, 1), .061 * math.sin(wave * 2 - i * .52), frame)
            for pair, delay in (("fore", 0), ("hind", 1.06)):
                # Fore and hind pairs oscillate together with a slight phase
                # offset, an illustrative reading of Muscutt et al. (2017).
                phase = wave - delay
                power = .40 if clip == "Swim" else .051
                for side, sign in (("left", -1), ("right", 1)):
                    name = pair + "_" + side
                    flipper_pose(rig,name,sign,power*math.sin(phase),.30*power*math.cos(phase),
                                 .49*power*math.sin(phase+.77),frame)
                    flipper_pose(rig,name+"_tip",sign,.32*power*math.sin(phase-.58),0,
                                 .24*power*math.sin(phase),frame)
        rig.animation_data.action = None
        track = rig.animation_data.nla_tracks.new()
        track.name = clip
        track.strips.new(clip, 0, action)
        track.mute = True
    for track in rig.animation_data.nla_tracks:
        track.mute = False


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps = 24
bpy.context.scene.frame_start = 0
bpy.context.scene.frame_end = FRAMES
bpy.ops.import_scene.gltf(filepath=str(MODELS / "plesiosaurus-reconstruction.glb"))
mesh, = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
rig = build_rig(mesh, anatomy(), spread=.007)
rig.name = "Plesiosaurus swim rig"
animate(rig)
bpy.ops.export_scene.gltf(filepath=str(MODELS / "animated" / "plesiosaurus-atlas.glb"),
                          export_format="GLB", export_animation_mode="NLA_TRACKS")
