"""Author animated theropod reconstructions in Blender 4.4+.

Invoke with --python and optionally pass one or more genus slugs after --.
"""

import argparse
from dataclasses import dataclass
import math
from pathlib import Path
import sys

import bpy
from mathutils import noise

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_ceratopsian_reconstructions import OUTPUT, ellipsoid, joined, make_mesh, mineral_color, tint, tube
from build_sauropod_reconstructions import material_for_model, tapered_sweep
from rig_biped_dinosaur_models import Landmarks, animate, segments_for
from rig_dinosaur_mesh import blender_point, build_rig, smooth


@dataclass(frozen=True)
class Design:
    hide: tuple
    body: tuple  # torso half-width, hip height, foot height, tail length
    skull: tuple  # head-joint height, start, muzzle length, depth, width
    limb: tuple  # upper arm, reach, finger count, claw length
    frames: int
    feature: str = ""
    run: bool = False


# Longitudinal dimensions are measured relative to the hip. Reconstructed
# soft tissues and pigmentation are illustrative.
DESIGNS = {
    "anzu": Design((.29,.145,.065),(.162,.09,-.83,.86),(.573,.546,.185,.099,.087),(.258,.231,3,.076),41,"beak",True),
    "bambiraptor": Design((.099,.211,.179),(.115,.061,-.652,1.31),(.328,.534,.245,.071,.068),(.233,.225,3,.062),31,"raptor",True),
    "dromaeosaurus": Design((.225,.128,.088),(.148,.054,-.69,1.19),(.307,.529,.285,.102,.103),(.215,.197,3,.081),36,"raptor",True),
    "acrocanthosaurus": Design((.26,.161,.106),(.212,.065,-.742,1.10),(.366,.56,.342,.144,.127),(.203,.145,3,.067),50,"high back"),
    "afrovenator": Design((.221,.195,.103),(.167,.042,-.682,1.02),(.324,.55,.319,.111,.105),(.237,.168,3,.072),43),
    "alioramus": Design((.252,.161,.087),(.154,.045,-.739,1.006),(.411,.528,.429,.084,.077),(.176,.102,2,.044),39,"nasal ridges",True),
    "aucasaurus": Design((.256,.156,.134),(.206,.066,-.654,1.08),(.386,.61,.263,.144,.122),(.105,.044,4,.016),44,"low knobs"),
    "australovenator": Design((.153,.212,.153),(.149,.067,-.746,1.03),(.322,.551,.362,.092,.085),(.267,.221,3,.114),38,"large claws",True),
    "concavenator": Design((.212,.204,.113),(.154,.055,-.683,1.052),(.332,.524,.31,.107,.097),(.235,.173,3,.067),42,"hip hump"),
    "deltadromeus": Design((.192,.162,.232),(.12,.06,-.811,1.09),(.363,.624,.228,.075,.07),(.22,.14,3,.052),34,"",True),
    "eocarcharia": Design((.255,.161,.095),(.176,.061,-.725,1.03),(.353,.557,.351,.128,.111),(.214,.164,3,.068),44,"heavy brow"),
    "eotyrannus": Design((.152,.207,.193),(.128,.069,-.695,1.04),(.325,.606,.333,.104,.081),(.246,.169,3,.075),37,"",True),
    "elaphrosaurus": Design((.188,.198,.247),(.119,.076,-.803,.982),(.475,.534,.208,.063,.067),(.225,.148,3,.038),33,"small head",True),
    "limusaurus": Design((.145,.22,.181),(.109,.088,-.735,.93),(.51,.445,.177,.065,.061),(.134,.09,3,.017),33,"beak",True),
    "lythronax": Design((.247,.17,.109),(.222,.075,-.758,1.04),(.423,.561,.332,.157,.147),(.171,.095,2,.046),53,"heavy brow"),
    "maip": Design((.165,.176,.25),(.198,.037,-.751,1.13),(.372,.591,.379,.114,.108),(.244,.204,3,.123),50,"large claws"),
    "masiakasaurus": Design((.206,.152,.215),(.119,.026,-.626,1.064),(.281,.566,.299,.073,.073),(.19,.117,3,.042),35,"projecting teeth",True),
    "megalosaurus": Design((.235,.153,.104),(.213,.05,-.715,1.11),(.357,.562,.36,.133,.120),(.228,.193,3,.084),48),
    "megaraptor": Design((.166,.228,.138),(.155,.062,-.73,1.09),(.318,.538,.403,.095,.085),(.258,.224,3,.135),42,"large claws",True),
    "monolophosaurus": Design((.202,.171,.119),(.169,.042,-.716,1.075),(.313,.526,.32,.117,.098),(.216,.158,3,.061),42,"long crest"),
    "neovenator": Design((.217,.222,.119),(.165,.059,-.737,1.09),(.369,.531,.348,.117,.109),(.234,.159,3,.073),42),
    "pelecanimimus": Design((.117,.182,.215),(.108,.053,-.782,1.01),(.49,.54,.249,.054,.071),(.261,.212,3,.043),32,"narrow muzzle",True),
    "proceratosaurus": Design((.23,.157,.099),(.119,.06,-.651,.987),(.332,.552,.271,.086,.079),(.194,.126,3,.063),35,"nasal crest",True),
    "rajasaurus": Design((.215,.174,.147),(.205,.048,-.702,1.063),(.375,.567,.279,.148,.117),(.107,.044,4,.014),48,"single horn"),
    "rugops": Design((.227,.156,.112),(.175,.042,-.678,1.03),(.345,.577,.279,.131,.106),(.110,.052,4,.014),45,"nasal ridges"),
    "sinraptor": Design((.192,.207,.131),(.186,.052,-.711,1.124),(.372,.542,.344,.128,.115),(.206,.173,3,.075),44,"heavy brow"),
    "skorpiovenator": Design((.262,.158,.091),(.194,.05,-.685,1.045),(.377,.581,.27,.147,.118),(.116,.047,4,.014),46,"sculpted skull"),
    "teratophoneus": Design((.191,.132,.09),(.212,.072,-.719,1.016),(.429,.57,.295,.158,.142),(.151,.083,2,.046),50,"heavy brow"),
    "torvosaurus": Design((.187,.158,.126),(.219,.065,-.731,1.114),(.33,.544,.414,.136,.135),(.263,.209,3,.083),51),
    "yangchuanosaurus": Design((.209,.153,.111),(.213,.069,-.724,1.098),(.366,.541,.379,.142,.117),(.225,.166,3,.086),49,"heavy brow"),
}


