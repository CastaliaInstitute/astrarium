"""Build animated herbivorous ornithischian reconstructions with Blender 4.4+.

The atlas displays these interpretations at a common viewing scale.
Pass optional genus slugs after --.
"""

import argparse
from dataclasses import dataclass
import math
from pathlib import Path
import sys

import bpy
from mathutils import noise

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_ceratopsian_reconstructions import OUTPUT, ellipsoid, joined, mineral_color, tint, tube
from build_sauropod_reconstructions import material_for_model, tapered_sweep
from build_theropod_reconstructions import ridge
from rig_armored_dinosaur_models import Profile, anatomy, animate as animate_quadruped
from rig_biped_dinosaur_models import Landmarks, animate as animate_biped, segments_for
from rig_dinosaur_mesh import build_rig, smooth


@dataclass(frozen=True)
class Design:
    pigment: tuple
    build: tuple  # torso width, girth, hip height, shoulder height
    face: tuple  # eye height, neck joint, muzzle length, face width
    tail: tuple  # length, height
    stance: str
    crest: str = ""
    ornament: str = ""
    frames: int = 42


# Illustrative postures and soft tissues. Distinctive skeletal features
# follow the references linked from the model manifest.
DESIGNS = {
    "acristavus": Design((.177,.239,.143),(.242,.265,-.036,-.109),(.281,.523,.34,.133),(.96,-.253),"duckbill"),
    "altirhinus": Design((.243,.17,.102),(.209,.234,-.015,-.134),(.245,.505,.344,.131),(1.06,-.235),"thumb spike","bulbous snout"),
    "amurosaurus": Design((.127,.234,.194),(.225,.277,.011,-.139),(.327,.51,.307,.13),(.96,-.20),"duckbill","rounded helmet"),
    "arenysaurus": Design((.222,.153,.11),(.236,.275,-.022,-.116),(.321,.543,.291,.128),(.935,-.254),"duckbill","raised forehead"),
    "augustynolophus": Design((.142,.212,.117),(.212,.245,-.017,-.14),(.255,.511,.305,.122),(1.029,-.219),"duckbill","short spike"),
    "bactrosaurus": Design((.213,.205,.119),(.235,.253,-.027,-.139),(.244,.51,.322,.125),(.98,-.273),"duckbill"),
    "brachylophosaurus": Design((.189,.229,.16),(.239,.248,.011,-.109),(.293,.544,.346,.133),(1.06,-.244),"duckbill","paddle crest"),
    "eolambia": Design((.143,.225,.181),(.207,.236,-.018,-.147),(.252,.498,.306,.122),(.93,-.239),"duckbill"),
    "fukuisaurus": Design((.199,.153,.117),(.182,.211,.013,-.105),(.252,.529,.295,.107),(.964,-.217),"thumb spike"),
    "gryposaurus": Design((.199,.174,.233),(.251,.272,.013,-.124),(.273,.529,.365,.137),(1.068,-.221),"duckbill","nasal arch"),
    "hypacrosaurus": Design((.221,.181,.098),(.233,.279,.032,-.097),(.338,.504,.314,.128),(1.041,-.218),"duckbill","tall helmet","raised back"),
    "kerberosaurus": Design((.196,.158,.114),(.234,.264,-.029,-.143),(.255,.513,.374,.137),(1.003,-.269),"duckbill"),
    "kritosaurus": Design((.230,.182,.141),(.245,.278,-.019,-.136),(.284,.531,.344,.132),(1.071,-.229),"duckbill","nasal arch"),
    "lurdusaurus": Design((.219,.173,.11),(.329,.291,-.205,-.252),(.264,.634,.278,.131),(.945,-.32),"thumb spike","", "long neck"),
    "mantellisaurus": Design((.218,.177,.104),(.185,.242,.053,-.123),(.253,.535,.328,.116),(1.024,-.197),"thumb spike"),
    "muttaburrasaurus": Design((.179,.199,.249),(.269,.266,.011,-.102),(.28,.529,.351,.131),(.992,-.214),"quad","bulbous snout"),
    "ouranosaurus": Design((.244,.151,.082),(.232,.263,.005,-.12),(.227,.529,.357,.117),(1.16,-.224),"thumb spike","","dorsal sail"),
    "probactrosaurus": Design((.214,.223,.143),(.185,.211,.018,-.111),(.269,.51,.301,.119),(1.013,-.21),"quad"),
    "prosaurolophus": Design((.173,.221,.225),(.216,.252,-.044,-.123),(.278,.521,.357,.118),(.996,-.231),"duckbill","nasal wedge"),
    "telmatosaurus": Design((.245,.178,.117),(.191,.221,-.02,-.146),(.26,.536,.318,.105),(.93,-.203),"duckbill"),
    "tethyshadros": Design((.217,.176,.134),(.157,.209,-.039,-.112),(.285,.537,.349,.094),(1.27,-.091),"duckbill","","whip tail"),
    "wulagasaurus": Design((.185,.211,.138),(.218,.259,-.012,-.132),(.248,.517,.361,.118),(1.066,-.223),"duckbill"),
    "anabisetia": Design((.234,.166,.118),(.128,.203,.062,.122),(.339,.548,.225,.084),(1.013,-.168),"biped",frames=34),
    "changchunsaurus": Design((.172,.221,.189),(.135,.199,.088,.15),(.348,.521,.235,.091),(.97,-.126),"biped",frames=36),
    "dryosaurus": Design((.251,.166,.077),(.139,.212,.078,.151),(.372,.594,.213,.085),(1.13,-.114),"biped",frames=32),
    "dysalotosaurus": Design((.212,.206,.145),(.135,.21,.102,.167),(.371,.536,.207,.085),(1.075,-.109),"biped",frames=34),
    "gasparinisaura": Design((.214,.154,.211),(.114,.186,.077,.129),(.33,.525,.207,.083),(.995,-.135),"biped",frames=32),
    "gideonmantellia": Design((.160,.211,.165),(.121,.179,.069,.131),(.358,.558,.197,.081),(1.16,-.151),"biped",frames=34),
    "haya": Design((.237,.177,.088),(.117,.176,.061,.14),(.337,.562,.229,.083),(.968,-.135),"biped",frames=35),
    "homalocephale": Design((.234,.19,.132),(.168,.217,.097,.171),(.393,.553,.218,.113),(1.006,-.112),"biped","flat knobs",frames=39),
    "jeholosaurus": Design((.224,.165,.094),(.125,.203,.074,.141),(.363,.548,.208,.085),(1.06,-.111),"biped",frames=35),
    "kulindadromeus": Design((.21,.19,.122),(.125,.184,.082,.147),(.355,.555,.176,.103),(.97,-.143),"biped","","filaments",35),
    "lesothosaurus": Design((.214,.151,.09),(.106,.187,.101,.177),(.374,.56,.175,.079),(1.08,-.099),"biped",frames=33),
    "orodromeus": Design((.212,.21,.123),(.123,.201,.057,.125),(.332,.541,.219,.083),(1.03,-.136),"biped",frames=33),
    "oryctodromeus": Design((.173,.216,.229),(.157,.203,.083,.127),(.328,.61,.237,.09),(1.25,-.147),"biped","","robust arms",36),
    "parksosaurus": Design((.167,.212,.15),(.141,.194,.077,.146),(.354,.568,.232,.082),(1.09,-.12),"biped",frames=34),
    "prenocephale": Design((.214,.157,.11),(.171,.237,.099,.185),(.417,.55,.231,.116),(1.038,-.134),"biped","high dome",frames=40),
    "rhabdodon": Design((.235,.167,.133),(.174,.241,.056,.107),(.337,.52,.262,.114),(1.076,-.166),"biped",frames=41),
    "stegoceras": Design((.184,.18,.24),(.16,.226,.081,.186),(.433,.557,.207,.109),(.99,-.123),"biped","dome",frames=40),
    "talenkauen": Design((.225,.173,.106),(.14,.207,.068,.126),(.341,.624,.211,.095),(1.08,-.143),"biped",frames=38),
    "thescelosaurus": Design((.19,.229,.158),(.157,.217,.052,.119),(.308,.554,.276,.109),(1.12,-.186),"biped",frames=40),
    "zalmoxes": Design((.216,.161,.11),(.167,.215,.068,.128),(.353,.523,.247,.106),(1.01,-.147),"biped",frames=39),
}


