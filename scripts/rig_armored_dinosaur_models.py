"""Rig textured ceratopsians and armored quadrupeds in Blender 4.4+.

Run: blender -b --factory-startup --python scripts/rig_armored_dinosaur_models.py --
INPUT_DIR OUTPUT_DIR [SLUG ...]. Source files are original Mint GLBs named by source slug.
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
class Profile:
    # Tail tip, tail middle, rump, shoulder saddle, skull joint, beak.
    spine: list
    # (width, local center x, four up/forward pairs). Positive and negative
    # legs are offset about the measured center instead of the asset origin.
    fore: tuple
    hind: tuple
    # Frilled skulls are kept rigid ahead of a sloped plane through the neck.
    skull: tuple | None = None
    taper_tail: bool = False


MODELS = {
    "einiosaurus": Profile(
        [(0,-.11,-.95),(0,.06,-.74),(0,.0,-.595),(0,-.015,.12),(0,.055,.482),(0,-.068,.90)],
        (.271,0,[(-.125,.126),(-.384,.073),(-.643,.116),(-.679,.293)]),
        (.204,0,[(-.064,-.59),(-.438,-.626),(-.640,-.66),(-.679,-.464)]), (.43,.64)),
    "ankylosaurus": Profile(
        [(0,.11,-.95),(0,.02,-.68),(0,-.085,-.24),(0,-.06,.33),(0,-.06,.58),(0,-.086,.94)],
        (.22,0,[(-.10,.29),(-.28,.266),(-.49,.33),(-.54,.45)]),
        (.23,0,[(-.085,-.16),(-.26,-.11),(-.49,-.21),(-.54,-.105)])),
    "centrosaurus": Profile(
        [(-.60,-.27,-.96),(-.043,-.20,-.69),(.067,-.17,-.42),(.11,-.105,.22),(-.065,.10,.56),(-.53,-.045,.81)],
        (.22,.079,[(-.16,.27),(-.49,.205),(-.79,.255),(-.87,.47)]),
        (.20,.09,[(-.19,-.435),(-.53,-.36),(-.81,-.51),(-.87,-.31)]), (.54,.61)),
    "chasmosaurus": Profile(
        [(0,-.43,-.93),(0,-.37,-.69),(0,-.21,-.43),(0,-.13,.11),(0,.024,.50),(0,-.16,.91)],
        (.20,0,[(-.16,.11),(-.47,.06),(-.77,.105),(-.83,.29)]),
        (.21,0,[(-.13,-.46),(-.43,-.37),(-.77,-.51),(-.83,-.28)]), (.43,.58), True),
    "euoplocephalus": Profile(
        [(0,.125,-.93),(0,.026,-.67),(0,-.10,-.20),(0,-.08,.34),(0,-.074,.58),(0,-.11,.93)],
        (.23,0,[(-.14,.32),(-.34,.29),(-.535,.37),(-.59,.50)]),
        (.24,0,[(-.12,-.145),(-.31,-.09),(-.53,-.18),(-.59,-.015)])),
    "kentrosaurus-dinosaur": Profile(
        [(.38,.34,-.95),(.24,.13,-.67),(-.02,.03,-.16),(-.18,-.045,.31),(-.31,.055,.57),(-.49,.08,.89)],
        (.18,-.18,[(-.13,.30),(-.31,.29),(-.46,.37),(-.505,.54)]),
        (.20,-.004,[(-.066,-.09),(-.26,.005),(-.45,-.14),(-.505,.032)])),
    "kosmoceratops": Profile(
        [(0,-.33,-.94),(0,-.28,-.68),(0,-.19,-.51),(0,-.13,-.01),(0,.06,.45),(0,-.14,.82)],
        (.275,0,[(-.18,.01),(-.49,-.047),(-.78,-.012),(-.84,.20)]),
        (.25,0,[(-.19,-.47),(-.51,-.38),(-.78,-.615),(-.84,-.36)]), (.41,.68)),
    "nodosaurus": Profile(
        [(.86,.29,-.93),(.33,.14,-.65),(.095,-.074,-.20),(-.035,-.07,.32),(-.27,.02,.62),(-.62,.10,.93)],
        (.24,-.05,[(-.14,.31),(-.35,.29),(-.52,.32),(-.58,.53)]),
        (.27,.10,[(-.10,-.15),(-.29,-.065),(-.52,-.218),(-.58,-.02)])),
    "pachyrhinosaurus": Profile(
        [(0,-.16,-.93),(0,-.17,-.68),(0,-.09,-.38),(0,-.12,.12),(0,.068,.50),(0,-.12,.91)],
        (.23,0,[(-.14,.095),(-.35,.053),(-.63,.115),(-.685,.29)]),
        (.23,0,[(-.093,-.36),(-.285,-.28),(-.628,-.43),(-.685,-.25)]), (.51,.57), True),
    "pentaceratops": Profile(
        [(0,-.38,-.95),(0,-.33,-.69),(0,-.20,-.33),(0,-.15,.085),(0,.087,.49),(0,-.08,.92)],
        (.22,0,[(-.17,.11),(-.44,.08),(-.74,.14),(-.80,.28)]),
        (.225,0,[(-.23,-.29),(-.44,-.21),(-.74,-.38),(-.80,-.20)]), (.45,.67), True),
    "polacanthus": Profile(
        [(.55,.19,-.95),(.28,.045,-.66),(.10,-.105,-.17),(-.20,-.105,.28),(-.37,.08,.58),(-.62,.12,.93)],
        (.20,-.20,[(-.14,.32),(-.31,.285),(-.49,.34),(-.55,.52)]),
        (.23,.10,[(-.14,-.135),(-.35,-.055),(-.49,-.185),(-.55,-.03)])),
    "protoceratops-dinosaur": Profile(
        [(0,-.37,-.95),(0,-.34,-.67),(0,-.19,-.07),(0,-.15,.29),(0,.06,.55),(0,.072,.92)],
        (.18,0,[(-.174,.28),(-.43,.25),(-.67,.30),(-.72,.45)]),
        (.19,0,[(-.13,-.06),(-.41,.03),(-.67,-.11),(-.72,.03)]), (.59,.53)),
    "scelidosaurus": Profile(
        [(0,.025,-.95),(0,.006,-.68),(0,-.055,-.12),(0,-.035,.35),(0,.074,.64),(0,.081,.94)],
        (.17,0,[(-.059,.35),(-.195,.322),(-.296,.37),(-.34,.49)]),
        (.19,0,[(-.075,-.104),(-.192,-.017),(-.295,-.15),(-.34,.005)])),
    "stegosaurus": Profile(
        [(0,-.14,-.92),(0,-.18,-.66),(0,-.104,-.10),(0,-.093,.38),(0,.076,.73),(0,.10,.94)],
        (.19,0,[(-.10,.37),(-.31,.34),(-.55,.41),(-.60,.54)]),
        (.21,0,[(-.065,-.094),(-.30,-.02),(-.55,-.14),(-.60,.035)])),
    "styracosaurus": Profile(
        [(0,-.40,-.94),(0,-.34,-.65),(0,-.18,-.29),(0,-.14,.19),(0,.052,.58),(0,-.04,.93)],
        (.20,0,[(-.17,.17),(-.46,.13),(-.73,.20),(-.79,.36)]),
        (.22,0,[(-.15,-.32),(-.45,-.245),(-.73,-.37),(-.79,-.20)]), (.57,.45)),
    "torosaurus": Profile(
        [(0,-.44,-.95),(0,-.39,-.66),(0,-.27,-.21),(0,-.16,.21),(0,.04,.54),(0,-.10,.92)],
        (.215,0,[(-.17,.21),(-.47,.16),(-.74,.216),(-.79,.40)]),
        (.22,0,[(-.205,-.20),(-.47,-.113),(-.74,-.235),(-.79,-.06)]), (.47,.64)),
    "triceratops": Profile(
        [(0,-.36,-.94),(0,-.29,-.65),(0,-.17,-.44),(0,-.135,.16),(0,.10,.54),(0,-.059,.905)],
        (.225,0,[(-.17,.125),(-.39,.078),(-.645,.149),(-.70,.31)]),
        (.225,0,[(-.125,-.43),(-.37,-.35),(-.645,-.47),(-.70,-.32)]), (.51,.62)),
    "tuojiangosaurus": Profile(
        [(-.59,-.17,-.95),(-.39,-.15,-.67),(-.085,-.095,-.145),(.039,-.115,.34),(.27,.06,.61),(.54,.105,.94)],
        (.20,.055,[(-.165,.32),(-.43,.275),(-.615,.34),(-.675,.51)]),
        (.22,-.09,[(-.096,-.146),(-.38,-.08),(-.615,-.185),(-.675,-.038)])),
}

CLIPS = {"Idle": 64, "Walk": 50, "Browse": 70}
PHASE = {"hind_right": 0, "fore_right": .61, "hind_left": .50, "fore_left": .11}


def anatomy(profile):
    tip, tail, hip, chest, skull, beak = map(blender_point, profile.spine)
    tail_root = hip.lerp(tail, .35)
    neck = chest.lerp(skull, .46)
    segments = {
        "trunk": (hip, chest, None),
        "tail_base": (hip, tail_root, "trunk"),
        "tail_middle": (tail_root, tail, "tail_base"),
        "tail_tip": (tail, tip, "tail_middle"),
        "neck_base": (chest, neck, "trunk"),
        "neck_tip": (neck, skull, "neck_base"),
        "head": (skull, beak, "neck_tip"),
    }
    legs = {}
    for limb, (width, center, view) in (("fore",profile.fore),("hind",profile.hind)):
        for side, sign in (("right",1),("left",-1)):
            name = limb + "_" + side
            mark = [(center + width*sign,up,forward) for up,forward in view]
            legs[name] = mark
            root, knee, ankle, toe = map(blender_point,mark)
            segments[name+"_upper"] = (root,knee,"trunk")
            segments[name+"_lower"] = (knee,ankle,name+"_upper")
            segments[name+"_foot"] = (ankle,toe,name+"_lower")
    return segments, legs


def stride(phase):
    if phase < .66:
        return .043*(1-2*phase/.66), 0
    swing=(phase-.66)/.34
    return .043*(2*smooth(swing)-1), .039*math.sin(math.pi*swing)**2


def animate(rig, legs, profile):
    rig.animation_data_create()
    for name, duration in CLIPS.items():
        action = bpy.data.actions.new(name)
        rig.animation_data.action = action
        for frame in range(duration+1):
            progress = frame/duration
            cycle = math.tau*progress
            grazing = (1-math.cos(cycle))*.5 if name=="Browse" else 0
            for i,bone in enumerate(("neck_base","neck_tip","head")):
                nod = .017*math.sin(cycle-i*.38) + grazing*(.12 if profile.skull else .16)
                pose_rotation(rig,bone,(1,0,0),nod,frame)
            for i,bone in enumerate(("tail_base","tail_middle","tail_tip")):
                power = .075 if name=="Walk" else .038
                pose_rotation(rig,bone,(0,0,1),power*math.sin(cycle-i*.66),frame)
            for limb, points in legs.items():
                rotations=(0,0,0)
                if name=="Walk":
                    travel,lift=stride((progress+PHASE[limb])%1)
                    rotations=leg_rotation(points,travel,lift)
                for part,value in zip(("upper","lower","foot"),rotations):
                    pose_rotation(rig,limb+"_"+part,(1,0,0),-value,frame)
        rig.animation_data.action = None
        track=rig.animation_data.nla_tracks.new()
        track.name=name
        track.strips.new(name,0,action)
        track.mute=True
    for track in rig.animation_data.nla_tracks:
        track.mute=False


def build(source, destination, profile):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps=24
    bpy.context.scene.frame_start=0
    bpy.context.scene.frame_end=max(CLIPS.values())
    bpy.ops.import_scene.gltf(filepath=str(source))
    mesh,=[obj for obj in bpy.context.scene.objects if obj.type=="MESH"]
    if profile.taper_tail:
        # Correct a broad lateral flare at the tip of these three mesh
        # reconstructions, leaving the body and tail base unchanged.
        local=mesh.matrix_world.inverted()
        for vertex in mesh.data.vertices:
            point=mesh.matrix_world @ vertex.co
            fraction=max(0,min(1,(point.y-.72)/.23))
            point.x*=1-.84*smooth(fraction)
            vertex.co=local @ point
    segments,legs=anatomy(profile)
    def rigid_skull(point):
        forward,slope=profile.skull
        blend=max(0,min(1,(-point.y-forward + slope*max(0,point.z))/.09+.30))
        return "head",smooth(blend)
    rig=build_rig(mesh,segments,spread=.008,rigid_region=rigid_skull if profile.skull else None)
    animate(rig,legs,profile)
    bpy.ops.export_scene.gltf(filepath=str(destination),export_format="GLB",export_animation_mode="NLA_TRACKS")


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("inputs",type=Path)
    parser.add_argument("output",type=Path)
    parser.add_argument("slugs",nargs="*")
    args=parser.parse_args(sys.argv[sys.argv.index("--")+1:])
    args.output.mkdir(parents=True,exist_ok=True)
    for slug in args.slugs or MODELS:
        build(args.inputs/f"{slug}.glb",args.output/f"{slug}-atlas.glb",MODELS[slug])


if __name__=="__main__":
    main()
