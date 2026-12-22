"""Build original sauropod GLBs with Idle, Walk, and Browse movement.

Run in Blender 4.4+ with --python; optionally pass model slugs after --.
The proportions are illustrative and normalized for the atlas viewer.
"""

import argparse
from dataclasses import dataclass
import math
import sys

import bpy
from mathutils import Vector, noise

from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_ceratopsian_reconstructions import (
    OUTPUT, ellipsoid, joined, make_mesh, mineral_color, tint, tube,
)
from rig_dinosaur_mesh import blender_point, build_rig, smooth
from rig_sauropod_models import DURATION, Landmarks, animate, segments_for


@dataclass(frozen=True)
class Design:
    color: tuple
    chest: float
    hips: float
    girth: float
    limb: float
    tail: float
    neck: tuple
    muzzle: tuple
    neck_bulk: float = 1
    ornament: str = ""


# Neck control points are up and forward from the torso. The last point is
# the head joint. Body dimensions and coloration are artistic interpretations.
DESIGNS = {
    "ampelosaurus": Design((.223,.15,.068),-.26,-.23,.25,.089,.91,
        ((-.14,.37),(.01,.48),(.252,.55),(.389,.63)),(.15,.085),1.10,"osteoderms"),
    "bajadasaurus": Design((.202,.225,.114),-.23,-.143,.227,.078,.955,
        ((-.119,.36),(-.046,.498),(.033,.66),(.096,.789)),(.105,.069),.94,"tall neck spines"),
    "cetiosaurus": Design((.174,.227,.17),-.284,-.242,.248,.086,1.01,
        ((-.177,.381),(-.061,.494),(.083,.619),(.256,.694)),(.132,.083),1.12),
    "diamantinasaurus": Design((.21,.16,.087),-.251,-.209,.292,.109,1.04,
        ((-.113,.362),(.051,.448),(.205,.51),(.297,.638)),(.15,.096),1.28),
    "dicraeosaurus": Design((.185,.181,.238),-.272,-.181,.207,.078,1.06,
        ((-.151,.355),(.018,.467),(.124,.553),(.211,.648)),(.106,.078),.82,"short neck spines"),
    "europasaurus": Design((.244,.204,.124),-.221,-.242,.202,.065,.77,
        ((-.047,.326),(.156,.372),(.355,.397),(.428,.504)),(.123,.087),.76),
    "giraffatitan": Design((.273,.172,.088),-.061,-.26,.234,.094,.765,
        ((.136,.324),(.368,.373),(.622,.421),(.815,.486)),(.136,.108),.82,"nasal arch"),
    "isisaurus": Design((.152,.203,.211),-.096,-.238,.219,.077,.915,
        ((.095,.304),(.327,.344),(.478,.435),(.559,.521)),(.125,.078),1.09),
    "jobaria": Design((.241,.184,.113),-.218,-.243,.268,.105,.89,
        ((-.077,.341),(.109,.432),(.291,.481),(.408,.599)),(.163,.104),1.12),
    "malawisaurus": Design((.217,.153,.126),-.218,-.194,.247,.085,.94,
        ((-.059,.373),(.108,.491),(.204,.615),(.262,.736)),(.144,.081),.96,"low osteoderms"),
    "omeisaurus": Design((.161,.213,.116),-.268,-.215,.235,.085,.93,
        ((-.183,.407),(-.027,.616),(.151,.846),(.36,1.03)),(.111,.073),.91),
    "rapetosaurus": Design((.178,.119,.077),-.236,-.18,.243,.087,1.06,
        ((-.136,.38),(-.012,.543),(.164,.701),(.254,.857)),(.172,.068),.98,"sparse osteoderms"),
    "shunosaurus": Design((.135,.165,.201),-.306,-.243,.265,.099,.88,
        ((-.175,.365),(-.078,.437),(.068,.503),(.164,.614)),(.144,.103),1.18,"tail club"),
}