def landmarks(d):
    width, hip, floor, tail = d.body
    height,start,length,_,_ = d.skull
    upper,reach,_,_ = d.limb
    chest = hip+.086
    # Neck curves forward and upward before joining the rear of the skull.
    spine = [(hip-.079,-tail),(hip-.056,-tail*.69),(hip-.025,-tail*.31),
             (hip,0),(chest,.361),((chest+height)/2,.467),(height,start),(height-.013,start+length)]
    leg = [(hip-.034,.005),(hip*.45-.193,.162),(.68*floor,-.08),
           (floor+.069,.025),(floor+.019,.224)]
    arm = [(chest-.047,.356),(chest-.077-upper,.377-.18*upper),
           (chest-.079-upper-.26*reach,.374+reach)]
    return Landmarks(spine,width*.84,leg,width*.81,arm,walk_frames=d.frames,
                     run_frames=max(21,d.frames-11) if d.run else None)


def ridge(name, yz, thickness):
    # Thickened low-profile midline crest with a beveled perimeter.
    cy = sum(y for y,_ in yz)/len(yz)
    cz = sum(z for _,z in yz)/len(yz)
    vertices = []
    rings = ((-.5,.76),(-.26,1),(.26,1),(.5,.76))
    for sign, scale in rings:
        vertices.extend(blender_point((sign*thickness,cy+(y-cy)*scale,cz+(z-cz)*scale))
                        for y,z in yz)
    count = len(yz)
    faces = [tuple(range(count)),tuple(range(count*3,count*4))]
    for ring in range(3):
        for i in range(count):
            a = ring*count+i
            b = ring*count+(i+1)%count
            faces.append((a,b,b+count,a+count))
    return make_mesh(name,vertices,faces)


def crest_parts(d):
    hip = d.body[1]
    level,start,length,depth,width = d.skull
    feature = d.feature
    if feature=="high back":
        return [ridge("elevated dorsal profile",[(hip+.077,-.48),(hip+.205,-.339),(hip+.302,-.22),
            (hip+.378,-.09),(hip+.408,.06),(hip+.393,.16),(hip+.34,.256),(hip+.17,.375),
            (hip+.081,.335)],.095)]
    if feature=="hip hump":
        return [ridge("pelvic hump",[(hip+.086,-.28),(hip+.24,-.208),(hip+.37,-.133),
                                    (hip+.421,-.079),(hip+.393,-.033),(hip+.279,.064),
                                    (hip+.148,.19),(hip+.076,.114)],.084)]
    if feature in ("nasal crest","long crest"):
        h = level+depth*.57
        if feature=="long crest":
            outline = [(h,start-.03),(h+.089,start+.016),(h+.138,start+.11),
                       (h+.119,start+.215),(h+.061,start+.31),(h-.025,start+.344)]
        else:
            outline = [(h,start+.049),(h+.032,start+.108),(h+.136,start+.152),
                       (h+.084,start+.19),(h-.021,start+.234)]
        return [ridge("cranial crest",outline,.034)]
    if feature=="single horn":
        z=start+.088
        return [tube("nasal horn",(0,level+depth*.48,z),(0,level+depth*.91,z-.01),
                     (0,level+depth*.99,z+.039),width*.52,.015)]
    if feature in ("nasal ridges","sculpted skull","low knobs","heavy brow"):
        count = 5 if feature in ("nasal ridges","sculpted skull") else 2
        return [ellipsoid("cranial ornament",(sign*width*.53,level+depth*.66,start+length*(.18+i*.139)),
                          (width*.49,depth*(.28 if feature=="heavy brow" else .15),length*.099))
                for i in range(count) for sign in (-1,1)]
    return []