def dimensions(d):
    width, depth, hip, shoulder = d.build
    eye, head, muzzle, face_width = d.face
    length,y = d.tail
    torso = (width,depth,hip,shoulder)
    tip, stem = (0,y,-length),(0,y*.68,-length*.69)
    haunch, chest = (0,hip,-.13),(0,shoulder,.304)
    skull = (0,eye,head)
    beak = (0,eye-.095,head+muzzle)
    return torso, tip, stem, haunch, chest, skull, beak


def put_together(d):
    (width,depth,hip,shoulder), tip,stem,haunch,chest,skull,beak = dimensions(d)
    eye,head,muzzle,face_width = d.face
    duckbill=d.stance=="duckbill"
    upright=d.stance=="biped"
    body = [
        ellipsoid("torso",(0,(hip+shoulder)/2,.055),(width,depth,.437)),
        ellipsoid("pelvis",haunch,(width*.965,depth*.94,.28)),
        ellipsoid("chest",chest,(width*.82,depth*.83,.257)),
        tapered_sweep("tail",[haunch,(0,hip-.056,-.391),stem,tip],
                       [width*.86,width*.57,width*.24,.009 if d.ornament=="whip tail" else .013],1.19),
        tapered_sweep("neck",[chest,(0,shoulder+(eye-shoulder)*.37,.422),skull],
                       [width*.71,width*.50,face_width*.73],1.09),
        ellipsoid("cranium",(0,eye-.026,head+.04),(face_width,face_width*.96,muzzle*.43)),
        ellipsoid("face",(0,eye-.069,head+muzzle*.57),(face_width*.86,face_width*.64,muzzle*.50)),
        ellipsoid("lower jaw",(0,eye-.126,head+muzzle*.47),(face_width*.786,face_width*.50,muzzle*.52)),
    ]
    detail=[]
    beak_width=face_width*(.91 if duckbill else .62)
    detail.append((ellipsoid("keratinous beak",(0,beak[1]-.016,beak[2]-.038),
                             (beak_width,.044 if duckbill else .038,.073 if duckbill else .046)),(.17,.132,.078)))
    for side in (-1,1):
        x=side*face_width*.939
        detail.extend([
            (ellipsoid("iris",(x,eye-.008,head+.053),(.012,.019,.024)),(.51,.288,.072)),
            (ellipsoid("pupil",(x+side*.009,eye-.007,head+.057),(.007,.011,.011)),(.012,.009,.005)),
            (ellipsoid("nostril",(side*face_width*.715,eye-.047,head+muzzle*.80),(.008,.011,.019)),(.081,.058,.038)),
        ])
    if upright:
        leg_width=width*.76
        floor=-.77 if d.frames>=39 else -.83
        rear=[(hip-.047,-.089),(-.242,.083),(-.482,-.177),(floor+.054,-.096),(floor+.011,.082)]
        arm_width=min(.15,width*.838)
        fore=[(shoulder-.034,.304),(-.102,.318),(-.215,.465)]
        skeleton=Landmarks(
            [(tip[1],tip[2]),(stem[1],stem[2]),(hip-.064,-.37),(hip,-.13),(shoulder,.304),
             ((shoulder+eye)*.48,.426),(eye,head),(beak[1],beak[2])],
            leg_width,rear,arm_width,fore,walk_frames=d.frames,
            run_frames=max(22,d.frames-11) if d.frames<39 else None)
    else:
        floor=-.655 if d.ornament=="long neck" else -.765
        leg_width=width*.733
        rear=[(hip-.072,-.146),(-.362,-.076),(-.651,-.164),(floor+.012,-.005)]
        arm_width=width*.66
        fore=[(shoulder-.071,.268),(-.402,.241),(-.662,.293),(floor+.011,.413)]
        if d.ornament=="long neck":
            rear=[(hip-.07,-.146),(-.39,-.067),(-.552,-.156),(floor+.01,.013)]
            fore=[(shoulder-.066,.298),(-.44,.241),(-.555,.319),(floor+.01,.429)]
        skeleton=Profile([tip,stem,haunch,chest,skull,beak],(arm_width,0,fore),(leg_width,0,rear),(.505,.48))
    for side in (-1,1):
        hind=[(side*leg_width,y,z) for y,z in rear]
        fore_points=[(side*arm_width,y,z) for y,z in fore]
        muscle=width*.53
        heel=hind[-2]
        toes=hind[-1]
        foot = (heel[0],floor+.031,.59*heel[2]+.41*toes[2])
        ankle_width = muscle*(.39 if upright else .47)
        body.extend([
            ellipsoid("thigh",hind[0],(muscle*1.32,depth*.62,muscle*1.36)),
            tapered_sweep("hind leg",[*hind[:-1],foot],
                          [muscle,muscle*.72,muscle*.47]+([ankle_width] if upright else [])+[ankle_width],1.12),
            ellipsoid("hind foot",foot,(muscle*.65,.046,muscle*.77)),
        ])
        for f in (-1,0,1):
            x=heel[0]+f*muscle*.385
            z=toes[2]-.02*abs(f)
            root = (foot[0]+f*muscle*.247,foot[1],foot[2])
            end = (x,floor+.025,z+.013)
            middle = tuple((a+b)*.5 for a,b in zip(root,end))
            body.append(tapered_sweep("hind toe",[root,middle,end],[muscle*.27,muscle*.22,.014],.87))
            detail.append((ellipsoid("hind hoof",(x,floor+.025,z+.016),(muscle*.16,.018,.022)),(.18,.137,.09)))
        arm=width*(.48 if not upright or d.ornament=="robust arms" else .32)
        body.append(tapered_sweep("forelimb",fore_points,[arm,arm*.72,arm*.5]+([arm*.4] if not upright else []),1))
        wrist=fore_points[-1]
        if not upright:
            body.append(ellipsoid("fore foot",wrist,(arm*.7,.038,arm*.80)))
        for i in (-1,0,1):
            root=(wrist[0]+arm*.39*i,wrist[1]+.021,wrist[2]-.032)
            point=(root[0]+i*arm*.24,root[1]-.023,root[2]+.068-.015*abs(i))
            detail.append((tube("manual digit",root,tuple((x+y)/2 for x,y in zip(root,point)),point,arm*.17,.009),d.pigment))
        if d.stance=="thumb spike":
            sign=-1 if side>0 else 1
            root=(wrist[0]+sign*.037,wrist[1]+.007,wrist[2]-.026)
            detail.append((tube("thumb spike",root,(root[0]+sign*.032,root[1]+.06,root[2]+.021),
                                (root[0]+sign*.046,root[1]+.118,root[2]+.032),.028),(.36,.256,.16)))
    return skeleton,body,detail


