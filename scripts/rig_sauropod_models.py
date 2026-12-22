"""Rig the atlas's textured CC0 sauropods in Blender 4.4+.

Invoke with blender -b --factory-startup --python scripts/rig_sauropod_models.py --
INPUT_DIR OUTPUT_DIR [SLUG ...]. Inputs are the original Mint GLBs, named by source slug.
Landmarks are measured from each source mesh in glTF coordinates (right, up, forward).
"""
import argparse
from dataclasses import dataclass
import math
from pathlib import Path
import sys

import bpy
sys.path.insert(0, str(Path(__file__).resolve().parent))
from rig_dinosaur_mesh import blender_point, build_rig, leg_rotation, pose_rotation, smooth


@dataclass
class Landmarks:
    # Midline points run from the tail tip through the torso to the nose.
    spine: list
    hips: tuple
    # Hip, knee, ankle and toe for the hind and fore legs on one side.
    hind: list
    fore: list
    opposite: tuple | None = None


MODELS = {
    "apatosaurus": Landmarks(
        [(0,-.55,-.94),(0,-.537,-.65),(0,-.50,-.34),(0,-.415,-.025),
         (0,-.285,.40),(0,-.12,.54),(0,.12,.665),(0,.40,.72),(0,.72,.78),(0,.78,.932)], (3,4),
        [(.115,-.44,-.02),(.116,-.63,.026),(.117,-.815,-.019),(.117,-.865,.073)],
        [(.117,-.32,.40),(.119,-.61,.347),(.12,-.815,.41),(.12,-.865,.491)]),
    "saltasaurus": Landmarks(
        [(0,-.244,-.94),(0,-.27,-.64),(0,-.235,-.33),(0,-.161,-.083),
         (0,-.21,.346),(0,-.16,.55),(0,.024,.692),(0,.267,.704),(0,.542,.70),(0,.59,.936)], (3,4),
        [(.192,-.182,-.082),(.192,-.392,-.008),(.192,-.629,-.08),(.192,-.69,.035)],
        [(.165,-.235,.353),(.174,-.47,.327),(.178,-.633,.387),(.18,-.69,.499)]),
    "supersaurus": Landmarks(
        [(0,-.412,-.94),(0,-.394,-.63),(0,-.378,-.34),(0,-.317,-.115),
         (0,-.202,.226),(0,-.113,.402),(0,.085,.542),(0,.345,.631),(0,.702,.763),(0,.75,.94)], (3,4),
        [(.167,-.309,-.115),(.171,-.566,-.082),(.174,-.787,-.14),(.175,-.846,-.056)],
        [(.14,-.231,.229),(.146,-.534,.202),(.15,-.782,.238),(.15,-.846,.336)]),
    "alamosaurus": Landmarks(
        [(0, -.63, -.95), (0, -.59, -.63), (0, -.54, -.32), (0, -.46, .045),
         (0, -.35, .42), (0, -.11, .59), (0, .19, .68), (0, .52, .68),
         (0, .75, .80), (0, .78, .94)], (3, 4),
        [(.115, -.47, .045), (.12, -.68, .115), (.12, -.825, .03), (.12, -.885, .14)],
        [(.11, -.35, .42), (.12, -.63, .39), (.12, -.825, .43), (.12, -.885, .52)]),
    "amargasaurus-dinosaur": Landmarks(
        [(0, -.29, -.95), (0, -.28, -.64), (0, -.27, -.37), (0, -.25, -.04),
         (0, -.21, .38), (0, -.06, .60), (0, .15, .71), (0, .49, .71),
         (0, .67, .82), (0, .69, .94)], (3, 4),
        [(.14, -.25, -.05), (.15, -.48, .035), (.15, -.72, -.073), (.15, -.79, .04)],
        [(.14, -.23, .39), (.15, -.49, .34), (.15, -.72, .39), (.15, -.79, .48)]),
    "dreadnoughtus": Landmarks(
        [(0, -.54, -.95), (0, -.46, -.64), (0, -.42, -.35), (0, -.33, -.07),
         (0, -.25, .34), (0, -.08, .54), (0, .16, .67), (0, .52, .72),
         (0, .76, .81), (0, .78, .94)], (3, 4),
        [(.145, -.33, -.09), (.145, -.56, -.015), (.145, -.80, -.105), (.145, -.87, .02)],
        [(.145, -.26, .34), (.145, -.54, .285), (.145, -.80, .33), (.145, -.87, .425)]),
    "mamenchisaurus": Landmarks(
        [(0, -.57, -.95), (0, -.54, -.64), (0, -.50, -.33), (0, -.43, .015),
         (0, -.32, .39), (0, -.09, .57), (0, .20, .66), (0, .53, .73),
         (0, .74, .84), (0, .77, .94)], (3, 4),
        [(.115, -.42, .005), (.12, -.625, .08), (.12, -.82, -.01), (.12, -.88, .075)],
        [(.10, -.31, .34), (.11, -.60, .31), (.11, -.82, .37), (.11, -.88, .46)]),
    "nigersaurus": Landmarks(
        [(0, -.31, -.95), (0, -.23, -.67), (0, -.16, -.40), (0, -.13, -.25),
         (0, -.12, .27), (0, .04, .46), (0, .26, .52), (0, .57, .50),
         (0, .69, .67), (0, .65, .94)], (3, 4),
        [(.19, -.14, -.25), (.19, -.40, -.21), (.19, -.73, -.31), (.19, -.82, -.19)],
        [(.17, -.12, .24), (.17, -.44, .215), (.17, -.74, .265), (.17, -.82, .36)]),
    "patagotitan": Landmarks(
        [(0, -.57, -.95), (0, -.48, -.66), (0, -.39, -.38), (0, -.29, -.10),
         (0, -.22, .26), (0, -.05, .48), (0, .19, .61), (0, .53, .72),
         (0, .75, .82), (0, .78, .94)], (3, 4),
        [(.16, -.29, -.12), (.16, -.51, -.045), (.16, -.75, -.14), (.16, -.83, -.015)],
        [(.16, -.22, .26), (.16, -.51, .22), (.16, -.76, .29), (.16, -.83, .41)]),
    "argentinosaurus": Landmarks(
        [(0, -.38, -.95), (0, -.34, -.64), (0, -.30, -.33), (0, -.24, -.08),
         (0, -.22, .40), (0, -.03, .58), (0, .27, .67), (0, .57, .68),
         (0, .72, .79), (0, .75, .94)], (3, 4),
        [(.14, -.26, -.03), (.15, -.49, .07), (.15, -.73, -.035), (.15, -.83, .08)],
        [(.12, -.24, .36), (.12, -.52, .32), (.12, -.74, .39), (.12, -.83, .48)]),
    "brachiosaurus": Landmarks(
        [(0, -.58, -.92), (0, -.57, -.63), (0, -.53, -.30), (0, -.45, -.03),
         (0, -.26, .40), (0, .02, .59), (0, .31, .61), (0, .62, .55),
         (0, .84, .70), (0, .87, .89)], (3, 4),
        [(.13, -.47, -.045), (.13, -.67, .035), (.13, -.86, -.07), (.13, -.93, .055)],
        [(.15, -.28, .47), (.15, -.62, .39), (.15, -.86, .43), (.15, -.935, .53)]),
    "brontosaurus-dinosaur": Landmarks(
        [(0, -.59, -.95), (0, -.51, -.65), (0, -.35, -.35), (0, -.29, -.08),
         (0, -.24, .29), (0, .01, .53), (0, .29, .65), (0, .57, .68),
         (0, .75, .82), (0, .77, .94)], (3, 4),
        [(.15, -.30, -.11), (.16, -.55, -.025), (.16, -.75, -.12), (.16, -.84, .015)],
        [(.16, -.26, .30), (.16, -.54, .245), (.16, -.77, .29), (.16, -.84, .40)]),
    "camarasaurus": Landmarks(
        [(0, -.37, -.95), (0, -.33, -.65), (0, -.29, -.34), (0, -.25, -.07),
         (0, -.18, .38), (0, .09, .63), (0, .34, .66), (0, .56, .67),
         (0, .66, .77), (0, .66, .94)], (3, 4),
        [(.16, -.24, -.065), (.16, -.48, .015), (.16, -.70, -.075), (.16, -.785, .035)],
        [(.17, -.19, .42), (.17, -.46, .365), (.17, -.71, .415), (.17, -.785, .51)]),
    "diplodocus": Landmarks(
        [(.77, -.39, -.94), (.54, -.42, -.75), (.28, -.42, -.51), (.04, -.28, -.23),
         (-.07, -.18, .20), (-.20, -.03, .40), (-.38, .21, .55), (-.53, .49, .64),
         (-.68, .73, .80), (-.79, .78, .94)], (3, 4),
        [(.17, -.29, -.25), (.19, -.53, -.16), (.20, -.75, -.25), (.20, -.84, -.16)],
        [(.095, -.24, .22), (.13, -.53, .17), (.15, -.76, .26), (.15, -.84, .36)],
        ([(-.12, -.30, -.21), (-.13, -.55, -.12), (-.14, -.75, -.21), (-.14, -.84, -.12)],
         [(-.18, -.24, .17), (-.18, -.53, .12), (-.19, -.76, .17), (-.19, -.84, .28)])),
}

