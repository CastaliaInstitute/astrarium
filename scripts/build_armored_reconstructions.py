"""Build original animated thyreophoran reconstructions with Blender 4.4+.

Pass optional genus slugs after -- to rebuild selected atlas GLBs.
Coordinates are (right, up, forward).
"""

import argparse
from dataclasses import dataclass, replace
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector, noise

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_ceratopsian_reconstructions import OUTPUT, ellipsoid, joined, make_mesh, mineral_color, tint, tube
from build_sauropod_reconstructions import material_for_model, tapered_sweep
from rig_armored_dinosaur_models import CLIPS, Profile, anatomy, animate
from rig_dinosaur_mesh import blender_point, build_rig, pose_rotation, smooth


@dataclass(frozen=True)
class Design:
    base: tuple
    shield: tuple
    radius: tuple
    face: tuple
    shoulder: float
    hip: float
    armory: str
    flank: float
    tail: tuple
    plates: tuple = ()
    horns: float = 0


# radius = width, torso depth. face = snout width, face height, snout reach.
# tail = length, carriage, club width; zero club width means a tapered tail.
DESIGNS = {
    "borealopelta": Design((.22,.111,.062),(.30,.145,.072),(.324,.270),(.141,-.24,.86),-.16,-.14,"nodosaur",.266,(1.01,-.11,0),horns=.04),
    "edmontonia": Design((.22,.16,.077),(.34,.237,.109),(.344,.272),(.164,-.22,.82),-.15,-.13,"nodosaur",.31,(1.01,-.08,0),horns=.032),
    "gastonia": Design((.18,.188,.147),(.25,.278,.194),(.371,.253),(.173,-.245,.784),-.17,-.138,"shield",.205,(1.12,-.06,0),horns=.040),
    "gargoyleosaurus": Design((.161,.143,.211),(.242,.201,.319),(.315,.234),(.164,-.224,.822),-.17,-.114,"shield",.144,(1.04,-.03,0),horns=.077),
    "hungarosaurus": Design((.173,.244,.189),(.243,.304,.214),(.28,.246),(.128,-.183,.813),-.075,-.045,"nodosaur",.102,(1.02,-.03,0),horns=.025),
    "kunbarrasaurus": Design((.245,.174,.079),(.357,.247,.152),(.29,.223),(.146,-.221,.765),-.15,-.13,"scutes",.058,(.93,-.085,0),horns=.029),
    "minmi": Design((.174,.222,.101),(.304,.324,.164),(.268,.214),(.122,-.22,.756),-.161,-.129,"scutes",.03,(.94,-.123,0)),
    "sauropelta": Design((.228,.181,.135),(.36,.293,.201),(.334,.282),(.14,-.24,.864),-.185,-.123,"nodosaur",.233,(1.24,-.06,0),horns=.039),
    "saichania": Design((.24,.157,.075),(.351,.257,.136),(.374,.254),(.205,-.237,.792),-.182,-.16,"club",.156,(1.075,-.10,.156),horns=.10),
    "pinacosaurus": Design((.217,.188,.126),(.329,.293,.173),(.31,.237),(.174,-.22,.811),-.156,-.124,"club",.078,(.987,-.093,.115),horns=.075),
    "scolosaurus": Design((.168,.224,.153),(.294,.345,.191),(.36,.265),(.196,-.259,.808),-.190,-.139,"club",.138,(1.09,-.12,.174),horns=.113),
    "tarchia": Design((.267,.178,.109),(.362,.241,.119),(.35,.260),(.214,-.239,.837),-.179,-.133,"club",.10,(1.10,-.12,.151),horns=.090),
    "zuul": Design((.174,.157,.124),(.268,.229,.169),(.361,.253),(.181,-.228,.815),-.182,-.133,"club",.186,(1.24,-.09,.165),horns=.115),
    "dacentrurus": Design((.212,.185,.109),(.357,.276,.122),(.28,.283),(.108,-.204,.893),-.159,.037,"plates",.035,(1.20,-.01,0),
        plates=(.054,.082,.132,.175,.176,.151,.105,.078)),
    "gigantspinosaurus": Design((.162,.195,.136),(.311,.272,.115),(.253,.251),(.117,-.204,.842),-.134,.040,"plates",.36,(1.04,.02,0),
        plates=(.051,.071,.108,.124,.143,.134,.094,.058)),
    "hesperosaurus": Design((.238,.171,.116),(.419,.228,.129),(.268,.267),(.103,-.222,.856),-.162,.038,"plates",.012,(1.13,-.036,0),
        plates=(.046,.088,.158,.213,.245,.213,.164,.115)),
    "huayangosaurus": Design((.156,.214,.195),(.263,.345,.221),(.257,.237),(.139,-.19,.821),-.157,.005,"plates",.19,(1.08,-.032,0),
        plates=(.061,.094,.131,.156,.172,.141,.107,.082)),
    "wuerhosaurus": Design((.218,.197,.104),(.363,.267,.092),(.288,.242),(.112,-.256,.870),-.195,-.04,"plates",.034,(1.05,-.031,0),
        plates=(.04,.053,.084,.13,.15,.142,.101,.086)),
}


