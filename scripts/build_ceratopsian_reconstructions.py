"""Build original animated ceratopsian reconstructions in Blender 4.4+.

Usage: blender -b --factory-startup --python scripts/build_ceratopsian_reconstructions.py
Exports directly to the atlas. Distances below use (right, up, forward) coordinates.
"""

import argparse
import math
from dataclasses import dataclass
from pathlib import Path
import sys

import bmesh
import bpy
from mathutils import Vector, noise

sys.path.insert(0, str(Path(__file__).resolve().parent))
from rig_armored_dinosaur_models import Profile, anatomy, animate
from rig_dinosaur_mesh import blender_point, build_rig, smooth

OUTPUT = Path(__file__).resolve().parents[1] / "parent-pwa" / "dinosaurs" / "animated"


@dataclass(frozen=True)
class Design:
    skin: tuple
    frill: tuple
    width: float
    height: float
    snout: float
    bulk: float
    brow: tuple
    nasal: tuple
    rim: tuple
    rake: float = .196
    flare: float = 0
    windows: tuple | None = None
    notch: float = 0


# Skull silhouettes follow the anatomy references linked in animated-models.js.
# Pigmentation, integument, and soft tissue are illustrative.
DESIGNS = {
    "agujaceratops": Design(
        (.198,.222,.131),(.572,.266,.11),.405,.387,.868,1.12,
        ((.106,.029,.636),(.175,.18,.707),(.261,.274,.887),.073),
        ((0,-.005,.798),(0,.075,.814),(0,.155,.844),.057),
        ((.31,.035,-.052,.037),(.59,.129,-.08,.05),(.88,.16,-.104,.061),(1.27,.061,-.035,.047)),
        rake=.315, flare=.39, windows=(.229,.30), notch=.10),
    "anchiceratops": Design(
        (.145,.231,.216),(.257,.344,.528),.427,.354,.855,1.17,
        ((.108,.021,.636),(.159,.227,.707),(.169,.312,.893),.079),
        ((0,-.015,.792),(0,.071,.819),(0,.151,.858),.057),
        ((.26,.053,-.048,.053),(.55,.086,-.073,.065),(.83,.158,-.14,.087),(1.16,.106,.031,.072)),
        rake=.329, flare=.60, windows=(.165,.21), notch=.039),
    "arrhinoceratops": Design(
        (.222,.173,.138),(.58,.454,.213),.417,.332,.812,1.1,
        ((.105,.022,.617),(.175,.232,.754),(.181,.281,.901),.078),
        ((0,-.002,.76),(0,.064,.782),(0,.086,.821),.053),
        ((.32,.027,-.016,.039),(.65,.054,-.055,.057),(.92,.062,-.066,.052),(1.30,.043,-.041,.05)),
        rake=.304, flare=.50, windows=(.17,.25), notch=.032),
    "coahuilaceratops": Design(
        (.174,.232,.161),(.559,.225,.128),.425,.343,.906,1.23,
        ((.107,.024,.632),(.204,.269,.858),(.268,.387,1.139),.104),
        ((0,-.014,.826),(0,.061,.86),(0,.093,.891),.062),
        ((.37,.027,-.028,.034),(.71,.054,-.052,.046),(.99,.073,-.07,.052),(1.27,.043,-.05,.048)),
        rake=.349, flare=.42, windows=(.234,.31), notch=.032),
    "eotriceratops": Design(
        (.211,.189,.163),(.46,.332,.204),.414,.361,.901,1.26,
        ((.108,.021,.632),(.153,.219,.782),(.199,.336,1.043),.101),
        ((0,-.012,.807),(0,.099,.834),(0,.196,.883),.070),
        ((.18,.027,-.027,.033),(.41,.039,-.055,.042),(.69,.043,-.063,.042),(.94,.044,-.065,.040),(1.23,.035,-.054,.040)),
        rake=.31, flare=.28),
    "regaliceratops": Design(
        (.116,.193,.185),(.54,.263,.231),.422,.301,.859,1.15,
        ((.105,.027,.626),(.14,.104,.667),(.145,.135,.715),.061),
        ((0,-.024,.782),(0,.134,.799),(0,.292,.819),.078),
        ((.47,.069,-.086,.075),(.75,.105,-.14,.086),(.984,.121,-.157,.086),(1.25,.132,-.154,.088),(1.57,.119,-.078,.077)),
        rake=.228, flare=.32, windows=(.16,.20)),
    "spiclypeus": Design(
        (.169,.165,.233),(.51,.285,.26),.438,.374,.871,1.17,
        ((.105,.022,.626),(.305,.129,.701),(.451,.168,.771),.092),
        ((0,-.018,.793),(0,.067,.806),(0,.16,.851),.063),
        ((.35,.036,-.044,.040),(.63,.092,-.13,.070),(.91,.107,-.162,.073),
         (1.18,.084,.132,.079),(1.39,.065,.114,.063)),
        rake=.329, flare=.46, windows=(.183,.255), notch=.056),
    "utahceratops": Design(
        (.23,.183,.105),(.536,.303,.13),.435,.385,.914,1.18,
        ((.109,.029,.623),(.222,.105,.649),(.263,.102,.67),.089),
        ((0,-.001,.728),(0,.129,.761),(0,.218,.795),.069),
        ((.28,.04,-.029,.057),(.59,.043,-.044,.048),(.88,.078,-.09,.059),(1.22,.071,.048,.056)),
        rake=.369, flare=.54, windows=(.211,.28), notch=.089),
    "vagaceratops": Design(
        (.16,.184,.099),(.398,.456,.207),.448,.287,.851,.99,
        ((.101,.027,.635),(.127,.078,.651),(.141,.091,.686),.057),
        ((0,.008,.773),(0,.12,.807),(0,.176,.841),.066),
        ((.44,.035,.05,.048),(.68,.074,.113,.052),(.91,.087,.135,.06),
         (1.15,.1,.149,.052),(1.42,.08,.144,.055)),
        rake=.256, flare=.62, windows=(.125,.18), notch=.033),
    "albertaceratops": Design(
        (.23,.174,.058),(.34,.42,.085),.342,.27,.872,1.12,
        ((.104,.023,.633),(.169,.179,.728),(.133,.306,.857),.074),
        ((0,-.019,.721),(0,.091,.77),(0,-.019,.843),.065),
        ((.46,.032,.066,.042),(.78,.071,.128,.052),(1.15,.06,.14,.056))),
    "medusaceratops": Design(
        (.15,.234,.233),(.438,.25,.081),.411,.365,.844,1.10,
        ((.11,.027,.634),(.155,.126,.697),(.151,.176,.739),.067),
        ((0,-.011,.768),(0,.095,.796),(0,.185,.837),.061),
        ((.37,.03,.027,.034),(.60,.037,.064,.036),(.83,.085,.13,.058),
         (1.09,.147,.236,.081),(1.36,.039,.065,.038))),

    "diabloceratops": Design(
        (.17,.21,.115),(.66,.27,.075),.34,.36,.845,.95,
        ((.093,.012,.629),(.16,.145,.668),(.197,.283,.709),.059),
        ((0,-.015,.766),(0,.032,.799),(0,.069,.811),.037),
        ((.60,.21,-.135,.052),(.94,.045,-.022,.029),(1.23,.027,-.01,.025))),
    "nasutoceratops": Design(
        (.25,.151,.098),(.58,.31,.107),.36,.285,.785,1.05,
        ((.105,.028,.622),(.34,.15,.699),(.291,.14,.947),.073),
        ((0,.021,.711),(0,.066,.735),(0,.074,.769),.059),
        ((.49,.022,.012,.030),(.86,.032,.015,.033),(1.25,.028,.01,.031),(1.57,.033,.01,.033))),
    "sinoceratops": Design(
        (.105,.233,.185),(.625,.414,.092),.409,.32,.872,1.1,
        ((.109,.022,.628),(.135,.079,.649),(.152,.095,.67),.045),
        ((0,-.022,.786),(0,.15,.814),(0,.236,.853),.071),
        ((.35,.068,.094,.047),(.62,.095,.110,.052),(.90,.103,.091,.05),(1.20,.067,.09,.045),(1.57,.044,.06,.043))),
    "wendiceratops": Design(
        (.145,.18,.266),(.52,.18,.26),.375,.34,.844,.98,
        ((.095,.012,.63),(.119,.065,.664),(.139,.09,.673),.040),
        ((0,-.018,.744),(0,.089,.775),(0,.19,.797),.064),
        ((.38,.055,.105,.044),(.67,.101,.169,.059),(.987,.098,.171,.057),(1.27,.05,.106,.044))),
}