TAIL = ["tail_base", "tail_mid", "tail_tip"]
NECK = ["neck_base", "neck_lower", "neck_middle", "neck_upper", "head"]
LIMBS = ["hind_right", "fore_right", "hind_left", "fore_left"]
DURATION = 48
# Lateral-sequence walk with diagonal couplets. Lallensack & Falkingham (2022)
# reconstructed this pattern from three wide-gauge sauropod trackways.
# https://doi.org/10.1016/j.cub.2022.02.012
WALK_PHASE = {"hind_right": 0, "fore_right": .60, "hind_left": .50, "fore_left": .10}


def segments_for(model):
    spine = [blender_point(point) for point in model.spine]
    hip, shoulder = model.hips
    segments = {"trunk": (spine[hip], spine[shoulder], None)}
    for index, name in enumerate(TAIL):
        start = hip - index
        segments[name] = (spine[start], spine[start - 1], TAIL[index - 1] if index else "trunk")
    for index, name in enumerate(NECK):
        start = shoulder + index
        segments[name] = (spine[start], spine[start + 1], NECK[index - 1] if index else "trunk")

    opposite = model.opposite or tuple([(-x, y, z) for x, y, z in limb] for limb in (model.hind, model.fore))
    limbs = dict(zip(LIMBS, (model.hind, model.fore, *opposite)))
    for name, points in limbs.items():
        hip, knee, ankle, toe = map(blender_point, points)
        segments[name + "_upper"] = (hip, knee, "trunk")
        segments[name + "_lower"] = (knee, ankle, name + "_upper")
        segments[name + "_foot"] = (ankle, toe, name + "_lower")
    return segments, limbs


