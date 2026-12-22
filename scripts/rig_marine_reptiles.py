"""Rig the atlas's textured marine reptile GLBs in Blender.

For new species, pass INPUT_DIR OUTPUT_DIR and optional source slugs after --.
Without arguments, regenerate the original two atlas rigs from the base meshes.
"""

import argparse
import math
from pathlib import Path
import sys

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from rig_dinosaur_mesh import blender_point, build_rig, pose_rotation

MODELS = Path(__file__).resolve().parents[1] / "parent-pwa" / "dinosaurs"
FRAMES = 48

def mirrored_fins(fore, hind):
    return {f"{pair}_{side}": [((sign * x), y, z) for x, y, z in points]
            for pair, points in (("fore", fore), ("hind", hind))
            for side, sign in (("left", -1), ("right", 1))}


# Measured landmarks in each source mesh's glTF coordinates.
PROFILES = {
    "ichthyosaurus": {
        "spine": [(0,-.16,.22),(0,-.18,-.21),(0,-.185,-.43),
                  (0,-.14,-.63),(0,-.02,-.84),(0,.14,-.96)],
        "head": (0,-.09,.94),
        "tail_power": .165,
        "fins": {
            "fore_left": ((-.14,-.20,.20),(-.51,-.39,.04)),
            "fore_right": ((.14,-.20,.20),(.51,-.39,.04)),
            "hind_left": ((-.09,-.22,-.39),(-.18,-.30,-.55)),
            "hind_right": ((.09,-.22,-.39),(.18,-.30,-.55)),
        },
    },
    "mosasaurus": {
        "spine": [(-.23,.015,.29),(.03,-.04,-.08),(.21,-.04,-.37),
                  (.34,.04,-.58),(.54,.11,-.78),(.75,.15,-.95)],
        "head": (-.73,.08,.94),
        "tail_power": .23,
        "fins": {
            "fore_left": ((-.35,-.13,.10),(-.80,-.27,-.27)),
            "fore_right": ((-.02,-.075,.33),(.64,-.18,.46)),
            "hind_left": ((.11,-.13,-.32),(-.40,-.18,-.58)),
            "hind_right": ((.39,-.075,-.23),(.53,-.13,-.40)),
        },
    },
    "elasmosaurus": {
        "spine": [(0,-.39,.43),(0,-.46,-.16),(0,-.415,-.36),(0,-.40,-.57),
                  (0,-.29,-.8),(0,-.20,-.96)],
        "neck": [(0,-.27,.56),(0,-.075,.626),(0,.23,.626),(0,.62,.679)],
        "head": (0,.695,.93),
        "fins": mirrored_fins(
            ((.19,-.56,.38),(.45,-.694,.385),(.745,-.79,.35)),
            ((.136,-.53,-.045),(.31,-.602,-.096),(.525,-.675,-.16))),
        "paddle": True,
    },
    "kronosaurus": {
        "spine": [(-.16,.048,.235),(.108,.02,-.33),(.22,-.013,-.5),
                  (.32,.014,-.67),(.44,.061,-.83),(.64,.072,-.96)],
        "head": (-.49,.164,.935),
        "fins": {
            "fore_left": ((-.22,-.14,.04),(-.49,-.33,-.067),(-.71,-.46,-.43)),
            "fore_right": ((.14,-.09,.12),(.34,-.28,.14),(.681,-.427,.096)),
            "hind_left": ((-.099,-.13,-.35),(-.30,-.28,-.455),(-.494,-.38,-.66)),
            "hind_right": ((.30,-.12,-.34),(.406,-.223,-.392),(.556,-.29,-.491)),
        },
        "paddle": True,
    },
    "liopleurodon-marine-reptile": {
        "spine": [(-.13,.103,.23),(.031,.033,-.39),(.065,.025,-.55),
                  (.006,.02,-.68),(0,.055,-.83),(0,.115,-.95)],
        "head": (-.22,.14,.935),
        "fins": {
            "fore_left": ((-.255,-.09,-.013),(-.56,-.27,-.14),(-.84,-.387,-.45)),
            "fore_right": ((.22,-.068,-.028),(.50,-.18,-.17),(.84,-.30,-.45)),
            "hind_left": ((-.16,-.065,-.49),(-.31,-.18,-.62),(-.545,-.262,-.823)),
            "hind_right": ((.25,-.048,-.46),(.39,-.169,-.582),(.549,-.24,-.823)),
        },
        "paddle": True,
    },
    "pliosaurus": {
        "spine": [(0,.06,.24),(0,.06,-.35),(0,.029,-.52),(0,-.03,-.67),
                  (0,-.075,-.815),(0,-.144,-.95)],
        "head": (0,.185,.935),
        "fins": mirrored_fins(
            ((.22,-.155,.095),(.44,-.288,.066),(.652,-.412,-.054)),
            ((.17,-.129,-.353),(.38,-.196,-.446),(.595,-.296,-.576))),
        "paddle": True,
    },
    "shonisaurus": {
        "spine": [(0,-.114,.21),(0,-.09,-.47),(0,-.104,-.64),(0,-.071,-.81),
                  (0,.065,-.926),(-.25,.32,-.895)],
        "head": (0,-.227,.934),
        "fins": mirrored_fins(
            ((.185,-.205,-.045),(.54,-.315,-.12),(.935,-.335,-.175)),
            ((.11,-.247,-.55),(.28,-.325,-.668),(.449,-.377,-.83))),
        "tail_power": .116,
    },
    "tylosaurus": {
        "spine": [(0,-.041,.186),(0,-.043,-.40),(0,-.035,-.565),(0,.016,-.725),
                  (-.09,.199,-.874),(-.55,.513,-.87)],
        "head": (0,.013,.931),
        "fins": mirrored_fins(
            ((.20,-.19,.134),(.54,-.355,.086),(.886,-.53,-.15)),
            ((.115,-.184,-.42),(.32,-.236,-.54),(.575,-.308,-.752))),
        "tail_power": .22,
    },
}