def build(slug,d):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.render.fps = 24
    scene.frame_end = 64
    material = material_for_model()
    rig_profile = landmarks(d)
    width,hip,floor,tail = d.body
    level,start,length,depth,head_width = d.skull
    _,_,digits,claw = d.limb
    small_head = d.feature in ("beak","narrow muzzle","small head")
    spine = [(0,y,z) for y,z in rig_profile.spine]
    body = [
        ellipsoid("trunk",(0,hip+.014,.157),(width,width*1.32,.334)),
        ellipsoid("pelvis",(0,hip-.014,-.086),(width*.95,width*1.11,.261)),
        tapered_sweep("tail",list(reversed(spine[:4])),[width*.75,width*.59,width*.295,.012],1.04),
        tapered_sweep("neck",spine[4:7],[width*.78,width*.59,head_width*.73],1.14),
        ellipsoid("braincase",(0,level+.006,start+.051),(head_width,depth*.77,length*.396)),
        ellipsoid("upper jaw",(0,level+.005,start+.59*length),
                  (head_width*(.58 if small_head else .77),depth*.44,length*.471)),
    ]
    subdued = tuple(value*.68+.017 for value in d.hide)
    ivory = (.68,.595,.454)
    jaw = ellipsoid("mandible",(0,level-depth*.72,start+.53*length),(
        head_width*(.55 if small_head else .68),depth*.222,length*.492))
    parts = [(jaw,d.hide)]
    if d.feature in ("beak","small head"):
        parts.append((tube("beak",(0,level-depth*.14,start+length*.8),
                           (0,level-depth*.16,start+length*.99),
                           (0,level-depth*.36,start+length*1.084),head_width*.51),(.18,.125,.069)))

    if slug == "anzu":
        parts.append((ridge("cranial fan",[(level+y,start+z) for y,z in [
            (.03,-.01),(.148,-.045),(.197,-.008),(.202,.046),(.16,.103),(.019,.157)]],.043),(.65,.109,.038)))

    for sign in (-1,1):
        leg = [(sign*rig_profile.leg_width,y,z) for y,z in rig_profile.leg]
        thigh,knee,hock,ball,toe = leg
        body.extend([
            ellipsoid("thigh",(thigh[0],thigh[1]-.049,thigh[2]+.063),(width*.673,width*1.02,width*.83)),
            tapered_sweep("hindlimb",[thigh,knee,hock,ball],[width*.58,width*.42,width*.252,width*.226],1.0),
            ellipsoid("foot",ball,(width*.31,.034,.101)),
        ])
        for i in (-1,0,1):
            direction = i*width*.33
            tip = (toe[0]+direction,toe[1],toe[2]-.028*abs(i))
            if d.feature == "raptor" and i == -sign:
                tip = (tip[0],tip[1]+.087,tip[2]-.03)
                body.append(tapered_sweep("raised digit",[ball,tip],[.019,.015],1))
                parts.append((tube("sickle claw",tip,(tip[0],tip[1]+.045,tip[2]+.059),
                                   (tip[0],tip[1]-.061,tip[2]+.09),.017),(.07,.052,.04)))
                continue
            knee_joint = (ball[0]+direction*.68,ball[1]-.020,ball[2]+.076-.013*abs(i))
            body.append(tapered_sweep("toe",[ball,knee_joint,tip],[width*.155,width*.128,.013],.81))
            parts.append((tube("toe claw",tip,(tip[0],tip[1]+.002,tip[2]+.038),
                               (tip[0],tip[1]-.012,tip[2]+.075),width*.118),(.152,.123,.092)))
        shoulder,elbow,hand = [(sign*rig_profile.arm_width,y,z) for y,z in rig_profile.arm]
        if d.feature == "raptor" or slug == "anzu":
            for j in range(10):
                t = j/9
                x,y,z = [a+(b-a)*t for a,b in zip(elbow,hand)]
                parts.append((tapered_sweep("forearm plume",[(x,y,z),(x+sign*.045,y-.064,z-.088),
                              (x+sign*(.08+t*.06),y-.102-.101*t,z-.138)], [.014,.025,.003],.53),
                              subdued if j%3 else (.62,.41,.21)))
        arm_width = min(width*.26,max(.018,d.limb[0]*.18))
        body.append(tapered_sweep("forelimb",[shoulder,elbow,hand],[arm_width,arm_width*.70,arm_width*.5],1))
        for i in range(digits):
            spread=(i-(digits-1)/2)*arm_width*.54
            reach=claw*(1-.14*i)
            root=(hand[0]+spread,hand[1],hand[2]-.009*abs(i-1))
            parts.append((tube("finger",root,(root[0],root[1]-.024,root[2]+reach*.34),
                               (root[0],root[1]-.036,root[2]+reach*.50),arm_width*.28),d.hide))
            parts.append((tube("hand claw",(root[0],root[1]-.034,root[2]+reach*.45),
                               (root[0],root[1]-.043,root[2]+reach*.83),
                               (root[0],root[1]-.079,root[2]+reach*.90),arm_width*.25),(.25,.183,.112)))
        eye_x=sign*head_width*.94
        parts.extend([
            (ellipsoid("orbit",(eye_x,level+depth*.225,start+.088),(.017,depth*.24,.042)),subdued),
            (ellipsoid("iris",(eye_x+sign*.012,level+depth*.225,start+.090),(.012,depth*.145,.017)),(.563,.294,.067)),
            (ellipsoid("pupil",(eye_x+sign*.021,level+depth*.229,start+.092),(.006,depth*.098,.009)),(.008,.006,.006)),
            (ellipsoid("nostril",(sign*head_width*(.51 if small_head else .71),level+.014,start+.88*length),(.006,.013,.02)),subdued),
        ])
        if d.feature not in ("beak","small head"):
            for i in range(9):
                s = (i+2)/13
                z = start + length*s
                x = sign*head_width*(.69-.11*s)
                y = level-depth*.30
                size = depth*(.28 if small_head else .36)*(1-abs(s-.44)*.63)
                parts.append((tube("marginal tooth",(x,y,z),(x,y-size*.6,z-.015),
                                   (x,y-size,z-.026),size*.22),ivory))
        if d.feature=="projecting teeth":
            for i in range(3):
                x=sign*head_width*(.24+i*.15)
                z=start+length*(.995-i*.066)
                y=level-depth*.7
                parts.append((tube("forward-facing dentary tooth",(x,y,z),(x,y+.035,z+.055),
                                   (x,y+.068,z+.098-i*.013),.012),ivory))
    accent = tuple(v*.77 + a for v,a in zip(d.hide,(.117,.064,.034)))
    crests = crest_parts(d)
    if d.feature in ("high back","hip hump"):
        body.extend(crests)
    else:
        parts.extend((obj,accent) for obj in crests)
    skin=joined(body)
    skin.data.remesh_voxel_size=.0106
    bpy.ops.object.voxel_remesh()
    relax=skin.modifiers.new("Surface relaxation","SMOOTH")
    relax.factor=.82
    relax.iterations=6
    bpy.ops.object.modifier_apply(modifier=relax.name)

    def coat(point):
        stripe = .89+.20*math.sin(-point.y*43+point.x*8 + noise.noise(point*9)*2)
        belly = 1-smooth(max(0,min(1,(point.z+.187)/(.288 if width>.18 else .217))))
        tint_values=tuple(a*stripe+b*belly for a,b in zip(d.hide,(.145,.10,.061)))
        return mineral_color(tint_values,point)

    tint(skin,material,coat)
    for obj,color in parts:
        tint(obj,material,lambda p,color=color: mineral_color(color,p))
    mesh = joined([skin,*[obj for obj,_ in parts]])
    mesh.name = slug
    def rigid_head(p):
        forward = (-p.y-start+.035)/.092
        height_weight = (p.z-(level-depth*1.21))/.056
        value = min(forward, height_weight)
        return "head",smooth(max(0,min(1,value)))
    rig=build_rig(mesh,segments_for(rig_profile),spread=.0055,rigid_region=rigid_head)
    animate(rig,rig_profile)
    bpy.ops.export_scene.gltf(filepath=str(OUTPUT/f"{slug}-atlas.glb"),export_format="GLB",
                              export_animation_mode="NLA_TRACKS")


if __name__=="__main__":
    trailing=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("genera",nargs="*")
    for slug in parser.parse_args(trailing).genera or DESIGNS:
        if slug not in DESIGNS:
            parser.error(f"unknown theropod {slug!r}")
        build(slug,DESIGNS[slug])