def animate(rig, limbs):
    rig.animation_data_create()
    for name in ("Idle", "Walk", "Browse"):
        action = bpy.data.actions.new(name)
        rig.animation_data.action = action
        for frame in range(DURATION + 1):
            progress = frame / DURATION
            cycle = math.tau * progress
            for index, bone in enumerate(TAIL):
                amplitude = .085 if name == "Walk" else .035
                pose_rotation(rig, bone, (0, 0, 1), amplitude * math.sin(cycle - index * .60), frame)
            for index, bone in enumerate(NECK):
                nod = .018 * math.sin(cycle - index * .37)
                if name == "Browse":
                    nod += (.10 if index < 4 else .20) * (1 - math.cos(cycle)) / 2
                pose_rotation(rig, bone, (1, 0, 0), nod, frame)
            for limb, points in limbs.items():
                travel = lift = 0
                if name == "Walk":
                    phase = (progress + WALK_PHASE[limb]) % 1
                    if phase < .65:
                        travel = .047 * (1 - 2 * phase / .65)
                    else:
                        swing = (phase - .65) / .35
                        travel = .047 * (2 * smooth(swing) - 1)
                        lift = .032 * math.sin(math.pi * swing) ** 2
                values = leg_rotation(points, travel, lift) if name == "Walk" else (0, 0, 0)
                for part, radians in zip(("upper", "lower", "foot"), values):
                    pose_rotation(rig, limb + "_" + part, (1, 0, 0), -radians, frame)
        rig.animation_data.action = None
        track = rig.animation_data.nla_tracks.new()
        track.name = name
        track.strips.new(name, 0, action)
        track.mute = True


def build(source, destination, model):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 24
    bpy.context.scene.frame_start = 0
    bpy.context.scene.frame_end = DURATION
    bpy.ops.import_scene.gltf(filepath=str(source))
    meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
    if len(meshes) != 1:
        raise ValueError(f"{source}: expected one source mesh")
    segments, limbs = segments_for(model)
    rig = build_rig(meshes[0], segments)
    animate(rig, limbs)
    # Muted tracks keep the rest mesh apparent while editing; unmute for export.
    for track in rig.animation_data.nla_tracks:
        track.mute = False
    bpy.ops.export_scene.gltf(filepath=str(destination), export_format="GLB",
                              export_animation_mode="NLA_TRACKS")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("inputs", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("slugs", nargs="*")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    args.output.mkdir(parents=True, exist_ok=True)
    for slug in args.slugs or MODELS:
        build(args.inputs / f"{slug}.glb", args.output / f"{slug}-atlas.glb", MODELS[slug])


if __name__ == "__main__":
    main()