PROFILE = Profile(
    [(0,-.26,-.96),(0,-.224,-.63),(0,-.181,-.29),
     (0,-.178,.27),(0,-.075,.562),(0,-.141,.85)],
    (.195,0,[(-.24,.263),(-.464,.222),(-.735,.286),(-.803,.405)]),
    (.212,0,[(-.245,-.284),(-.477,-.219),(-.739,-.311),(-.803,-.185)]),
    (.492,.83),
)


def ellipsoid(name, point, scale):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, location=blender_point(point))
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale[0], scale[2], scale[1]
    return obj


def joined(objects):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    obj = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return obj


def tube(name, root, control, tip, radius, tip_radius=.003):
    root, control, tip = map(blender_point, (root, control, tip))
    vertices = []
    rings, sides = 24, 20
    for ring in range(rings + 1):
        t = ring / rings
        center = (1-t)**2 * root + 2*(1-t)*t * control + t*t * tip
        forward = ((1-t) * (control-root) + t * (tip-control)).normalized()
        axis = Vector((1,0,0)) if abs(forward.x) < .85 else Vector((0,1,0))
        right = forward.cross(axis).normalized()
        up = right.cross(forward)
        width = tip_radius + (radius-tip_radius) * (1-t)**.84
        for index in range(sides):
            angle = math.tau * index / sides
            vertices.append(center + width*(right*math.cos(angle)+up*math.sin(angle)))
    faces = [tuple(reversed(range(sides))), tuple(range(rings*sides,(rings+1)*sides))]
    for ring in range(rings):
        for index in range(sides):
            a = ring*sides + index
            b = ring*sides + (index+1)%sides
            faces.append((a,b,b+sides,a+sides))
    return make_mesh(name,vertices,faces)


