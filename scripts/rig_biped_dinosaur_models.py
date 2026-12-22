"""Rig textured bipedal dinosaurs in Blender 4.4+.

Run blender -b --factory-startup --python scripts/rig_biped_dinosaur_models.py --
INPUT_DIR OUTPUT_DIR [SLUG ...]. Inputs are original Mint GLBs named by source slug.
Landmarks are measured from each asset in its glTF coordinates.
"""
import argparse
from dataclasses import dataclass
import math
from pathlib import Path
import sys

import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from rig_dinosaur_mesh import blender_point, build_rig, leg_rotation, pose_rotation, smooth


@dataclass
class Landmarks:
    # Side view pairs are up and forward. Legs and arms share a centerline on
    # either side of these nearly symmetric source meshes.
    spine: list[tuple[float, float]]
    leg_width: float
    leg: list[tuple[float, float]]
    arm_width: float
    arm: list[tuple[float, float]]
    crest: tuple[float, float] | None = None
    spine_center: tuple[float, ...] = (0,) * 8
    leg_center: float = 0
    arm_center: float = 0
    pedestal_top: float | None = None
    walk_frames: int = 40
    run_frames: int | None = None


MODELS = {
    "feathered-velociraptor": Landmarks(
        [(.143,-.94),(.18,-.644),(.166,-.34),(.112,.227),(.102,.421),
         (.187,.507),(.299,.603),(.294,.94)],
        .158,[(.083,.209),(-.095,.29),(-.244,.086),(-.456,.146),(-.478,.281)],
        .155,[(.039,.401),(-.159,.355),(-.269,.495)], walk_frames=34, run_frames=23),
    "nanotyrannus": Landmarks(
        [(-.032,-.95),(-.01,-.63),(.006,-.32),(.065,.011),(.141,.349),
         (.267,.415),(.451,.555),(.504,.94)],
        .195,[(.057,.006),(-.159,.146),(-.415,-.11),(-.669,-.023),(-.69,.21)],
        .142,[(.072,.352),(-.104,.388),(-.201,.474)], walk_frames=38),
    "camptosaurus": Landmarks(
        [(-.175,-.94),(-.153,-.63),(-.13,-.34),(-.067,-.035),(.042,.348),
         (.221,.52),(.53,.625),(.615,.93)],
        .213,[(-.081,-.03),(-.322,.048),(-.559,-.132),(-.80,-.070),(-.817,.136)],
        .165,[(.014,.327),(-.30,.348),(-.617,.493)], walk_frames=47),
    "olorotitan": Landmarks(
        [(-.378,-.95),(-.382,-.63),(-.37,-.33),(-.215,.255),(-.065,.57),
         (.157,.675),(.464,.639),(.519,.932)],
        .216,[(-.229,.253),(-.437,.345),(-.635,.239),(-.866,.304),(-.880,.504)],
        .169,[(-.073,.564),(-.218,.55),(-.304,.739)], crest=(.43,.37), walk_frames=47),
    "plateosaurus": Landmarks(
        [(-.83,-.94),(-.752,-.63),(-.667,-.33),(-.355,.336),(-.19,.571),
         (.237,.72),(.718,.699),(.818,.939)],
        .192,[(-.368,.35),(-.55,.454),(-.719,.333),(-.887,.382),(-.904,.51)],
        .161,[(-.178,.579),(-.342,.583),(-.523,.725)], walk_frames=51),
    "psittacosaurus": Landmarks(
        [(.078,-.94),(.055,-.63),(.094,-.33),(.164,.023),(.19,.382),
         (.319,.482),(.471,.628),(.472,.927)],
        .23,[(.116,.025),(-.235,.122),(-.484,-.092),(-.695,-.048),(-.72,.201)],
        .175,[(.11,.392),(-.235,.352),(-.396,.568)],
        spine_center=(-.81,-.47,-.22,.001,.223,.289,.435,.742),
        leg_center=.006,arm_center=.20,walk_frames=34),
    "albertosaurus": Landmarks(
        [(.02,-.95), (.025,-.64), (.025,-.35), (.035,.02), (.15,.37),
         (.245,.47), (.44,.59), (.50,.94)],
        .185, [(.045,.01), (-.15,.16), (-.45,-.08), (-.69,-.01), (-.72,.17)],
        .15, [(.15,.43), (-.08,.465), (-.13,.59)]),
    "baryonyx": Landmarks(
        [(.055,-.95), (.055,-.63), (.01,-.33), (.035,-.03), (.15,.33),
         (.24,.43), (.43,.53), (.46,.94)],
        .15, [(.05,-.025), (-.15,.095), (-.39,-.105), (-.59,-.065), (-.62,.13)],
        .14, [(.12,.34), (-.13,.33), (-.27,.49)]),
    "carcharodontosaurus": Landmarks(
        [(.06,-.95), (.065,-.63), (.06,-.32), (.075,.04), (.15,.32),
         (.235,.39), (.39,.54), (.40,.94)],
        .145, [(.09,.04), (-.16,.185), (-.38,-.02), (-.57,.02), (-.595,.21)],
        .12, [(.12,.33), (-.13,.37), (-.23,.415)]),
    "ceratosaurus-dinosaur": Landmarks(
        [(.00,-.95), (.025,-.63), (.045,-.33), (.08,.015), (.19,.32),
         (.29,.40), (.48,.55), (.49,.93)],
        .175, [(.06,.015), (-.16,.17), (-.455,-.055), (-.65,-.015), (-.675,.20)],
        .145, [(.13,.35), (-.115,.36), (-.235,.45)]),
    "coelophysis": Landmarks(
        [(-.17,-.95), (-.12,-.63), (-.13,-.33), (-.08,.15), (.10,.42),
         (.23,.53), (.61,.61), (.66,.94)],
        .14, [(-.045,.16), (-.255,.29), (-.545,.07), (-.785,.11), (-.815,.31)],
        .145, [(.05,.47), (-.13,.47), (-.23,.67)]),
    "dilophosaurus": Landmarks(
        [(-.18,-.95), (-.19,-.63), (-.19,-.32), (-.10,.055), (.11,.39),
         (.25,.48), (.49,.61), (.46,.94)],
        .185, [(-.09,.06), (-.32,.22), (-.59,.005), (-.82,.03), (-.85,.25)],
        .165, [(.07,.41), (-.21,.43), (-.31,.59)]),
    "giganotosaurus": Landmarks(
        [(.08,-.95), (.095,-.63), (.075,-.33), (.075,-.025), (.19,.31),
         (.265,.39), (.43,.53), (.43,.94)],
        .145, [(.06,-.025), (-.13,.115), (-.395,-.09), (-.615,-.035), (-.64,.145)],
        .135, [(.105,.33), (-.135,.315), (-.26,.435)]),
    "gorgosaurus": Landmarks(
        [(-.025,-.95), (-.00,-.63), (.005,-.33), (.04,.01), (.145,.36),
         (.23,.45), (.49,.59), (.50,.94)],
        .175, [(.055,.01), (-.15,.17), (-.445,-.065), (-.64,-.015), (-.665,.17)],
        .145, [(.13,.38), (-.13,.395), (-.18,.51)]),
    "guanlong": Landmarks(
        [(0,-.95), (.047,-.63), (.047,-.32), (.07,.085), (.115,.41),
         (.23,.48), (.35,.615), (.36,.94)],
        .165, [(.07,.085), (-.165,.21), (-.50,-.005), (-.72,.045), (-.755,.23)],
        .155, [(.10,.42), (-.18,.425), (-.39,.60)]),
    "herrerasaurus": Landmarks(
        [(.06,-.95), (.085,-.63), (.055,-.32), (.06,.085), (.16,.40),
         (.25,.51), (.42,.61), (.42,.94)],
        .155, [(.043,.075), (-.135,.22), (-.36,.005), (-.565,.048), (-.59,.25)],
        .135, [(.125,.41), (-.10,.42), (-.25,.58)]),
    "majungasaurus": Landmarks(
        [(-.22,-.95), (-.22,-.62), (-.21,-.34), (-.055,.142), (.12,.49),
         (.25,.59), (.51,.68), (.57,.94)],
        .225, [(-.09,.15), (-.34,.32), (-.605,.055), (-.83,.10), (-.86,.35)],
        .185, [(.08,.49), (-.095,.53), (-.105,.70)]),
    "yutyrannus": Landmarks(
        [(-.135,-.95), (-.10,-.64), (-.08,-.32), (.01,.065), (.16,.38),
         (.25,.47), (.47,.56), (.49,.94)],
        .18, [(.01,.055), (-.15,.20), (-.56,-.065), (-.77,-.005), (-.795,.23)],
        .155, [(.135,.37), (-.17,.385), (-.29,.515)]),
    "allosaurus": Landmarks(
        [(-.04,-.95),(-.01,-.63),(.0,-.34),(.05,.10),(.15,.46),(.36,.56),(.64,.68),(.63,.94)],
        .23,[(.05,.10),(-.22,.19),(-.51,-.005),(-.75,.128),(-.765,.32)],
        .20,[(.096,.45),(-.096,.47),(-.20,.55)],
        spine_center=(-.77,-.50,-.29,-.145,-.06,.14,.39,.68),leg_center=-.13,
        arm_center=-.061,pedestal_top=-.78),
    "carnotaurus": Landmarks(
        [(-.16,-.94),(-.15,-.63),(-.10,-.33),(.018,.032),(.14,.39),(.28,.48),(.54,.65),(.54,.93)],
        .22,[(.035,.028),(-.34,.13),(-.55,-.087),(-.80,.015),(-.82,.23)],
        .18,[(.11,.40),(-.215,.42),(-.31,.53)],
        crest=(.40,.58),spine_center=(0,0,0,0,.08,.17,.31,.46),arm_center=.12),
    "cryolophosaurus": Landmarks(
        [(-.13,-.95),(-.05,-.63),(-.07,-.33),(-.02,.103),(.065,.42),(.21,.55),(.43,.70),(.40,.94)],
        .22,[(-.04,.05),(-.29,.22),(-.57,-.08),(-.80,.024),(-.83,.31)],
        .23,[(.07,.45),(-.21,.45),(-.34,.64)],
        crest=(.36,.48),spine_center=(.80,.55,.28,-.04,-.19,-.31,-.48,-.72),arm_center=-.24),
    "daspletosaurus": Landmarks(
        [(-.14,-.95),(-.05,-.67),(-.01,-.34),(.07,.065),(.15,.39),(.27,.51),(.51,.685),(.49,.94)],
        .238,[(.04,.068),(-.22,.22),(-.47,-.034),(-.657,.056),(-.675,.31)],
        .17,[(.09,.40),(-.15,.405),(-.16,.48)],
        spine_center=(.54,.11,.08,.07,-.05,-.12,-.33,-.51),arm_center=-.05),
    "deinonychus": Landmarks(
        [(.28,-.95),(.295,-.65),(.235,-.32),(.21,.025),(.27,.36),(.30,.48),(.39,.61),(.25,.94)],
        .21,[(.16,-.02),(-.04,.14),(-.30,-.14),(-.59,-.052),(-.61,.27)],
        .22,[(.20,.36),(-.09,.49),(-.38,.56)],
        spine_center=(-.94,-.59,-.32,-.065,.13,.23,.46,.88),leg_center=-.08,arm_center=.16),
    "eoraptor": Landmarks(
        [(-.12,-.95),(-.045,-.63),(-.02,-.33),(.045,.07),(.14,.42),(.245,.54),(.55,.66),(.53,.94)],
        .19,[(.045,.07),(-.19,.22),(-.445,-.06),(-.72,.035),(-.75,.29)],
        .18,[(.10,.45),(-.14,.45),(-.29,.65)],
        spine_center=(.80,.56,.31,.055,-.11,-.19,-.41,-.72),arm_center=-.14),
    "mapusaurus": Landmarks(
        [(-.31,-.95),(-.25,-.63),(-.22,-.33),(-.105,.04),(.085,.38),(.26,.49),(.53,.66),(.55,.94)],
        .235,[(-.10,.045),(-.37,.25),(-.52,-.08),(-.77,.04),(-.80,.36)],
        .18,[(.02,.40),(-.14,.39),(-.23,.57)],
        spine_center=(-.81,-.51,-.30,-.04,.10,.19,.41,.62),arm_center=.12),
    "ornitholestes": Landmarks(
        [(.04,-.95),(.075,-.63),(.059,-.32),(.04,.047),(.10,.376),(.245,.48),(.465,.595),(.485,.94)],
        .18,[(.032,.05),(-.225,.12),(-.41,-.127),(-.61,-.027),(-.64,.162)],
        .16,[(.05,.36),(-.19,.36),(-.31,.588)]),
    "spinosaurus": Landmarks(
        [(-.37,-.94),(-.36,-.63),(-.355,-.33),(-.31,.05),(-.29,.34),(-.14,.45),(.125,.57),(.063,.94)],
        .138,[(-.29,.05),(-.49,.1),(-.59,-.065),(-.88,-.028),(-.90,.15)],
        .122,[(-.29,.34),(-.56,.23),(-.785,.33)],
        spine_center=(-.32,-.09,.023,.02,.04,.09,.21,.386),arm_center=.02),
    "suchomimus-dinosaur": Landmarks(
        [(.01,-.94),(.05,-.63),(.054,-.33),(.068,.10),(.107,.39),(.261,.465),(.491,.585),(.445,.935)],
        .16,[(.06,.096),(-.18,.16),(-.38,.015),(-.576,.08),(-.618,.255)],
        .152,[(.078,.385),(-.22,.352),(-.325,.50)]),
    "tarbosaurus": Landmarks(
        [(-.08,-.94),(.01,-.63),(.048,-.33),(.09,.02),(.16,.39),(.26,.50),(.50,.65),(.52,.94)],
        .20,[(.069,.025),(-.21,.13),(-.43,-.09),(-.658,0),(-.68,.181)],
        .151,[(.114,.39),(-.12,.394),(-.245,.48)],
        spine_center=(0,0,0,0,.014,.06,.18,.197)),
    "tyrannosaurus-rex": Landmarks(
        [(-.44,-.94),(-.30,-.63),(-.208,-.33),(-.12,.12),(.016,.395),(.24,.51),(.605,.65),(.52,.94)],
        .226,[(-.12,.13),(-.36,.25),(-.54,.047),(-.79,.108),(-.804,.355)],
        .20,[(.011,.396),(-.175,.428),(-.223,.53)],
        spine_center=(-.45,-.17,-.057,0,0,.006,.015,.004)),
    "utahraptor-dinosaur": Landmarks(
        [(-.21,-.94),(-.14,-.63),(-.072,-.32),(.015,.079),(.12,.369),(.16,.485),(.315,.604),(.24,.94)],
        .168,[(.0,.078),(-.185,.126),(-.292,-.035),(-.46,.027),(-.469,.17)],
        .14,[(.061,.357),(-.122,.375),(-.247,.54)]),
    "deinocheirus": Landmarks(
        [(-.13,-.94),(-.13,-.62),(-.12,-.32),(-.13,-.095),(-.04,.30),(.09,.43),(.245,.57),(.17,.93)],
        .233,[(-.13,-.10),(-.385,.00),(-.58,-.18),(-.785,-.112),(-.806,.131)],
        .41,[(-.075,.30),(-.335,.451),(-.63,.558)], walk_frames=52),
    "gigantoraptor": Landmarks(
        [(-.57,-.95),(-.43,-.64),(-.29,-.33),(-.117,.16),(.029,.49),(.22,.56),(.68,.585),(.735,.94)],
        .175,[(-.113,.165),(-.394,.233),(-.653,-.02),(-.925,.112),(-.946,.34)],
        .154,[(-.046,.45),(-.29,.429),(-.588,.479)], walk_frames=52),
    "heterodontosaurus": Landmarks(
        [(-.10,-.94),(-.11,-.63),(-.079,-.32),(.015,.092),(.086,.35),(.263,.453),(.425,.56),(.434,.93)],
        .18,[(.003,.103),(-.217,.163),(-.426,-.037),(-.632,.042),(-.651,.27)],
        .16,[(.08,.35),(-.151,.388),(-.272,.51)], walk_frames=34),
    "hypsilophodon": Landmarks(
        [(.058,-.94),(.048,-.63),(.064,-.33),(.14,.119),(.21,.466),(.344,.501),(.606,.63),(.705,.94)],
        .20,[(.105,.128),(-.164,.24),(-.51,-.01),(-.882,.106),(-.892,.31)],
        .171,[(.12,.415),(-.058,.43),(-.285,.57)], walk_frames=35),
    "ornithomimus": Landmarks(
        [(-.03,-.645),(-.002,-.48),(.012,-.29),(.027,.023),(.038,.323),(.30,.43),(.763,.309),(.795,.65)],
        .18,[(.017,.035),(-.26,.097),(-.501,-.117),(-.914,-.059),(-.946,.151)],
        .158,[(.015,.24),(-.224,.106),(-.354,.033)], walk_frames=33, run_frames=23),
    "oviraptor-dinosaur": Landmarks(
        [(.28,-.94),(.048,-.64),(-.012,-.33),(.063,.09),(.104,.45),(.295,.525),(.507,.645),(.474,.942)],
        .193,[(.043,.09),(-.223,.155),(-.51,-.057),(-.757,.002),(-.775,.192)],
        .194,[(.046,.426),(-.208,.387),(-.416,.415)], crest=(.44,.47)),
    "pachycephalosaurus": Landmarks(
        [(-.339,-.94),(-.326,-.63),(-.24,-.34),(-.06,.08),(.066,.405),(.261,.485),(.545,.592),(.445,.937)],
        .192,[(-.04,.076),(-.315,.17),(-.567,-.029),(-.814,.075),(-.837,.251)],
        .173,[(.065,.399),(-.186,.406),(-.354,.561)], crest=(.30,.36)),
    "sinosauropteryx": Landmarks(
        [(.331,-.95),(.188,-.64),(.14,-.33),(.13,.235),(.147,.456),(.27,.52),(.49,.606),(.464,.941)],
        .139,[(.119,.23),(-.073,.3),(-.263,.089),(-.47,.139),(-.481,.274)],
        .109,[(.128,.462),(-.077,.454),(-.247,.592)], walk_frames=32),
    "struthiomimus": Landmarks(
        [(0,-.89),(.083,-.63),(.10,-.34),(.07,.04),(.068,.383),(.216,.603),(.725,.507),(.79,.89)],
        .181,[(.07,.032),(-.21,.065),(-.481,-.105),(-.899,-.012),(-.927,.13)],
        .176,[(.02,.381),(-.16,.31),(-.343,.179)], walk_frames=33, run_frames=23),
    "therizinosaurus": Landmarks(
        [(-.327,-.944),(-.286,-.64),(-.23,-.34),(-.13,.202),(.1,.489),(.362,.626),(.671,.535),(.725,.94)],
        .246,[(-.138,.203),(-.41,.315),(-.686,.129),(-.906,.187),(-.928,.463)],
        .446,[(.075,.433),(-.314,.564),(-.775,.676)], walk_frames=56),
}
TAIL = ["tail_base", "tail_middle", "tail_tip"]
NECK = ["neck_base", "neck_upper", "head"]
SIDES = {"right": 1, "left": -1}
CLIP_FRAMES = {"Idle": 64, "Walk": 40, "Alert": 56}