def profile(design):
    width, _ = design.radius
    _, skull_y, nose = design.face
    length, tail_y, _ = design.tail
    return Profile(
        [(0,tail_y,-length),(0,tail_y-.015,-length*.65),(0,design.hip,-.24),
         (0,design.shoulder,.273),(0,skull_y+.039,nose-.264),(0,skull_y-.007,nose)],
        (width*.61,0,[(design.shoulder-.098,.277),(-.474,.224),(-.733,.285),(-.802,.398)]),
        (width*.65,0,[(design.hip-.112,-.243),(-.462,-.202),(-.728,-.266),(-.802,-.14)]),
        (.59,.40),
    )


def plate(label, x, y, z, height, breadth, tilt):
    # Sculpt a broad root and a tip-offset crown, with an asymmetric keel.
    outline = [(-.58,0),(.62,.02),(.57,.36),(.3,.68),(-.07+tilt,1),
               (-.35+tilt*.55,.83),(-.61,.47)]
    vertices = []
    for side in (-1,1):
        for forward, up in outline:
            vertices.append(blender_point((x+side*(.016+.026*(1-up)),y+up*height,z+forward*breadth)))
    size = len(outline)
    faces = [tuple(range(size)),tuple(range(size,2*size))]
    faces.extend((i,(i+1)%size,(i+1)%size+size,i+size) for i in range(size))
    return make_mesh(label,vertices,faces)