def make_mesh(name, vertices, faces):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    work = bmesh.new()
    work.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(work, faces=list(work.faces))
    work.to_mesh(mesh)
    work.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    return obj


def window_weight(design, side, up):
    if design.windows is None:
        return 0
    width, height = design.windows
    x = (abs(side) / design.width - .35) / width
    y = ((up-.054) / design.height - .44) / height
    radius = math.hypot(x, y)
    return 1 - smooth(max(0,min(1,(radius-.63)/.49)))


def frill_point(design, angle, r=1, layer=0):
    cosine = math.cos(angle)
    lim = 1 + .033 * r**3 * math.cos(14 * angle)
    sine = math.sin(angle)
    crest = max(0, cosine)
    broaden = 1 + design.flare * crest*.48 if design.flare else .82 + .18*crest
    side = design.width * broaden * sine * r * lim
    up = .054 + design.height * (cosine*r*lim + .18*r*r)
    up -= design.notch * r**4 * max(0,cosine)**16
    window = window_weight(design,side,up)
    forward = (.535 - design.rake * cosine*r + .041*r*r
               - .009*math.cos(angle*6)*r**3 + layer*(1-.56*window))
    return side, up, forward


def make_frill(design):
    rings, sides = 12, 100
    vertices, faces = [], []
    for offset in (-.018,.018):
        base = len(vertices)
        vertices.append(blender_point(frill_point(design,0,0,offset)))
        for ring in range(1,rings+1):
            for j in range(sides):
                vertices.append(blender_point(frill_point(design,math.tau*j/sides,ring/rings,offset)))
        forward = offset > 0
        def face(indices):
            faces.append(indices if forward else tuple(reversed(indices)))
        for j in range(sides):
            n = (j+1)%sides
            face((base,base+1+j,base+1+n))
            for i in range(rings-1):
                a = base+1+i*sides
                face((a+j,a+j+sides,a+n+sides,a+n))
    a, b = 1+(rings-1)*sides, 2+(2*rings-1)*sides
    for j in range(sides):
        n = (j+1)%sides
        faces.append((a+j,b+j,b+n,a+n))
    return make_mesh("frill",vertices,faces)


def tint(obj, material, color):
    obj.data.materials.clear()
    obj.data.materials.append(material)
    shade = obj.data.color_attributes.new(name="Pigment",type="FLOAT_COLOR",domain="POINT")
    for vi, vertex in enumerate(obj.data.vertices):
        p = obj.matrix_world @ vertex.co
        shade.data[vi].color = (*[max(0,min(1,value)) for value in color(p)],1)
    for face in obj.data.polygons:
        face.use_smooth = True
        face.material_index = 0


def mineral_color(base, point):
    noise_value = noise.noise_vector(point*35)[0] * .14 + noise.noise_vector(point*117)[1] * .083
    return tuple(value * (1 + noise_value) for value in base)