def controls(design):
    chest, hips = design.chest, design.hips
    tail_tip = (-.015, hips-.14, -design.tail)
    tail_mid = (.014, hips-.17, -.78*design.tail)
    tail_root = (.015, hips-.089, -.53*design.tail)
    pelvis, shoulder = (0,hips,-.23), (0,chest,.264)
    neck = [(0,up,ahead) for up,ahead in design.neck]
    head = neck[-1]
    nose = (0,head[1]-.022,head[2]+design.muzzle[0]*.80)
    hind_x, fore_x = design.girth*.69, design.girth*.63
    hind = [(hind_x,hips-.027,-.245),(hind_x,-.53,-.172),
            (hind_x,-.783,-.258),(hind_x,-.861,-.144)]
    fore = [(fore_x,chest-.027,.253),(fore_x,-.505,.207),
            (fore_x,-.788,.264),(fore_x,-.861,.376)]
    return Landmarks([tail_tip,tail_mid,tail_root,pelvis,shoulder,*neck,nose],(3,4),hind,fore)


def catmull(a, b, c, d, t):
    return .5*((2*b) + (-a+c)*t + (2*a-5*b+4*c-d)*t*t + (-a+3*b-3*c+d)*t*t*t)


def tapered_sweep(name, points, radii, aspect):
    paths = [Vector((*blender_point(point), radius)) for point,radius in zip(points,radii,strict=True)]
    padded = [paths[0], *paths, paths[-1]]
    rings = [catmull(*padded[i:i+4], j/10)
             for i in range(len(paths)-1) for j in range(10)] + paths[-1:]
    sides = 28
    vertices, faces = [], []
    for i, point in enumerate(rings):
        direction = (rings[min(i+1,len(rings)-1)]-rings[max(0,i-1)]).to_3d().normalized()
        side = direction.cross(Vector((0,0,1))).normalized()
        height = side.cross(direction).normalized()
        for j in range(sides):
            angle = math.tau * j / sides
            offset = (side*math.cos(angle) + height*math.sin(angle)*aspect)*point.w
            vertices.append(point.to_3d()+offset)
    faces = [tuple(range(sides)),tuple(range(len(vertices)-sides,len(vertices)))]
    for row in range(len(rings)-1):
        for j in range(sides):
            a = row*sides+j
            b = row*sides+(j+1)%sides
            faces.append((a,b,b+sides,a+sides))
    return make_mesh(name,vertices,faces)


def material_for_model():
    material = bpy.data.materials.new("Sauropod integument")
    material.use_nodes = True
    nodes = material.node_tree.nodes
    shader = nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = .68
    pigment = nodes.new("ShaderNodeVertexColor")
    pigment.layer_name = "Pigment"
    material.node_tree.links.new(pigment.outputs["Color"],shader.inputs["Base Color"])
    return material


def ornaments(design, landmarks):
    mode = design.ornament
    if mode == "tail club":
        x,y,z = landmarks.spine[0]
        return [ellipsoid("tail club",(x,y,z+.041),(.085,.076,.115)),
                *[tube("club osteoderm",(x+sign*.045,y+.039,z+.048),
                       (x+sign*.072,y+.106,z+.027),(x+sign*.087,y+.142,z-.016),.036)
                  for sign in (-1,1)]]
    if mode in ("tall neck spines","short neck spines"):
        tall = mode.startswith("tall")
        landmarks = landmarks.spine[4:9]
        items = []
        for i, (a,b) in enumerate(zip(landmarks[:-1],landmarks[1:])):
            for fraction in (.24,.70):
                x,y,z = (p+(q-p)*fraction for p,q in zip(a,b))
                height = (.17+.15*math.sin((i+.5)/4*math.pi)) if tall else (.047+.032*(1-i/4))
                sweep = .48*height if tall else -.12*height
                for side in (-1,1):
                    root = (x+side*.041,y+.071-i*.008,z)
                    elbow = (root[0]+side*.025,root[1]+height*.67,z+sweep*.47)
                    tip = (root[0]+side*.036,root[1]+height,z+sweep)
                    items.append(tube("cervical spine",root,elbow,tip,.026-i*.002))
        return items
    if mode in ("osteoderms","low osteoderms","sparse osteoderms"):
        stations = (0,) if mode == "sparse osteoderms" else (-.30,-.17,-.02,.122,.242)
        return [ellipsoid("osteoderm",(sign*design.girth*.55,.167-.31*abs(z),z),
                          (.047,.059 if mode == "osteoderms" else .035,.075))
                for sign in (-1,1) for z in stations]
    return []