def point(side, pair):
    return blender_point((side, *pair))


def segments_for(model):
    spine = [point(center, pair) for center, pair in zip(model.spine_center, model.spine, strict=True)]
    segments = {"trunk": (spine[3], spine[4], None)}
    parent = "trunk"
    for index, bone in enumerate(TAIL):
        segments[bone] = (spine[3-index], spine[2-index], parent)
        parent = bone
    parent = "trunk"
    for index, bone in enumerate(NECK):
        segments[bone] = (spine[4+index], spine[5+index], parent)
        parent = bone
    for side, sign in SIDES.items():
        hip, knee, hock, ball, toe = [point(model.leg_center + sign * model.leg_width, pair) for pair in model.leg]
        shoulder, elbow, hand = [point(model.arm_center + sign * model.arm_width, pair) for pair in model.arm]
        segments[side + "_thigh"] = (hip, knee, "trunk")
        segments[side + "_shin"] = (knee, hock, side + "_thigh")
        segments[side + "_foot"] = (hock, ball, side + "_shin")
        segments[side + "_toes"] = (ball, toe, side + "_foot")
        segments[side + "_arm"] = (shoulder, elbow, "trunk")
        segments[side + "_hand"] = (elbow, hand, side + "_arm")
    return segments


def stride_target(phase, running):
    stance, reach, lift, toe = (.42, .116, .107, .42) if running else (.64, .072, .052, .24)
    if phase < stance:
        return reach * (1 - 2 * phase / stance), 0, 0
    swing = (phase - stance) / (1 - stance)
    arch = math.sin(math.pi * swing)
    return reach * (2 * smooth(swing) - 1), lift * arch ** 2, toe * arch