def osteoderms(slug, design, skin):
    width, depth = design.radius
    top = (design.hip+design.shoulder)/2+depth
    plates = []
    def surface_height(x, z, fallback):
        found, point, _, _ = skin.ray_cast(blender_point((x,1.5,z)),Vector((0,0,-1)))
        return point.z if found else fallback

    for sign in (-1,1):
        if design.plates:
            for i,height in enumerate(design.plates):
                z = .39 - i*.133 + sign*.024
                x = sign*(.054+.028*math.sin(i*.56))
                y = surface_height(x,z,top-.067)
                breadth = height*(1.19 if slug in ("hesperosaurus","wuerhosaurus") else .82)+.04
                plates.append(plate("dorsal plate",x,y-.031,z,height,breadth,-.25 if i>4 else .06))
            for station in (.74,.90):
                z=-design.tail[0]*station
                y=design.tail[1]
                root=(sign*.043,y+.01,z)
                plates.append(tube("tail spike",root,(sign*.14,y+.124,z-.06),
                                   (sign*.285,y+.148,z-.113),.064))
            if slug=="huayangosaurus":
                for z in (-.35,-.219,-.089,.041,.17):
                    plates.append(ellipsoid("flank osteoderm",(sign*width*.94,top-.184,z),(.024,.047,.053)))
        else:
            for row, x in enumerate((width*.225,width*.552,width*.81)):
                for i in range(8):
                    z=(.369-i*.102)+sign*.012
                    estimate=top-depth*(1-math.sqrt(1-(x/width)**2))-.073*abs(z+.04)
                    y=surface_height(sign*x,z,estimate)-.013
                    size=(.042 if design.armory=="scutes" else .060)*(1-.10*row)
                    plates.append(ellipsoid("keeled osteoderm",(sign*x,y,z),(size,.022+size*.34,size*1.22)))
            if design.armory=="shield":
                for i in range(4):
                    z = -.48+i*.091
                    y = surface_height(sign*.168,z,top-.032)
                    plates.append(ellipsoid("pelvic shield",(sign*.168,y-.015,z),(.092,.028,.087)))
            for i in range(5):
                z=.31-i*.164
                reach=design.flank*(1-.145*i)
                if reach<.022:
                    continue
                x=sign*width*.873
                shoulder=z>.15
                bend=(.15 if design.armory=="nodosaur" and shoulder else -.26)*reach
                y=top-.108
                plates.append(tube("flank spine",(x,y,z), (x+sign*reach*.59,y+.036,z+bend*.62),
                                   (x+sign*reach,y+.07,z+bend),.061-.005*i))
            if design.armory in ("shield","club"):
                for station in (.51,.63,.745):
                    reach=(.146 if slug=="zuul" else .073)*(1-(station-.51)*1.2)
                    z=-station*design.tail[0]
                    y=design.tail[1]-.021
                    plates.append(tube("tail keel",(sign*.055,y,z),(sign*reach*.73,y+.035,z-.035),
                                       (sign*reach,y+.04,z-.093),.047))
        if design.plates and design.flank>.1:
            x=sign*width*.81
            y=design.shoulder+.148
            r=design.flank
            plates.append(tube("shoulder spine",(x,y,.29),(x+sign*r*.65,y+.10,.215),
                               (x+sign*r,y+.157,.20-r*.55),.068))
    length, y, club = design.tail
    if club:
        for sign in (-1,1):
            plates.append(ellipsoid("terminal osteoderm",(sign*club*.39,y,-length+.045),
                                    (club*.73,club*.40,club*.88)))
    return plates


def tail_clip(rig, club):
    # A stiff ankylosaurid handle turns from the base. A plated stegosaur's
    # flexible tail carries the turn successively toward its tip.
    name, frames = "Tail swing", 64
    action = bpy.data.actions.new(name)
    rig.animation_data.action = action
    for frame in range(frames+1):
        turn = math.tau*frame/frames
        for index,bone in enumerate(("tail_base","tail_middle","tail_tip")):
            amplitude = ((.43,.105,.028) if club else (.31,.21,.13))[index]
            roll = amplitude*math.sin(turn)*math.sin(turn*.5)**2
            pose_rotation(rig,bone,(0,0,1),roll,frame)
    rig.animation_data.action = None
    track = rig.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name,0,action)