def build(slug, design):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 24
    scene.frame_end = DURATION
    material = material_for_model()
    landmarks = controls(design)
    tip, tail_mid, tail_root, hip, shoulder, *neck = landmarks.spine
    torso = (0,(design.chest+design.hips)/2+.014,-.006)
    body = [
        ellipsoid("rib cage",torso,(design.girth,.322,.457)),
        ellipsoid("hips",hip,(design.girth*.91,.276,.293)),
        ellipsoid("shoulder",shoulder,(design.girth*.75,.229,.225)),
        tapered_sweep("tail",[hip,tail_root,tail_mid,tip],[.151,.095,.052,.013],1.07),
        tapered_sweep("neck",[shoulder,*neck[:-1]],
                      [v*design.neck_bulk for v in (.176,.129,.100,.075,.054)],1.18),
    ]
    details = []
    for limb in (landmarks.hind,landmarks.fore):
        for side in (-1,1):
            root,knee,ankle,toe = [(side*x,y,z) for x,y,z in limb]
            width = design.limb
            body.extend([
                ellipsoid("leg root",root,(width*1.46,.205,width*1.50)),
                tapered_sweep("leg",[root,knee,ankle],[width*1.18,width*.87,width*.66],1),
                ellipsoid("foot",(ankle[0],-.818,toe[2]-.06),(width*.92,.069,width*1.16)),
            ])
            for finger in (-1,0,1):
                details.append((ellipsoid("toe",(ankle[0]+finger*width*.41,-.853,toe[2]-.012-.016*abs(finger)),
                                          (width*.21,.021,.031)),(.146,.11,.081)))
    hx,hy,hz = neck[-2]
    length,height = design.muzzle
    body.extend([
        ellipsoid("skull",(hx,hy,hz+.30*length),(height*.73,height,length*.66)),
        ellipsoid("muzzle",(hx,hy-.018,hz+.75*length),(height*.60,height*.65,length*.46)),
        ellipsoid("jaw",(hx,hy-height*.42,hz+.49*length),(height*.61,height*.39,length*.67)),
    ])
    if design.ornament == "nasal arch":
        body.append(ellipsoid("nasal arch",(0,hy+.071,hz+.04),(height*.49,height*.74,length*.63)))
    for sign in (-1,1):
        eye = (sign*height*.659,hy+.021,hz+.27*length)
        nostril = (sign*height*.545,hy-.004,hz+length*.915)
        details.extend([
            (ellipsoid("iris",eye,(.009,.015,.018)),(.43,.235,.075)),
            (ellipsoid("pupil",(eye[0]+sign*.007,eye[1],eye[2]+.004),(.005,.009,.009)),(.012,.009,.008)),
            (ellipsoid("nostril",nostril,(.006,.012,.015)),(.059,.043,.031)),
        ])
    skin = joined(body)
    skin.data.remesh_voxel_size = .0095
    bpy.ops.object.voxel_remesh()
    soften = skin.modifiers.new("Surface relaxation","SMOOTH")
    soften.factor = .80
    soften.iterations = 7
    bpy.ops.object.modifier_apply(modifier=soften.name)

    def skin_color(p):
        belly = 1-smooth(max(0,min(1,(p.z+.38)/.48)))
        stripe = .93 + .16*math.sin(p.y*39+p.x*9+noise.noise(p*8)*2)
        base = tuple(v * stripe + a * belly*.14 for v,a in zip(design.color,(.56,.46,.357)))
        return mineral_color(base,p)

    tint(skin,material,skin_color)
    for obj in ornaments(design,landmarks):
        details.append((obj,tuple(v*.68+.065 for v in design.color)))
    for obj,color in details:
        tint(obj,material,lambda p,color=color: mineral_color(color,p))
    mesh = joined([skin,*[obj for obj,_ in details]])
    mesh.name = slug
    segments, limbs = segments_for(landmarks)
    rig = build_rig(mesh,segments,spread=.0065)
    animate(rig,limbs)
    for track in rig.animation_data.nla_tracks:
        track.mute = False
    bpy.ops.export_scene.gltf(filepath=str(OUTPUT/f"{slug}-atlas.glb"),
                              export_format="GLB", export_animation_mode="NLA_TRACKS")


if __name__ == "__main__":
    trailing = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("genera", nargs="*")
    for slug in parser.parse_args(trailing).genera or DESIGNS:
        if slug not in DESIGNS:
            parser.error(f"unknown sauropod {slug!r}")
        build(slug,DESIGNS[slug])