def animate(rig, model):
    rig.animation_data_create()
    trunk = rig.pose.bones["trunk"]
    local_up = trunk.bone.matrix_local.to_3x3().inverted() @ Vector((0, 0, 1))
    leg = [(0, *pair) for pair in model.leg[:4]]
    clips = CLIP_FRAMES | {"Walk": model.walk_frames}
    if model.run_frames:
        clips["Run"] = model.run_frames
    for name, duration in clips.items():
        running = name == "Run"
        moving = name in {"Walk", "Run"}
        action = bpy.data.actions.new(name)
        rig.animation_data.action = action
        for frame in range(duration + 1):
            progress = frame / duration
            cycle = math.tau * progress
            bob = (.030 if running else .009) * (1 - math.cos(2 * cycle)) / 2 if moving else 0
            trunk.location = local_up * bob
            trunk.keyframe_insert(data_path="location", frame=frame, group="trunk")
            for index, bone in enumerate(TAIL):
                # Tail sway is illustrative, informed by simulated Coelophysis
                # locomotion (Bishop et al., doi:10.1126/sciadv.abi7348).
                amplitude = .073 if moving else .028
                pose_rotation(rig, bone, (0, 0, 1), amplitude * math.sin(cycle - index * .58), frame)
            for index, bone in enumerate(NECK):
                # Looking aside propagates down the neck before returning to rest.
                amplitude = .19 if name == "Alert" else .012
                pose_rotation(rig, bone, (0, 0, 1), amplitude * math.sin(cycle - index * .14), frame)
            for side, sign in SIDES.items():
                phase = (progress + (0 if sign == 1 else .5)) % 1
                travel, lift, toe = stride_target(phase, running) if moving else (0, 0, 0)
                rotations = leg_rotation(leg, travel, lift - bob) if moving else (0, 0, 0)
                for joint, value in zip(("thigh", "shin", "foot", "toes"), (*rotations, toe)):
                    pose_rotation(rig, side + "_" + joint, (1, 0, 0), -value, frame)
                arm_swing = (-.14 if running else -.075) * math.sin(math.tau * phase) if moving else .025 * math.sin(cycle)
                pose_rotation(rig, side + "_arm", (1, 0, 0), arm_swing, frame)
                pose_rotation(rig, side + "_hand", (1, 0, 0), -arm_swing * .45, frame)
        rig.animation_data.action = None
        track = rig.animation_data.nla_tracks.new()
        track.name = name
        track.strips.new(name, 0, action)
        track.mute = True
    for track in rig.animation_data.nla_tracks:
        track.mute = False