def feature_parts(d):
    eye,head,muzzle,width=d.face
    crest=d.crest
    if crest in ("dome","high dome","flat knobs"):
        height={"dome":.104,"high dome":.126,"flat knobs":.044}[crest]
        skull=[ellipsoid("frontoparietal roof",(0,eye+.042,head+.035),(width*.89,height,.115))]
        for side in (-1,1):
            for i in range(4):
                skull.append(ellipsoid("cranial node",(side*width*.76,eye+.058,head-.054+i*.026),
                                       (.026,.027 if crest=="flat knobs" else .024,.022)))
        return skull
    if crest in ("nasal arch","raised forehead","bulbous snout","nasal wedge"):
        span={"nasal arch":.10,"raised forehead":.082,"bulbous snout":.095,"nasal wedge":.059}[crest]
        ahead=.095 if crest=="raised forehead" else muzzle*.50
        return [ellipsoid(crest,(0,eye+.021,head+ahead),(width*.74,span,muzzle*.266))]
    if crest=="rounded helmet" or crest=="tall helmet":
        h=.192 if crest=="rounded helmet" else .245
        outline=[(eye+.011,head-.095),(eye+h*.52,head-.135),(eye+h*.92,head-.075),
                 (eye+h,head+.031),(eye+h*.74,head+.123),(eye+.028,head+.178)]
        return [ridge("nasal helmet",outline,width*1.22)]
    if crest=="short spike" or crest=="paddle crest":
        thick=.051 if crest=="short spike" else .097
        reach=.137 if crest=="short spike" else .25
        return [tube(crest,(0,eye+.054,head+.101),(0,eye+.14,head-.016),
                     (0,eye+.132,head-reach),thick,thick*.22)]
    return []