def build(slug, design):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 24
    bpy.context.scene.frame_end = max(CLIPS.values())
    material = material_for_model()
    marks = profile(design)
    width, depth = design.radius
    jaw_width, jaw_y, nose = design.face
    tip,tail,hips,chest,head,_ = marks.spine
    top = (design.hip+design.shoulder)/2
    body = [
        ellipsoid("ribcage",(0,top,-.03),(width,depth,.415)),
        ellipsoid("pelvis",hips,(width*.89,depth*.94,.298)),
        ellipsoid("shoulder",chest,(width*.807,depth*.87,.245)),
        tapered_sweep("tail",[hips,(0,top-.028,-.455),tail,tip],
                       [width*.55,width*.39,width*.25,.034 if design.tail[2] else .016],.80),
        tapered_sweep("neck",[chest,(0,(chest[1]+head[1])/2,.425),head],
                       [width*.74,width*.578,jaw_width*.79],1.02),
        ellipsoid("skull",(0,jaw_y+.012,nose-.164),(jaw_width,.115,.189)),
        ellipsoid("jaw",(0,jaw_y-.064,nose-.097),(jaw_width*.82,.063,.133)),
    ]
    detail = []
    for span,_,marks_yz in (marks.fore,marks.hind):
        for sign in (-1,1):
            root,knee,ankle,toe = [(sign*span,y,z) for y,z in marks_yz]
            thick = width*.37
            body.extend([
                ellipsoid("upper leg",root,(thick,.174,thick*.93)),
                tapered_sweep("limb",[root,knee,ankle],[thick*.91,thick*.77,thick*.52],1.06),
                ellipsoid("foot",(ankle[0],-.77,(ankle[2]+toe[2])/2),(thick*.64,.056,thick*.82)),
            ])
            for i in (-1,0,1):
                detail.append((ellipsoid("toe",(ankle[0]+i*thick*.346,-.8,toe[2]-.018-abs(i)*.018),
                                         (thick*.17,.021,.035)),(.128,.101,.071)))
    detail.append((ellipsoid("beak",(0,jaw_y-.024,nose+.004),(jaw_width*.66,.063,.047)),(.141,.111,.080)))
    for sign in (-1,1):
        detail.extend([
            (ellipsoid("iris",(sign*jaw_width*.93,jaw_y+.054,nose-.178),(.015,.019,.024)),(.407,.251,.099)),
            (ellipsoid("pupil",(sign*jaw_width*1.01,jaw_y+.054,nose-.172),(.006,.012,.01)),(.012,.009,.006)),
        ])
        if design.horns:
            r = design.horns
            root=(sign*jaw_width*.82,jaw_y+.065,nose-.243)
            detail.append((tube("cheek horn",root,(root[0]+sign*r*.64,root[1]+.032,root[2]-.049),
                                (root[0]+sign*r,root[1]+.029,root[2]-r*.81),.023+r*.19),design.shield))
    skin = joined(body)
    skin.data.remesh_voxel_size = .012
    bpy.ops.object.voxel_remesh()
    soften=skin.modifiers.new("Surface relaxation","SMOOTH")
    soften.factor=.8
    soften.iterations=7
    bpy.ops.object.modifier_apply(modifier=soften.name)

    def coat(p):
        belly = 1-smooth(max(0,min(1,(p.z+.49)/.33)))
        amplitude = 1 + .18*noise.noise(p*17) + .103*math.sin(-p.y*37+p.x*10)
        return mineral_color(tuple(v*amplitude+belly*d for v,d in zip(design.base,(.078,.06,.04))),p)

    tint(skin,material,coat)
    for obj in osteoderms(slug,design,skin):
        detail.append((obj,design.shield))
    for obj,color in detail:
        tint(obj,material,lambda p,color=color: mineral_color(color,p))
    mesh = joined([skin,*[obj for obj,_ in detail]])
    mesh.name = slug
    # Ankylosaurs carry a lower, broader silhouette than the plated stegosaurs.
    # Keep the limb landmarks in the same coordinates as the compressed mesh.
    height_scale = .86 if slug in ("hungarosaurus","minmi") else .73
    if not design.plates:
        for vertex in mesh.data.vertices:
            vertex.co.z *= height_scale
        def lower_leg(limb):
            span, center, points = limb
            return span, center, [(y*height_scale,z) for y,z in points]
        marks = replace(marks, spine=[(x,y*height_scale,z) for x,y,z in marks.spine],
                        fore=lower_leg(marks.fore), hind=lower_leg(marks.hind))
    segments,legs = anatomy(marks)
    rig=build_rig(mesh,segments,spread=.006)
    animate(rig,legs,marks)
    if design.plates or design.tail[2]:
        tail_clip(rig,bool(design.tail[2]))
    bpy.ops.export_scene.gltf(filepath=str(OUTPUT/f"{slug}-atlas.glb"),export_format="GLB",
                              export_animation_mode="NLA_TRACKS")


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("genera",nargs="*")
    for slug in parser.parse_args(args).genera or DESIGNS:
        if slug not in DESIGNS:
            parser.error(f"unknown thyreophoran {slug!r}")
        build(slug,DESIGNS[slug])