def build(source, destination, model):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 24
    scene.frame_start = 0
    scene.frame_end = max(CLIP_FRAMES.values())
    bpy.ops.import_scene.gltf(filepath=str(source))
    meshes = [obj for obj in scene.objects if obj.type == "MESH"]
    if len(meshes) != 1:
        raise ValueError(f"{source}: expected one source mesh")
    mesh = meshes[0]
    if model.pedestal_top is not None:
        # The Allosaurus source is a mounted figure. Trim just above its plinth.
        work = bmesh.new()
        work.from_mesh(mesh.data)
        for vertex in work.verts:
            vertex.co = mesh.matrix_world @ vertex.co
        cut = bmesh.ops.bisect_plane(
            work, geom=[*work.verts, *work.edges, *work.faces],
            plane_co=(0, 0, model.pedestal_top), plane_no=(0, 0, 1), clear_inner=True)
        border = [edge for edge in cut["geom_cut"] if isinstance(edge, bmesh.types.BMEdge)
                  and edge.is_valid and edge.is_boundary]
        bmesh.ops.holes_fill(work, edges=border)
        inverse = mesh.matrix_world.inverted()
        for vertex in work.verts:
            vertex.co = inverse @ vertex.co
        work.to_mesh(mesh.data)
        work.free()

    def rigid_crest(point):
        height, forward = model.crest
        fraction = min((point.z - height) / .10, (-point.y - forward) / .08)
        return "head", smooth(max(0, min(1, fraction)))

    rig = build_rig(mesh, segments_for(model), spread=.006,
                    rigid_region=rigid_crest if model.crest else None)
    animate(rig, model)
    bpy.ops.export_scene.gltf(filepath=str(destination), export_format="GLB", export_animation_mode="NLA_TRACKS")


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