def back_profile(d):
    _,depth,hip,_=d.build
    h=hip+depth
    if d.ornament=="dorsal sail":
        return ridge("dorsal sail",[(h-.14,-.514),(h+.062,-.373),(h+.198,-.198),
                    (h+.269,-.035),(h+.273,.114),(h+.22,.197),(h+.081,.3),
                    (h-.119,.34)],.061)
    if d.ornament=="raised back":
        return ridge("high dorsal profile",[(h-.093,-.43),(h+.011,-.302),(h+.096,-.145),
                     (h+.133,.003),(h+.11,.133),(h+.059,.244),(h-.104,.3)],.102)
    return None


def add_filaments(d):
    width,depth,hip,shoulder=d.build
    fibers=[]
    for i in range(16):
        forward=.254-.039*i
        fraction=(forward-.055)/.437
        up=(hip+shoulder)/2+depth*math.sqrt(max(.05,1-fraction*fraction))
        for s in (-1,0,1):
            root=(s*width*.345,up-abs(s)*.024,forward)
            length=.048+.03*math.sin(i*2.77+s)
            end=(root[0]+s*length*.18,root[1]+length,forward-.039)
            fibers.append(tube("integument filament",root,(root[0],root[1]+length*.6,forward-.012),end,.013,.003))
    return fibers