def anatomy(profile):
    chest, hips, *tail = profile["spine"]
    segments = {"trunk": (hips, chest, None)}
    neck = profile.get("neck", [])
    parent = "trunk"
    for index, (root, end) in enumerate(zip([chest, *neck], neck)):
        name = f"neck_{index}"
        segments[name] = (root, end, parent)
        parent = name
    segments["head"] = (neck[-1] if neck else chest, profile["head"], parent)
    for index, (head, tip) in enumerate(zip([hips, *tail], tail)):
        parent = f"tail_{index - 1}" if index else "trunk"
        segments[f"tail_{index}"] = (head, tip, parent)
    for name, (root, joint, *tip) in profile["fins"].items():
        tail_driven = not profile.get("paddle") and name.startswith("hind")
        segments[name] = (root, joint, "tail_0" if tail_driven else "trunk")
        if tip:
            segments[name + "_tip"] = (joint, tip[0], name)
    return {name: (blender_point(head), blender_point(tip), parent)
            for name, (head, tip, parent) in segments.items()}


def animate(rig, profile):
    paddle = profile.get("paddle", False)
    tail_power = profile.get("tail_power", .059)
    rig.animation_data_create()
    for clip, power in (("Swim", tail_power), ("Glide", tail_power * .22)):
        action = bpy.data.actions.new(clip)
        rig.animation_data.action = action
        for frame in range(FRAMES + 1):
            phase = math.tau * frame / FRAMES
            pose_rotation(rig, "head", (0, 0, 1), -.24 * power * math.sin(phase), frame)
            for index, gain in enumerate((.45, .78, 1, 1.12)):
                yaw = gain * power * math.sin(phase - .70 * index)
                pose_rotation(rig, f"tail_{index}", (0, 0, 1), yaw, frame)
            for index in range(len(profile.get("neck", []))):
                motion = .031 * math.sin(phase - index * .38)
                pose_rotation(rig, f"neck_{index}", (0, 0, 1), motion, frame)
            stroke = (.43 if clip == "Swim" else .065) if paddle else power * .36
            for name, landmarks in profile["fins"].items():
                side = -1 if name.endswith("left") else 1
                delay = 1.3 if name.startswith("hind") else .3
                position = phase - delay
                pose_rotation(rig, name, (0, 1, 0), side * stroke * math.sin(position), frame)
                if len(landmarks) == 3:
                    lag = side * .34 * stroke * math.sin(position - .75)
                    pose_rotation(rig, name + "_tip", (0, 1, .27), lag, frame)
        rig.animation_data.action = None
        track = rig.animation_data.nla_tracks.new()
        track.name = clip
        track.strips.new(clip, 0, action)
        track.mute = True
    for track in rig.animation_data.nla_tracks:
        track.mute = False


def build(source, destination, profile):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 24
    scene.frame_start = 0
    scene.frame_end = FRAMES
    bpy.ops.import_scene.gltf(filepath=str(source))
    mesh, = [obj for obj in scene.objects if obj.type == "MESH"]
    rig = build_rig(mesh, anatomy(profile), spread=.0045)
    animate(rig, profile)
    bpy.ops.export_scene.gltf(filepath=str(destination), export_format="GLB",
                              export_animation_mode="NLA_TRACKS")


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if args:
        parser = argparse.ArgumentParser(description=__doc__)
        parser.add_argument("inputs", type=Path)
        parser.add_argument("output", type=Path)
        parser.add_argument("slugs", nargs="*")
        options = parser.parse_args(args)
        options.output.mkdir(parents=True, exist_ok=True)
        for slug in options.slugs or PROFILES:
            if slug not in PROFILES:
                parser.error(f"unknown marine reptile {slug!r}")
            build(options.inputs / f"{slug}.glb", options.output / f"{slug}-atlas.glb", PROFILES[slug])
    else:
        for slug in ("ichthyosaurus", "mosasaurus"):
            build(MODELS / f"{slug}-reconstruction.glb",
                  MODELS / "animated" / f"{slug}-atlas.glb", PROFILES[slug])