def build(slug, design):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 24
    scene.frame_end = 70
    material = bpy.data.materials.new("Ceratopsian integument")
    material.use_nodes = True
    nodes = material.node_tree.nodes
    shader = nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = .63
    pigment = nodes.new("ShaderNodeVertexColor")
    pigment.layer_name = "Pigment"
    material.node_tree.links.new(pigment.outputs["Color"],shader.inputs["Base Color"])
    bulk = design.bulk
    body = [
        ellipsoid("ribcage",(0,-.184,-.07),(.285*bulk,.307*bulk,.492)),
        ellipsoid("hips",(0,-.18,-.33),(.266*bulk,.236,.278)),
        ellipsoid("shoulders",(0,-.228,.266),(.245*bulk,.247,.229)),
        ellipsoid("neck",(0,-.135,.436),(.195*bulk,.191,.223)),
        tube("tail",(0,-.179,-.333),(0,-.267,-.686),(0,-.244,-.98),.146),
    ]
    detail = []
    for spread, _, points in (PROFILE.fore, PROFILE.hind):
        for side in (-1,1):
            root, knee, ankle, toe = [(side*spread,y,z) for y,z in points]
            body.extend([
                ellipsoid("upper leg",root,(.125,.218,.123)),
                ellipsoid("knee",knee,(.089,.131,.105)),
                tube("shin",knee,tuple((a+b)/2 for a,b in zip(knee,ankle)),ankle,.079,.063),
                ellipsoid("foot",(ankle[0],-.765,.53*ankle[2]+.47*toe[2]),(.083,.054,.100)),
            ])
            for finger in (-1,0,1):
                claw = ellipsoid("hoof",(ankle[0]+finger*.042,-.783,toe[2]-.014-abs(finger)*.009),(.019,.03,.036))
                detail.append((claw,(.17,.132,.085)))
    skin = joined(body)
    skin.data.remesh_voxel_size = .012
    bpy.ops.object.voxel_remesh()
    modifier = skin.modifiers.new("Surface relaxation","SMOOTH")
    modifier.factor = .85
    modifier.iterations = 7
    bpy.ops.object.modifier_apply(modifier=modifier.name)

    def skin_color(p):
        flank = smooth(max(0,min(1,(p.z+.47)/.41)))
        bands = .91 + .17*math.sin(-p.y*37 + p.x*8 + noise.noise(p*8)*2)*flank
        base = tuple(value*bands + a*(1-flank)*.21 for value,a in zip(design.skin,(.64,.53,.395)))
        return mineral_color(base,p)

    tint(skin,material,skin_color)
    snout = design.snout
    skull = joined([ellipsoid("cheek",(0,-.12,.644),(.169,.141,.189)),
                    ellipsoid("nasal bridge",(0,-.111,snout-.11),(.135,.107,.153)),
                    ellipsoid("jaw",(0,-.196,snout-.076),(.119,.059,.121))])
    skull.data.remesh_voxel_size = .008
    bpy.ops.object.voxel_remesh()
    tint(skull,material,skin_color)
    frill = make_frill(design)
    def frill_color(p):
        distance = math.hypot(p.x/design.width,(p.z-.054)/design.height)
        windows = window_weight(design,p.x,p.z)
        pattern = (.78 + .16*math.cos(distance*19) + .14*noise.noise(p*16)) * (1-.42*windows)
        return mineral_color(tuple(v*pattern for v in design.frill),p)
    tint(frill,material,frill_color)
    detail.append((ellipsoid("beak",(0,-.157,snout-.008),(.081,.065,.069)),(.19,.142,.081)))
    for sign in (-1,1):
        detail.extend([
            (ellipsoid("orbit",(sign*.140,-.041,.676),(.04,.043,.050)),design.skin),
            (ellipsoid("iris",(sign*.172,-.040,.682),(.014,.020,.022)),(.50,.272,.052)),
            (ellipsoid("pupil",(sign*.183,-.038,.684),(.006,.012,.008)),(.012,.009,.008)),
            (ellipsoid("nostril",(sign*.117,-.084,snout-.052),(.016,.014,.022)),(.043,.035,.026)),
        ])
        brow = [(sign*x,up,forward) for x,up,forward in design.brow[:3]]
        detail.append((tube("brow horn",*brow,design.brow[3]),(.60,.484,.315)))
        for angle, height, curve, radius in design.rim:
            if sign < 0 and angle == 1.57:
                continue
            x,y,z = frill_point(design,sign*(math.pi/2-angle),.96)
            root = x,y,z
            control = x+sign*.036,y+height*.79,z+curve*.34
            tip = x+sign*.027,y+height,z+curve
            detail.append((tube("frill horn",root,control,tip,radius),(.65,.50,.306)))
    detail.append((tube("nasal horn",*design.nasal[:3],design.nasal[3]),(.59,.459,.285)))
    for obj, color in detail:
        tint(obj,material,lambda p,color=color: mineral_color(color,p))

    mesh = joined([skin,skull,frill,*[obj for obj,_ in detail]])
    mesh.name = slug
    segments, legs = anatomy(PROFILE)
    def rigid_skull(point):
        amount = (-point.y-.49 + .83*max(0,point.z))/.085+.24
        return "head",smooth(max(0,min(1,amount)))
    rig = build_rig(mesh, segments, spread=.009, rigid_region=rigid_skull)
    animate(rig, legs, PROFILE)
    bpy.ops.export_scene.gltf(filepath=str(OUTPUT / f"{slug}-atlas.glb"),export_format="GLB",
                              export_animation_mode="NLA_TRACKS")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    trailing = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser.add_argument("genera", nargs="*")
    args = parser.parse_args(trailing)
    for slug in args.genera or DESIGNS:
        if slug not in DESIGNS:
            parser.error(f"unknown ceratopsian {slug!r}")
        build(slug, DESIGNS[slug])