def build(slug,d):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps=24
    bpy.context.scene.frame_end=70
    material=material_for_model()
    skeleton,body,details=put_together(d)
    back=back_profile(d)
    if back:
        body.append(back)
    crest_color=tuple(v*.76+a for v,a in zip(d.pigment,(.17,.081,.046)))
    details.extend((obj,crest_color) for obj in feature_parts(d))
    if d.ornament=="filaments":
        details.extend((obj,crest_color) for obj in add_filaments(d))

    skin=joined(body)
    skin.data.remesh_voxel_size=.010
    bpy.ops.object.voxel_remesh()
    relax=skin.modifiers.new("Surface relaxation","SMOOTH")
    relax.factor=.84
    relax.iterations=7
    bpy.ops.object.modifier_apply(modifier=relax.name)

    def coat(point):
        belly=1-smooth(max(0,min(1,(point.z+.38)/.29)))
        bars=.92+.17*math.sin(-point.y*42+point.x*11+noise.noise(point*8)*2)
        return mineral_color(tuple(a*bars+b*belly for a,b in zip(d.pigment,(.10,.076,.045))),point)

    tint(skin,material,coat)
    for obj,color in details:
        tint(obj,material,lambda p,color=color: mineral_color(color,p))
    mesh=joined([skin,*[obj for obj,_ in details]])
    mesh.name=slug

    def rigid_head(point):
        up,forward,_,_=d.face
        forward_weight=(-point.y-forward+.062)/.088
        height_weight=(point.z-up+.212)/.061
        return "head",smooth(max(0,min(1,forward_weight,height_weight)))

    if d.stance=="biped":
        rig=build_rig(mesh,segments_for(skeleton),spread=.006,rigid_region=rigid_head)
        animate_biped(rig,skeleton)
    else:
        segments,legs=anatomy(skeleton)
        rig=build_rig(mesh,segments,spread=.0075,rigid_region=rigid_head)
        animate_quadruped(rig,legs,skeleton)
    bpy.ops.export_scene.gltf(filepath=str(OUTPUT/f"{slug}-atlas.glb"),
                              export_format="GLB",export_animation_mode="NLA_TRACKS")


if __name__=="__main__":
    trailing=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("genera",nargs="*")
    for slug in parser.parse_args(trailing).genera or DESIGNS:
        if slug not in DESIGNS:
            parser.error(f"unknown ornithischian {slug!r}")
        build(slug,DESIGNS[slug])
