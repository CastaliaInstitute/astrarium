import {canteenGeometry,canteenSpot,hillRank,sectionHeight,sectionGrade,soilSection,bankRoots} from './earthworks.js'
import {recoilDistance,ridgeSmoke,ridgeGuns,westernGuns,limberAxle,waterRoute,ridgeWagonOffset} from './chronology.js'
import {makeGuidon} from './guidon.js'
import {buildMcClean} from './mcclean.js'
import {copseFloor,groveFloor,ridgeWall} from './landscape.js'
import {brian,brianBarn,brianFarm,brianGrove} from './brian.js'
import {fieldRails,wallEast,emmitsburgFences,roadMeadow,roadRoutes,roadMarch,roadOffset} from './parcels.js'
import {splitInstances} from './visibility.js'
import {yorkRoutes,streetImpressions,crossings,streetPath,streetClock,residentRoute,carry,pail,dayDress,dressShapes,fitSkirt,skirtMaterial,swingSkirt} from './residents.js'
import {awningClock,awningFinish,awningPanel,buildTown} from './town.js'
import {hitch,traceSegments,wheelSink,traceTeam,seatCarriage,carriageRadius,carriageTracks,legs,period,hoofPath,travel,roll,wagonRim,wagonSpoke,wagonHub,wheelRadius} from './draft.js'
import {bedrollBands,bedroll,wearWool,woolPieces,fitCoat,moveCoat,hangingWool,garment,flexibleWool,fit,articulate} from './garment.js'
import {attention,nearbyReports,arms,pairGlance,carryFrame} from './posture.js'
import {backgroundScene,firePulse} from './distance.js'
import {trunkShape,pathDistance,patch,landscape,regionalWoods,siteYaw,siteHeight,summitGrowth} from './landscape.js'
import {buildLeister,buildBarn} from './leister.js'
import {plantedStance,sampleStride,plantedFoot,wallContacts,approachClock,shoulderMotion} from './stride.js'
import {createHorse,rigGeometry,harnessBand} from './horse.js'
import {billow,bowSpacing,surfaces} from './surfaces.js'
import {handMaterial,handSurface,carryFit,shoulderArm,relaxedHand,coatFront,bootUpper,slungArm,armMaterial,eyeMaterial,standingCollar,fieldCoat,groomedHair,neckGeometry,fieldFaces,brassReflection,reflectedDay,eyelids,scalp,facialMotion,headwear,shoulderStraps,complexion,readPeople,tailor,whiskers,wardrobe,blanketGeometry,feltBrim,simplify,soleGeometry,packSurface,packGeometry,contactMaterial} from './people.js'
import {westernSlope,ascentRoutes} from './summit.js'
import {crowns,blade,fern,sapling,twigFan,litter,woodHerb,woodGrass,woodLeaf,culm,leaves,sprays,meadow,sway} from './foliage.js'
import * as T from '../vendor/three.module.js'

// Batch repeated parts by shape so the number of figures doesn't dictate draw calls.
const actorMeshes={}
const contact=contactMaterial()
const shapes = {
  canteen:canteenGeometry(),awning:awningPanel(),
  lace:new T.TubeGeometry(new T.QuadraticBezierCurve3(
    new T.Vector3(-.023,0,-.009),new T.Vector3(0,0,.011),new T.Vector3(.023,0,-.009)
  ),8,.0018,5,false),
  bedrollBands:bedrollBands(),bedroll:bedroll(),bootUpper:bootUpper(),carriedArm:slungArm(true,true),globe:new T.SphereGeometry(.5,24,16),neck:neckGeometry(),eyelid:eyelids(),...dressShapes(),blanket:blanketGeometry(),brim:feltBrim(),sole:soleGeometry(), pack:packGeometry(), contact:new T.PlaneGeometry().rotateX(-Math.PI/2),
  trouser:tailor([
    [-.5,.01,.01],[-.5,.41,.4],[-.46,.48,.44],[-.43,.45,.4],[-.4,.47,.43],
    [-.34,.42,.42],[-.22,.435,.45],[-.13,.42,.4],[-.08,.44,.47,.02],
    [-.04,.47,.48,.03],[0,.44,.49,.02],[.1,.46,.48],[.31,.5,.52],[.5,.48,.49],[.5,.01,.01]
  ]),
  tunic:fieldCoat(),
  collar:standingCollar(),
  waistBelt:tailor([
    [-.034,.215,.169],[-.033,.223,.175],[-.03,.226,.179],
    [-.026,.224,.177],[-.022,.225,.178],[.021,.225,.178],
    [.026,.224,.177],[.03,.226,.179],[.033,.222,.175],[.034,.211,.168]
  ],.04),
  cuff:tailor([
    [.009,0,0],[-.004,.029,.035],[-.009,.039,.043],[-.01,.05,.053],
    [-.008,.055,.058],[.002,.056,.059],[.037,.061,.063],[.042,.058,.061]
  ],.09),
  sleeve:garment('sleeve'),walkingLeg:garment('walkingLeg'),
  ...headwear(),
  limb:new T.CylinderGeometry(.193,.54,1,9),
  blade,verge:blade,fern,sapling,litter,woodHerb,woodGrass,culm,...crowns,
  limberBoard:new T.BoxGeometry(),limberLid:new T.BoxGeometry(),limberIron:new T.BoxGeometry(),
  limberHandle:new T.TorusGeometry(.076,.011,8,24,Math.PI),
  draftCollar:harnessBand(true),girth:harnessBand(false),
  wagonAxle:new T.BoxGeometry(),shaft:new T.BoxGeometry(),trace:new T.BoxGeometry(),block:new T.BoxGeometry(), oval:new T.SphereGeometry(.5,12,9),
  pailWater:new T.CylinderGeometry(.14,.14,.004,32),
  leaf:new T.DodecahedronGeometry(.5), pole:new T.CylinderGeometry(.45,.5,1,10),
  spoke:wagonSpoke(),hub:wagonHub(),
  hoop:new T.CylinderGeometry(.085,.086,.026,32,1,true).rotateZ(Math.PI/2),
  nut:new T.CylinderGeometry(.053,.058,.047,6).rotateZ(Math.PI/2),
  tire:wagonRim(true),felloe:wagonRim(false),
  wheel:new T.TorusGeometry(.46,.04,6,22)
}
// Closed scenic casting. Shade the relief and mottled patina in object
// space so the finish stays attached across viewpoints and time changes.
function ridgeCasting(){
  const rings=[
    [0,-.97],[.039,-.966],[.054,-.942],[.058,-.919],[.049,-.89],
    [.044,-.873],[.078,-.862],[.123,-.836],[.157,-.79],[.164,-.759],
    [.178,-.753,1.26],[.181,-.742,1.31],[.181,-.712],[.172,-.703,.72],
    [.164,-.7,.62],[.145,-.215],[.15,-.203,1.14],[.15,-.189],[.14,-.183,.71],
    [.109,.714],[.106,.754],[.112,.838],[.134,.921],[.135,.945,1.28],
    [.131,.954],[.126,.96],[.125,.98],[.119,.99,1.3],[.087,.99,.85],
    [.078,.988,.18],[.07,.982,.045],[0,.982,.03]
  ]
  const g=new T.LatheGeometry(rings.map(([r,h])=>new T.Vector2(r,h)),72)
  const pos=g.attributes.position,colors=[]
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const patch=Math.sin(38*x+21*y)*Math.sin(47*z-19*y)+.44*Math.cos(115*(x+y+z))
    const oxide=T.MathUtils.smoothstep(patch,-.3,1.35)
    const gain=(rings[i%rings.length][2]??1)*(.94+.06*Math.sin(238*y+68*z))
    colors.push(gain*(1-.54*oxide),gain*(1+.17*oxide),gain*(1+.76*oxide))
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}
// A flattened leather section with rounded edges follows the cheek and
// poll. Mirror the path itself so both sides keep outward normals.
function bridleLeather(points,axis,wrap=false){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
  const g=new T.TubeGeometry(curve,48,1,12)
  const p=g.attributes.position
  for(let i=0;i<=48;i++){
    const t=i/48,center=curve.getPointAt(t),along=curve.getTangentAt(t)
    const across=new T.Vector3().crossVectors(along,axis).normalize()
    const out=new T.Vector3().crossVectors(across,along)
    for(let j=0;j<=12;j++){
      const a=j*Math.PI/6
      const v=center.clone().addScaledVector(out,(wrap?.018:.005)*Math.cos(a))
        .addScaledVector(across,-(wrap?.005:.018)*Math.sin(a))
      p.setXYZ(i*13+j,v.x,v.y,v.z)
    }
  }
  g.computeVertexNormals()
  return g
}
// A folded strap runs through the trace ring and cradles the shaft.
shapes.shaftLoop=bridleLeather([[0,.138,.035],[-.026,.084,.01],
  [-.044,.017,0],[-.04,-.027,0],[0,-.041,0],[.04,-.027,0],
  [.044,.017,0],[.026,.084,.01],[0,.138,.035]],new T.Vector3(0,0,1),true)
for(const side of [-1,1]){
  shapes['tug'+side]=bridleLeather([[.347,1.182,-.08],[.378,1.174,.065],
    [.43,1.16,.29],[.396,1.186,.435],[.339,1.216,.554]].map(([x,y,z])=>[x*side,y,z]),
    new T.Vector3(side,0,0))
  shapes['cheek'+side]=bridleLeather([[.122,1.846,1.428],[.111,1.873,1.38],
    [.125,1.918,1.272],[.17,1.966,1.137],[.16,2.03,1.017]]
    .map(([x,y,z])=>[side*x,y,z]),new T.Vector3(side,0,0))
}
shapes.crownStrap=bridleLeather([[0,1.765,1.077],[-.105,1.795,1.039],[-.151,1.858,1.009],[-.16,2.029,1.017],
  [-.139,2.122,1.027],[-.087,2.159,.991],[0,2.17,.982],
  [.087,2.159,.991],[.139,2.122,1.027],[.16,2.029,1.017],[.151,1.858,1.009],[.105,1.795,1.039],[0,1.765,1.077]],
  new T.Vector3(0,0,1),true)
shapes.strapStud=new T.SphereGeometry(1,16,10)
shapes.ridgeProfile=ridgeCasting()
// A beveled iron shoe closes the trail. The bottom turns up toward the
// tip so it rests on the same plane as the tires in the level display.
const shoe=new T.Shape()
shoe.moveTo(-.113,-.127)
shoe.lineTo(.104,-.127)
shoe.lineTo(.104,-.024)
shoe.lineTo(.064,.033)
shoe.lineTo(-.071,.033)
shoe.lineTo(-.113,-.113)
shoe.closePath()
shapes.trailShoe=new T.ExtrudeGeometry(shoe,{depth:.384,bevelSize:.004,
  bevelThickness:.004,bevelSegments:3}).translate(0,0,-.192).rotateX(Math.PI/2).rotateZ(Math.PI/2)
shapes.carriagePin=new T.CylinderGeometry(.057,.057,1,32).rotateZ(Math.PI/2)
shapes.carriageBand=new T.TorusGeometry(.061,.009,8,32,Math.PI).rotateY(Math.PI/2)
for(let i=0;i<4;i++)shapes['bole'+i]=trunkShape(i)
shapes.longArm=shoulderArm(shapes.tunic)
shapes.placket=coatFront(shapes.tunic)
shapes.coatButton=new T.LatheGeometry([
  [0,-.003],[.009,-.003],[.011,-.001],[.011,.001],[.01,.0025],
  [.009,.002],[.008,.003],[.004,.004],[0,.0045]
].map(p=>new T.Vector2(...p)),20).rotateX(Math.PI/2)
// Shade the turned edge where the sleeve opens around the wrist.
const lining=shapes.cuff.attributes.color
const ringSize=lining.count/8
for(let i=0;i<4*ringSize;i++){
  const shade=[.055,.12,.23,.58][Math.floor(i/ringSize)]
  lining.setXYZ(i,shade,shade,shade)
}
shapes.stepShade=shapes.groundShade=shapes.contact
shapes.shirt=shapes.tunic
shapes.straps=shoulderStraps(shapes.tunic)
shapes.knapsack=shapes.pack
const retaining=new T.BoxGeometry()
const leatherPoint=retaining.attributes.position.clone()
for(let i=0;i<leatherPoint.count;i++)
  leatherPoint.setXYZ(i,36*leatherPoint.getX(i),337*leatherPoint.getY(i),.5-leatherPoint.getZ(i))
retaining.setAttribute('leatherPoint',leatherPoint)
shapes.retaining=retaining
shapes.lead=new T.CylinderGeometry(.5,.5,1,7)
const distant={},levels=[],sections=[]
let eyes,finishes,crowdDetail,guidon,bearer,colors,colorBearer
export async function loadPeople(){
  const [data,materials,clothes]=await Promise.all([readPeople(),surfaces(shapes),wardrobe()])
  finishes={...materials,...clothes,globe:eyeMaterial(),pack:clothes.leather,sole:clothes.leather}
  guidon=makeGuidon()
  colors=makeGuidon(true)
  Object.assign(finishes,guidon.materials,colors.materials)
  finishes.awning=awningFinish(clothes.fabric)
  finishes.canteen=new T.MeshStandardMaterial({metalness:.68,roughness:.49,vertexColors:true})
  finishes.canteen.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 tin;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n tin=position;')
    shader.fragmentShader='varying vec3 tin;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 mm=tin*1000.;
      vec3 q=fract(floor(mm*2.)*.1031);
      q+=dot(q,q.yzx+33.33);
      float grain=fract((q.x+q.y)*q.z)-.5;
      float closeTin=1.-smoothstep(.42,1.8,length(fwidth(mm)));
      float ring=length(mm.xy);
      float pressed=sin(3.7*ring+.21*sin(mm.x));
      float tarnish=sin(mm.x*.73+sin(mm.y*.33))*cos(mm.y*.47+mm.z);
      float stain=smoothstep(62.,92.,ring)*(1.-smoothstep(93.,98.,mm.y));
      diffuseColor.rgb*=1.+closeTin*(.27*grain+.045*pressed)+.052*tarnish;
      diffuseColor.rgb*=1.-vec3(.18,.23,.27)*stain*(.8+.55*tarnish);
    `)
    brassReflection(shader,'true')
  }
  finishes.ridgeProfile=new T.MeshStandardMaterial({metalness:.67,roughness:.46,vertexColors:true})
  finishes.carriagePin=new T.MeshStandardMaterial({metalness:.55,roughness:.49})
  finishes.carriagePin.onBeforeCompile=shader=>brassReflection(shader,'true')
  finishes.pailWater=new T.MeshStandardMaterial({color:0xadc2bf,roughness:.21,metalness:.07})
  finishes.limberBoard=materials.clapboard
  finishes.limberLid=new T.MeshStandardMaterial({metalness:.58,roughness:.52})
  finishes.limberLid.onBeforeCompile=shader=>brassReflection(shader,'true')
  finishes.trailShoe=finishes.limberIron=finishes.limberHandle=new T.MeshStandardMaterial({metalness:.42,roughness:.62})
  finishes.carriageBand=new T.MeshStandardMaterial({metalness:.42,roughness:.61})
  finishes.ridgeProfile.onBeforeCompile=shader=>brassReflection(shader,'true')
  finishes.bootUpper=clothes.leather.clone()
  finishes.bootUpper.vertexColors=true
  finishes.knapsack=packSurface(clothes.leather)
  finishes.retaining=finishes.bedrollBands=finishes.straps
  finishes.waistBelt=clothes.leather
  finishes.collar=finishes.placket=clothes.fabric
  finishes.carriedArm=finishes.longArm=armMaterial()
  finishes.wagonAxle=finishes.shaft=materials.planks
  finishes.cheek1=finishes["cheek-1"]=finishes.crownStrap=clothes.leather
  finishes.draftCollar=finishes.girth=clothes.leather.clone()
  finishes.draftCollar.vertexColors=true
  finishes.shaftLoop=finishes.tug1=finishes['tug-1']=finishes.trace=clothes.leather
  shapes.capButton=shapes.coatButton
  shapes.buttonStud=shapes.oval
  shapes.buckle=shapes.block
  finishes.strapStud=finishes.capButton=finishes.coatButton=finishes.buttonStud=finishes.buckle=new T.MeshStandardMaterial({roughness:.39,metalness:.61})
  finishes.buckle.onBeforeCompile=shader=>brassReflection(shader,'true')
  finishes.skirt=skirtMaterial(clothes.fabric)
  finishes.shirt=finishes.tunic=wearWool(hangingWool(clothes.fabric))
  finishes.sleeve=finishes.walkingLeg=wearWool(flexibleWool(clothes.fabric))
  const plain=clothes.fabric.clone()
  plain.onBeforeCompile=clothes.fabric.onBeforeCompile
  finishes.trouser=finishes.cuff=wearWool(plain)
  shapes.horse=rigGeometry(shapes.horse)
  // Widen the narrow scan boundary at the wrist. Preserve the measured
  // fingers and the grip, which start farther down the hand.
  for(const hand of [data.shapes.leftHand,data.shapes.rightHand]){
    const p=hand.attributes.position
    for(let i=0;i<p.count;i++){
      const w=T.MathUtils.smoothstep(p.getY(i),-.055,.004)
      p.setX(i,p.getX(i)*(1+.24*w))
      p.setZ(i,p.getZ(i)*(1+.43*w))
    }
    hand.computeVertexNormals()
  }
  Object.assign(shapes,data.shapes)
  for(const [name,shape] of Object.entries(data.shapes)){
    distant[name]=simplify(shape,name.startsWith('face')?.019:.015)
  }
  // Close the leading hand around the line. Curl the fingers past the
  // knuckles and bring the thumb back over them.
  handSurface(shapes.leftHand,1)
  handSurface(shapes.rightHand,-1)
  handSurface(distant.leftHand,1)
  handSurface(distant.rightHand,-1)
  finishes.leftHand=finishes.rightHand=finishes.grip=handMaterial()
  shapes.grip=shapes.leftHand.clone()
  const grip=shapes.grip.attributes.position
  for(let i=0;i<grip.count;i++){
    const x=grip.getX(i),y=grip.getY(i),z=grip.getZ(i)
    const thumb=T.MathUtils.smoothstep(z,.04,.068)
    const arc=Math.max(0,-y-.081)/.031
    const wrap=.031+x*.42
    if(arc>0){
      grip.setX(i,T.MathUtils.lerp(wrap*Math.cos(arc)-.031,x-.038,thumb))
      grip.setY(i,T.MathUtils.lerp(-.081-wrap*Math.sin(arc),y+.028,thumb))
    }
    grip.setZ(i,z*(1-.53*thumb))
  }
  shapes.grip.computeVertexNormals()
  relaxedHand(shapes.leftHand,1)
  relaxedHand(shapes.rightHand,-1)
  eyes=data.eyes
  for(let i=0;i<eyes.length;i++)facialMotion(shapes['face'+i])
  for(const i of fieldFaces){
    const cap=scalp(shapes['face'+i],i%3)
    shapes['hairBase'+i]=cap
    shapes['scalp'+i]=groomedHair(cap,i)
    distant['scalp'+i]=simplify(cap,.014)
    for(const cut of ['full','side','moustache']){
      const key='beard'+(cut==='full'?'':cut)+i
      shapes[key]=whiskers(shapes['face'+i],false,cut)
      distant[key]=whiskers(shapes['face'+i],true,cut)
    }
  }
  crowdDetail={shapes:{...shapes,straps:shoulderStraps()},eyes,wool:clothes.fabric.normalMap,leather:clothes.leather.normalMap}
  for(let i=0;i<eyes.length;i++){
    const face=shapes['face'+i]
    shapes['brow'+i]=whiskers(face,false,'brow')
    distant['brow'+i]=whiskers(face,true,'brow')
    distant['brow'+i].morphAttributes={}
  }
}
const skinSurface=complexion()
const facialHair=new T.MeshStandardMaterial({vertexColors:true,roughness:.56})
facialHair.onBeforeCompile=shader=>{
  shader.uniforms.hairDay=reflectedDay
  shader.vertexShader='attribute vec4 fiber; varying vec4 strand;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>',`
      #include <begin_vertex>
      strand=vec4(normalize(mat3(modelViewMatrix*instanceMatrix)*fiber.xyz),fiber.w);
    `)
  shader.fragmentShader='uniform float hairDay; varying vec4 strand;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 view=normalize(vViewPosition),tangentHair=normalize(strand.xyz);
    vec3 sky=inverseTransformDirection(normal,viewMatrix);
    float edge=1.-abs(dot(normal,view));
    // The brightest reflection lies across the strand. Bend the reflected
    // sky direction as the combed hair curves down over the upper lip.
    vec3 fiberRay=inverseTransformDirection(view-2.*dot(view,tangentHair)*tangentHair,viewMatrix);
    float sheen=smoothstep(.05,.86,fiberRay.y)*(.18+.82*strand.w);
    outgoingLight+=hairDay*vec3(.022,.021,.019)*((.22+.5*edge)*smoothstep(-.55,.84,sky.y)+1.55*sheen);
    #include <opaque_fragment>
  `)
}
const detailed=new T.MeshStandardMaterial({roughness:.81,vertexColors:true})
const material = new T.MeshStandardMaterial({roughness:1})
export const field = new T.Group()
let height,background
let batches, seed
function random(){
  seed = (Math.imul(seed,1664525)+1013904223)>>>0
  return seed/4294967296
}
function part(shape,color,x,y,z,w,h,d,rx=0,ry=0,rz=0,order='XYZ'){
  const matrix = new T.Matrix4().compose(new T.Vector3(x,y,z),
    new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,order)),new T.Vector3(w,h,d))
  ;(batches[shape] ??= []).push([matrix,new T.Color(color)])
}
// Split only stationary ground cover. Animated actors address their parts
// by index and must stay in their original batches.
function groundPatches(key,parts,target){
  const cells=new Map()
  for(const entry of parts){
    const e=entry[0].elements
    const span=key==='verge'?52:12
    const id=Math.floor(e[12]/span)+100*Math.floor(e[14]/span)
    if(!cells.has(id)) cells.set(id,[])
    cells.get(id).push(entry)
  }
  for(const cell of cells.values()){
    const mesh=new T.InstancedMesh(shapes[key],['woodHerb','litter'].includes(key)?woodLeaf:meadow,cell.length)
    mesh.name=key
    mesh.castShadow=key==='sapling'
    mesh.receiveShadow=true
    cell.forEach(([matrix,color],i)=>{
      mesh.setMatrixAt(i,matrix)
      mesh.setColorAt(i,color)
    })
    mesh.computeBoundingSphere()
    mesh.boundingSphere.radius+=.16 // gust displacement
    target.add(mesh)
  }
}
function flush(target=field){
  for(const [key,parts] of Object.entries(batches)){
    let surface=material
    if(key==='contact' || key==='groundShade' || key==='stepShade') surface=contact
    else if(key==='neck' || key.startsWith('face')) surface=skinSurface
    else if(key.startsWith('beard') || key.startsWith('brow'))surface=facialHair
    else if(key==='limb' || key.startsWith('bole')) surface=finishes.bark
    else if(finishes[key]) surface=finishes[key]
    else if(key.startsWith('branch')) surface=leaves
    else if(key.startsWith('spray')) surface=sprays
    else if(['blade','fern','culm','litter','verge','sapling','woodHerb','woodGrass'].includes(key)){
      groundPatches(key,parts,target)
      continue
    }
    else if(shapes[key].attributes.color) surface=/^(horse|face|scalp|eyelid|beard|grip|leftHand|rightHand)/.test(key)?detailed:finishes.fabric
    const mesh = new T.InstancedMesh(shapes[key],surface,parts.length)
    if(key==='globe' || key==='trouser' || key==='cuff'){
      mesh.geometry=shapes[key].clone()
      if(key==='globe'){
        mesh.geometry.setAttribute('lidFrame',new T.InstancedBufferAttribute(new Float32Array(parts.length*4),4))
        mesh.geometry.setAttribute('lidAcross',new T.InstancedBufferAttribute(new Float32Array(parts.length*3),3))
      }
      mesh.addEventListener('dispose',()=>mesh.geometry.dispose())
    }
    if(key==='longArm'){
      parts.forEach((part,i)=>mesh.setMorphAt(i,{morphTargetInfluences:part.weights}))
      mesh.morphTexture.needsUpdate=true
    }
    if(key==='skirt') fitSkirt(mesh)
    if(key==='tunic' || key==='shirt') fitCoat(mesh)
    if(key==='lead') mesh.frustumCulled=false
    if(shapes[key].userData.pivot!==undefined) fit(mesh)
    if(woolPieces[key]){
      const tailoring=new T.InstancedBufferAttribute(new Float32Array(parts.length*3),3)
      parts.forEach((part,i)=>tailoring.setXYZ(i,part.phase,woolPieces[key],i%2))
      mesh.geometry.setAttribute('tailoring',tailoring)
    }
    mesh.name=key
    if(target===field) actorMeshes[key]=mesh
    parts.forEach(([matrix,color],i)=>{
      mesh.setMatrixAt(i,matrix)
      mesh.setColorAt(i,color)
    })
    if(vehicle && ['draftCollar','girth','tug1','tug-1','shaftLoop','wagonAxle','canvas','bow','coverTie','bedroll','cargoBand','crateHandle','lashing','wheel','tire','hub','hoop','spoke','nut','felloe','pole','block','planks','oval'].includes(key)) mesh.frustumCulled=false
    mesh.castShadow=surface!==contact && key!=='shopGlass'
    mesh.receiveShadow=true
    if(target===field && distant[key]){
      const near=new T.InstancedMesh(shapes[key],surface,parts.length)
      const far=new T.InstancedMesh(distant[key],surface,parts.length)
      if(shapes[key].morphAttributes.position){
        mesh.expressions=parts.map(()=>({morphTargetInfluences:Array(shapes[key].morphAttributes.position.length).fill(0)}))
        // Allocate the whole buffer before distance culling changes count.
        near.setMorphAt(0,mesh.expressions[0])
      }
      near.name=key+"Near"
      far.name=key+"Far"
      for(const batch of [near,far]){
        batch.frustumCulled=false
        batch.castShadow=batch.receiveShadow=true
        field.add(batch)
      }
      levels.push({source:mesh,near,far})
    }else{
      target.add(mesh)
      if(target===field && mesh.count>=48){
        const size={oval:384,sleeve:48,walkingLeg:48,tunic:24}[key]
        if(size) sections.push(splitInstances(mesh,size,key==='oval'?0:.7))
      }
    }
  }
}
const viewPosition=new T.Vector3(),partPosition=new T.Vector3()
const orientation=new T.Matrix4(),tint=new T.Color()
export function updateDetail(camera){
  field.updateWorldMatrix(true,false)
  field.worldToLocal(viewPosition.copy(camera.position))
  background.selectDetail(viewPosition)
  for(const update of sections) update()
  for(const {source,near,far} of levels){
    near.count=far.count=0
    for(let i=0;i<source.count;i++){
      source.getMatrixAt(i,orientation)
      const d=partPosition.setFromMatrixPosition(orientation).distanceToSquared(viewPosition)
      const batch=d<64?near:far
      source.getColorAt(i,tint)
      batch.setColorAt(batch.count,tint)
      if(batch===near && source.expressions) near.setMorphAt(batch.count,source.expressions[i])
      batch.setMatrixAt(batch.count++,orientation)
    }
    for(const batch of [near,far]){
      batch.instanceMatrix.needsUpdate=true
      if(batch.morphTexture) batch.morphTexture.needsUpdate=true
      if(batch.instanceColor) batch.instanceColor.needsUpdate=true
      batch.visible=batch.count>0
    }
  }
}
const actors=[]
function person(x,z,union,f=union?-1:1,walking=false,handler=false,resident=false,aside=0,wardrobeIndex,bend=0,withdraw=false,standard=false,held=false,gunner=false,roster=actors){
  const y=height(x,z)
  const outfit=wardrobeIndex??(resident?[0,2,5,6,9,12].indexOf(roster.length):-1)
  const dress=outfit>=0
  const driver=gunner==='driver'
  const carrying=outfit===0 || outfit===3 || gunner==='water'
  const coat=dress?[0x5b676e,0x6c3942,0x625845,0x3c5c55,0x705072,0x415372][outfit]:
    resident?[0xb6a689,0x614d39,0x39414a,0x837860][Math.floor(random()*4)]:
    handler?0xd4c29d:union?[0x213451,0x253952,0x1f2b42][Math.floor(random()*3)]:
    random()<.5?0x786e5e:0x88847c
  // Vary cloth fading without consuming the shared placement random stream.
  const dye=Math.floor(4*((.618034*roster.length+.37)%1))
  const trousers=resident || handler?0x574e44:
    union?[0x546c87,0x627893,0x72869b,0x5d7288][dye]:
      [0x574e44,0x675e52,0x544f4a,0x73695a][dye]
  const skin=[0xad7250,0xd39b75,0xc38c6d,0x915839][Math.floor(random()*4)]
  const hair=[0x422e25,0x201914,0x825239,0xafa598][Math.floor(random()*4)]
  const scale=(dress?.88:.92)+random()*(dress?.092:.14)
  const turn=(random()-.5)*(walking && !withdraw?0:aside?.13:.89)+(f<0?Math.PI:0)+aside
  const width=(dress?.84:.91)+random()*.14
  const body=new T.Matrix4().makeTranslation(x,y,z)
    .multiply(new T.Matrix4().makeRotationY(turn))
    .multiply(new T.Matrix4().makeScale(width,scale,1))
  const phase=random()*6
  const style=resident?5:handler?3:(roster.length+3*Math.floor(roster.length/8))%7
  const packed=!gunner && !resident && !handler && (style===0 || style===3 || style===5 || style===6)
  const rolled=!gunner && (style===1 || style===4)
  const actor={union,width,held,weapon:[],carrying,bucket:[],dress,skirt:[],handler:handler || driver,phase,style,packed,body,head:[],chest:[],lids:[],gaze:[],walking,x,z,scale,
    steps:union?11:15,length:.423+.009*Math.sin(phase*1.37),
    duration:.486+.024*Math.cos(phase),
    delay:phase*.063+(union?Math.max(0,7.6-z)*.15:Math.max(0,-23-z)*.31),
    feet:[]}
  if(bend)Object.assign(actor,{bend,rest:body.clone()})
  if(resident){
    actor.length=dress?.341:.399
    actor.duration=.47+.035*Math.cos(phase)
    actor.steps=21
    actor.delay=phase*.29+Math.floor(roster.length/4)*.38
  }
  if(handler){
    actor.steps=36
    actor.duration=actor.length/travel(1)
    actor.delay=-actor.duration*.5
  }
  for(const side of [-1,1]){
    for(const limb of ['upper','lower','hand']) actor[limb+side]=[]
    if(!walking && !bend) continue
    actor.feet.push({side,x:x+side*.106*width,forward:0})
    for(const limb of ['thigh','shin','boot']) actor[limb+side]=[]
  }
  if(standard){
    if(union)bearer=actor
    else colorBearer=actor
    actor.standard=union?guidon:colors
    field.add(actor.standard.group)
  }
  roster.push(actor)
  function wear(group,shape,color,...args){
    part(shape,color,...args)
    const list=batches[shape]
    if(woolPieces[shape]) list.at(-1).phase=phase
    const m=list.at(-1)[0]
    if(group) actor[group].push({shape,index:list.length-1,local:m.clone()})
    m.premultiply(body)
  }
  function cloth(upper,lower,key,color,x,y){
    wear(upper,key,color,x,y+shapes[key].userData.pivot,0,1,1,1)
    actor[lower].push({shape:key,index:batches[key].length-1,bend:true})
  }
  // Keep the wardrobe stream aligned when previously stationary figures
  // begin moving in the next interval.
  const stance=walking && !withdraw?0:.065+random()*.16
  if(withdraw){
    actor.steps=24
    actor.duration=.38+.016*Math.cos(phase)
    const duration=1.15+.055*phase
    actor.pivotStep={width,stance,yaw:turn>Math.PI?turn-2*Math.PI:turn,
      start:.045+.073*phase,duration,handed:turn>Math.PI?1:-1}
    actor.delay=actor.pivotStep.start+duration
    actor.approach=true
  }
  for(const side of [-1,1]){
    const leg=side*.092
    const shin=walking || bend?'shin'+side:null
    if(walking || bend){
      cloth('thigh'+side,shin,'walkingLeg',trousers,bend?leg*1.15:leg,.92)
    }else wear(null,'trouser',trousers,leg,.51,-side*stance*.41,.195,.84,.204,side*stance,0,side*.035)
    const boot=walking?'boot'+side:null
    const bx=leg*1.15,bz=walking?0:-side*stance*.84
    // Stationary shoes follow the local terrain plane, including cross-slope.
    // Walking shoes inherit ankle rotation and elevation from the gait solver.
    const restZ=withdraw?-side*stance*.84:bz
    const base=new T.Vector3(bx,0,restZ).applyMatrix4(body)
    const sx=(height(base.x+.06,base.z)-height(base.x-.06,base.z))/.12
    const sz=(height(base.x,base.z+.06)-height(base.x,base.z-.06))/.12
    const heel=height(base.x,base.z)
    if(bend || withdraw)Object.assign(actor.feet[side===1?1:0],{grade:heel-y,restZ})
    const conform=new T.Matrix4().set(1,0,0,0, sx,1,sz,heel-base.y-base.x*sx-base.z*sz, 0,0,1,0, 0,0,0,1)
    if(withdraw){
      // Preserve the slope under each planted sole. Store the difference
      // between the standing shear and the ankle pose at the same point.
      const rest=new T.Matrix4().makeTranslation(0,0,restZ).premultiply(body).premultiply(conform)
      const pitch=-Math.atan2(height(base.x+.12*Math.sin(turn),base.z+.12*Math.cos(turn))-heel,.12)
      const start=new T.Matrix4().makeTranslation(base.x,heel+.12*scale,base.z)
        .multiply(matrix.makeRotationY(turn)).multiply(matrix.makeScale(width,scale,1))
        .multiply(matrix.makeRotationX(pitch)).multiply(matrix.makeTranslation(-bx,-.12,0))
      actor.feet[side>0?1:0].soleDelta=rest.elements.map((v,i)=>v-start.elements[i])
    }
    function shoe(shape,color,...args){
      wear(boot,shape,color,...args)
      if(!walking) batches[shape].at(-1)[0].premultiply(conform)
    }
    shoe('sole',0x221e1b,bx,.003,bz,1,1,1,0,.1*side)
    const leather=[0x45342a,0x372d28,0x392d24,0x48392e][dye]
    shoe('bootUpper',leather,bx,0,bz,1,1,1,0,.1*side)
    if(!walking) shoe('contact',0xffffff,bx,.008,bz+.036,.49,1,.66)
    else{
      const foot=actor.feet[side===1?1:0]
      foot.soleIndex=batches.sole.length-1
      foot.shadeIndex=batches.stepShade?.length??0
      for(let i=0;i<2;i++)part('stepShade',0xffffff,base.x,heel,base.z,1,1,1)
    }
    // Each lace lies across the sloping vamp in the rotated shoe frame.
    for(const [y,z] of [[.098,.115],[.111,.104],[.124,.093],[.137,.083]]){
      shoe('lace',0x241c16,bx+z*Math.sin(.1*side),y,bz+z*Math.cos(.1*side),
        1,1,1,0,.1*side,.045*side)
    }
    cloth('upper'+side,'lower'+side,'sleeve',coat,0,0)
    wear('lower'+side,'cuff',coat,0,-.292,0,1,1,1)
    wear('lower'+side,'buttonStud',0xb88a4a,.058*side,-.274,0,.013,.017,.016)
    wear('lower'+side,'oval',skin,0,-.284,0,.054,.067,.062)
    wear('hand'+side,held?'grip':side>0?(handler||driver||carrying||standard?'grip':'leftHand'):'rightHand',skin,0,0,0,.9,.9,.9)
    if(packed){
      for(const edge of [-1,1]){
        wear('chest','buckle',0xb18b54,side*.124,1.208+edge*.013,.158,.043,.004,.006)
        wear('chest','buckle',0x9a7848,side*.124+edge*.02,1.208,.158,.004,.029,.006)
      }
      wear('chest','buckle',0xb18b54,side*.124,1.208,.159,.004,.024,.004)
    }
  }
  if(packed) wear('chest','straps',0x544534,0,0,0,1,1,1)
  wear('chest','neck',skin,0,1.699,.006,.96,1,.97)
  if(carrying){actor.water=[];actor.bail=[];pail(wear)}
  if(dress){
    actor.skirtIndex=batches.skirt?.length??0
    dayDress(wear,coat,hair,outfit)
  }else{
    const drop=[0,.04,.082,.024,.06,.01,.07][style]
    actor.drop=drop
    actor.stance=stance
    actor.garment=handler||resident?'shirt':'tunic'
    actor.coatIndex=batches[actor.garment]?.length??0
    wear('chest',actor.garment,coat,0,1.117-drop/2,0,.474,.713+drop,.326)
    wear('chest','placket',coat,0,1.117-drop/2,0,.474,.713+drop,.326)
    if(rolled) wear('chest','blanket',style===1?0x947e60:0x78818b,0,0,0,1,1,1)
    wear('chest','waistBelt',0x362a23,0,1,0,1,1,1)
    wear('chest','buckle',0xac8045,0,1,.179,.068,.052,.018)
    wear('chest','collar',coat,0,1.463,0,1,1,1)
    if(packed){
      // Fit the whole load around the shoulder strap anchors. Reuse the
      // actor's phase so changing equipment never reseeds the formation.
      const fit=new T.Matrix4().makeTranslation(0,1.36,-.16)
        .multiply(new T.Matrix4().makeRotationZ(.074*Math.sin(phase*2.7)))
        .multiply(new T.Matrix4().makeScale(.97+.09*Math.cos(phase),
          .96+.09*Math.sin(phase),1+.14*Math.cos(phase*3.2)))
        .multiply(new T.Matrix4().makeTranslation(0,-1.36,.16))
      function load(shape,color,...args){
        wear('chest',shape,color,...args)
        const local=actor.chest.at(-1).local.premultiply(fit)
        batches[shape].at(-1)[0].multiplyMatrices(body,local)
      }
      const radius=1+.13*Math.cos(phase*2)
      const hide=[0x302c28,0x494038,0x584738,0x3b322a,0x292727,0x504435][Math.floor(phase)]
      load('knapsack',hide,0,1.23,-.212,.335,.38,.174)
      load('knapsack',new T.Color(hide).multiplyScalar(1.24),0,1.324,-.297,.333,.137,.024)
      for(const side of [-1,1]){
        const x=.106*side,y=1.213+.018*Math.sin(phase*3+side)
        load('retaining',0x443123,x,1.226,-.31,.023,.337,.013)
        // Turn the retaining straps over the flap into the blanket bands.
        const dy=style===6?.029:.06*radius-.008
        const dz=style===6?.03:.085-.061*radius
        load('block',0x31251c,x,1.392+dy/2,-.31+dz/2,.023,Math.hypot(dy,dz)+.006,.012,Math.atan2(dz,dy))
        if(style===6)load('block',0x31251c,x,1.421,-.217,.023,.011,.135)
        load('block',0x31251c,x,1.061,-.285,.023,.012,.06,.14)
        // Open brass frame with the tongue resting over the leather.
        for(const edge of [-1,1]){
          load('buckle',0xa78050,x+edge*.015,y,-.319,.005,.04,.006)
          load('buckle',0xa78050,x,y+edge*.018,-.319,.03,.005,.006)
        }
        load('buckle',0xb18b54,x,y,-.321,.004,.038,.004)
      }
      if(style!==6){
        const wool=[0x776b60,0x8c8272,0x6b7073,0x534f49,0x998570,0x64615a][Math.floor(phase)]
        for(const [shape,color] of [['bedrollBands',0x382e24],['bedroll',wool]])
          load(shape,color,0,1.386+.06*radius,-.225,radius,1,radius,0,0,Math.PI/2)
      }
    }
    for(let i=0;i<5;i++){
      const y=1.071+i*.077
      const depth=dy=>.326*shapes.placket.userData.depthAt((y+dy-1.117+drop/2)/(.713+drop))
      const pitch=Math.atan2(depth(.009)-depth(-.009),.018)
      wear('chest','coatButton',0xc99955,0,y,depth(0)+.001,1,1,1,pitch)
    }
    if(!handler && !resident && !gunner){
      wear('chest','oval',0x746651,-.147,.883,-.113,.155,.201,.121)
      if(held)wear('weapon','carriedArm',0xffffff,0,0,0,1,1,1)
      else if(!standard){
        const {rotation,offset,weights}=carryFit(.5+.5*Math.sin(phase*3),.5+.5*Math.cos(phase*2))
        wear('chest','longArm',0xffffff,offset.x,offset.y,offset.z,1,1,1,rotation.x,0,rotation.z)
        batches.longArm.at(-1).weights=weights
      }
    }
  }
  const face=dress?3+actor.skirtIndex%3:fieldFaces[Math.floor(random()*fieldFaces.length)], eye=eyes[face]
  const broad=.96+random()*.09
  if(gunner)actor.headWidth=broad
  // Use existing stable samples so opening another chapter retains the
  // same features without shifting the placement or clothing sequence.
  actor.jawShape=Math.sin(phase*7.13)
  actor.profile=Math.cos(broad*169.7+phase)
  wear('head','face'+face,skin,0,1.606,0,broad,1,1)
  wear('head','brow'+face,hair,0,1.606,0,broad,1,1)
  if(dress) wear('head','oval',hair,0,1.604,-.043,.166,.166,.15)
  else wear('head','scalp'+face,hair,0,1.606,0,broad,1,1)
  const beard=random()
  for(const side of [-1,1]){
    const iris=[0x534130,0x51402d,0x48575b,0x39291f,0x686442,0x39302a][Math.floor(phase)]
    wear('gaze','globe',iris,side*eye*broad,1.605,.076,.031,.029,.033)
    wear('lids','eyelid',skin,side*eye*broad,1.605,0,1,1,1)
  }
  if(dress) return
  const cut=beard>.64?'beard':beard>.46?'beardside':beard>.29?'beardmoustache':null
  if(cut) wear('head',cut+face,hair,0,1.606,0,broad,1,1)
  const hat=resident || handler || random()<.24
  const felt=resident?[0x664831,0x38302a,0x806c52][roster.length%3]:style===2?0x604c37:0x38302a
  const lean=(phase-3)*.018,base=1.657
  wear('head',hat?'wideCrown':'cap',hat?felt:coat,0,base,0,1,.96+.085*Math.sin(phase),1,0,0,lean)
  wear('head','hatBand',hat?0x342620:0x251f1c,0,base,0,1,1,1,0,0,lean)
  if(hat){
    wear('head','brim',felt,0,base,0,.92,.68,.96,.005,0,lean)
  }else{
    wear('head','visor',0x302a24,0,base,0,1,1,1,0,0,lean)
    if(union){
      wear('head','capStrap',0x392e27,0,base,0,1,1,1,0,0,lean)
      // Keep the brass frame in the strap plane as the cap tilts.
      const frame=(x,y,z,w,h,d)=>{
        wear('head','buckle',0xc89951,x*Math.cos(lean)-y*Math.sin(lean),
          base+x*Math.sin(lean)+y*Math.cos(lean),z,w,h,d,0,0,lean)
      }
      for(const sign of [-1,1]){
        frame(sign*.009,-.001,.123,.0026,.018,.0036)
        frame(0,-.001+sign*.008,.123,.018,.0026,.0036)
        wear('head','capButton',0xc89951,sign*.097*Math.cos(lean)-.0036*Math.sin(lean),
          base+.0036*Math.cos(lean)+sign*.097*Math.sin(lean),.042,.66,.66,.77,0,sign*1.27,lean,'ZXY')
      }
      frame(0,-.001,.124,.002,.016,.0023)
    }else for(const side of [-1,1])
      wear('head','oval',0xba904d,side*.095,base+.003+side*.095*lean,.041,.009,.014,.014)
  }

}

const gaze=new T.Matrix4(),pivot=new T.Matrix4(), neck=new T.Matrix4(), matrix=new T.Matrix4()
const axes=new T.Euler()
const hip=new T.Matrix4(),knee=new T.Matrix4(),ankle=new T.Matrix4()
function hinge(out,parent,y,angle){
  return out.makeTranslation(0,y,0).multiply(matrix.makeRotationX(angle))
    .multiply(matrix.makeTranslation(0,-y,0)).premultiply(parent)
}
function pose(parts,bone,meshes=actorMeshes){
  for(const piece of parts){
    const mesh=meshes[piece.shape]
    if(piece.bend){
      articulate(mesh,piece.index,bone,piece.shape==='sleeve'?pivot:null)
      continue
    }
    mesh.setMatrixAt(piece.index,matrix.multiplyMatrices(bone,piece.local))
    mesh.instanceMatrix.needsUpdate=true
  }
}
// Contact patches are independent of the sun and follow the local
// ground plane. Use the same clock as the wheel and leg animation.
const groundContacts=[]
const groundMatrix=new T.Matrix4()
function updateGroundContacts(seconds,mesh=actorMeshes.groundShade,contacts=groundContacts,groundAt=height){
  if(!mesh)return
  for(const [i,{x:baseX,z,moving,leg,rig,wheel}] of contacts.entries()){
    const x=wheel?.contactX??baseX
    const hoof=leg && moving?hoofPath(leg,seconds):null
    const b=z+(rig?.travel??0)+(leg?(hoof?.z??leg.hoof):moving?travel(seconds):0)
    const fade=1-T.MathUtils.smoothstep(hoof?.lift??0,0,.145)
    const w=leg?.34*fade:.32,d=leg?.41*fade:.73
    const dx=(groundAt(x+.09,b)-groundAt(x-.09,b))/.18
    const dz=(groundAt(x,b+.17)-groundAt(x,b-.17))/.34
    const ground=groundAt(x,b)-(moving && !leg?wheelSink(x,b):0)
    groundMatrix.set(w,0,0,x,dx*w,1,dz*d,ground+.005,0,0,d,b,0,0,0,1)
    mesh.setMatrixAt(i,groundMatrix)
  }
  mesh.instanceMatrix.needsUpdate=true
  mesh.computeBoundingSphere()
}
function groundContact(x,z,moving,leg){
  groundContacts.push({x,z,moving,leg})
  part('groundShade',0xffffff,x,height(x,z),z,1,1,1)
}
// Project the two ends of each moving sole independently. A toe still
// touching the ground must retain contact when the heel lifts. Use the
// rendered matrix so turns and cross-slope ankle rotations are included.
const soleFrame=new T.Matrix4()
function walkingShade(foot){
  actorMeshes.sole.getMatrixAt(foot.soleIndex,soleFrame)
  const e=soleFrame.elements
  const norm=Math.hypot(e[8],e[10])||1
  const fx=e[8]/norm,fz=e[10]/norm
  for(let i=0;i<2;i++){
    const offset=i===0?-.036:.113
    const x=e[12]+offset*e[8],z=e[14]+offset*e[10]
    const facet=foot.crest?.[i]
    const sole=e[13]+offset*e[9]-.003*e[5]
    const rock=facet && Math.abs(z-facet.point.z)<.075 && sole>facet.point.y-.04
    const ground=rock?facet.point.y+facet.dx*(x-facet.point.x)+facet.dz*(z-facet.point.z):height(x,z)
    const gap=sole-ground
    const fade=1-T.MathUtils.smoothstep(gap,.012,.103)
    if(fade===0)groundMatrix.makeScale(0,1,0).setPosition(x,ground,z)
    else{
      const dx=rock?facet.dx:(height(x+.07,z)-height(x-.07,z))/.14
      const dz=rock?facet.dz:(height(x,z+.07)-height(x,z-.07))/.14
      const width=(rock?.21:.38)*fade,depth=(rock?.245:i===0?.37:.44)*fade
      groundMatrix.set(fz*width,0,fx*depth,x,
        (dx*fz-dz*fx)*width,1,(dx*fx+dz*fz)*depth,ground+.006,
        -fx*width,0,fz*depth,z,0,0,0,1)
    }
    actorMeshes.stepShade.setMatrixAt(foot.shadeIndex+i,groundMatrix)
  }
}
const shoulders={}
function walkingClock(actor,t){
  if(actor.stones)return t
  return actor.approach?approachClock(actor,t+(actor.passageOffset??0)):streetClock(actor,t)
}
// Check the near post and footing before each gap, then turn back
// toward the line of advance. Both files face out toward their own post.
function watchOpening(actor,look){
  const e=actor.body.elements
  const across=roadOffset(e[12],e[14])
  const distance=(across<0?-4.9:4.9)-across
  const smooth=T.MathUtils.smoothstep
  const lead=.28*Math.sin(actor.phase*3)
  const watch=d=>smooth(d,-.43,.32)*(1-smooth(d,1.06+lead,2.24+lead))
  const weight=watch(distance)
  const side=actor.roadSide
  const glance=.28+.13*Math.sin(actor.phase*2)
  look.yaw+=(side*glance-look.yaw)*weight
  look.pitch+=(.32+.084*Math.cos(actor.phase)-look.pitch)*weight
  look.eyeX+=side*.004*(watch(distance-.16)-weight)
  look.eyeY-=.0014*watch(distance-.16)
  look.lean+=side*.066*weight
  look.incline=(look.incline??0)+.095*weight
  look.rest*=1-weight
  look.adjust*=1-weight
}
function poseChest(actor,t,look,inclination){
  const {breath}=look
  const gait=actor.approach || actor.climb?shoulderMotion(actor,shoulders):null
  actor.chestPitch=inclination+(look.incline??0)+(actor.gradeLean??0)+.019*breath+(gait?.pitch??0)
  pivot.makeTranslation(0,.96,0)
    .multiply(matrix.makeRotationFromEuler(axes.set(
      actor.chestPitch,
      .043*Math.sin(t*.71)+.18*look.yaw+(look.twist??0)+(gait?.turn??0)+(actor.offer ? .32*actor.lift : 0),
      look.lean+(gait?.roll??0))))
    .multiply(matrix.makeTranslation(0,-.96+.007*breath,0)).premultiply(actor.body)
}
// Sample each rifle once at its cue. Smoke stays in the air after the
// figure lowers the stock. Scrubbing never needs a previous rendered frame.
export const fieldShots=[]
function standingPose(actor,seconds,look){
  const tuck=look.tuck??0
  return plantedStance(actor,seconds,look.brace,.14*tuck)+.17*tuck
}
function markVolley(actor,time){
  actor.volley=time
  const look=attention(actor,time)
  poseChest(actor,time+actor.phase,look,standingPose(actor,time,look))
  const rifle=carryFrame(actor,time,look)
  const point=new T.Vector3(0,.84,0).applyMatrix4(rifle).applyMatrix4(pivot)
  const axis=point.clone().sub(new T.Vector3().applyMatrix4(rifle).applyMatrix4(pivot)).normalize()
  // Shared views at the farms retain the original battlefield axes.
  const world=point.clone().applyEuler(field.rotation).add(field.position)
  fieldShots.push({time,point,world,axis,weapon:actor.weapon[0].index})
}
export function animateFigures(seconds){
  awningClock.value=seconds
  traceTeam(vehicle,groundContacts,seconds)
  moveCarriages(seconds)
  westernBattery?.animate(seconds)
  updateFlash(seconds)
  background.animate(seconds)
  impressions?.seek(seconds)
  roadDust?.seek(seconds)
  looseSoil?.(seconds)
  if(actorMeshes.canvas) billow(shapes.canvas,seconds)
  if(vehicle) roll(vehicle,seconds,height,pose)
  updateGroundContacts(seconds)
  for(const rig of horses) rig.animate(seconds,rig.pose??pose)
  if(actorMeshes.shaft) hitch(actorMeshes,horses[0].body,seconds,!!vehicle)
  for(const actor of actors){
    const upperTime=seconds+(actor.poseOffset??actor.passageOffset??0)
    const t=upperTime+actor.phase
    const look=attention(actor,upperTime)
    if(actor.offer){
      actor.lift=T.MathUtils.smoothstep(seconds,8.42,9.95)
      const watch=T.MathUtils.smoothstep(seconds,7,9)
      look.yaw+=(.38-look.yaw)*watch
      look.yaw-=.12*actor.lift
      look.rest*=1-watch
      look.pitch+=(.38-look.pitch)*watch
    }
    const {breath}=look
    let inclination=actor.bend?standingPose(actor,upperTime,look):actor.offer ? .16*actor.lift : 0
    if(actor.walking){
      if(actor.origin) actor.body.copy(actor.rest)
      actor.phaseStep=sampleStride(actor,walkingClock(actor,seconds),actor.ground??height,look.coverWeight)
      if(actor.pivotStep)inclination=actor.pivotStep.pitch*actor.pivotStep.planted
      if(actor.march){
        actor.march.frame(actor.body.elements[14],actor.origin)
        for(const foot of actor.feet)actor.march.frame(foot.z,foot.roadFrame)
      }
      if(actor.origin) actor.body.premultiply(actor.origin)
      if(actor.roadSide)watchOpening(actor,look)
    }
    if(actor.walking || actor.bend){
      for(const foot of actor.feet){
        const side=foot.side
        if(foot.bank){
          const x=side*.092
          hip.makeTranslation(x,.92,0).multiply(matrix.makeRotationZ(foot.bank))
            .multiply(matrix.makeRotationX(foot.hip)).multiply(matrix.makeTranslation(-x,-.92,0))
            .premultiply(actor.body)
        }else hinge(hip,actor.body,.92,foot.hip)
        hinge(knee,hip,.515,foot.knee)
        if(actor.climb){
          // The knee follows the moving pelvis. Keep the shoe in its
          // own terrain frame so the ankle can counter the hip bank.
          ankle.makeTranslation(foot.x,foot.y,foot.z)
            .multiply(matrix.makeScale(actor.width,actor.scale,1))
            .multiply(matrix.makeRotationZ(foot.soleBank))
            .multiply(matrix.makeRotationX(foot.pitch))
            .multiply(matrix.makeTranslation(-side*.092*1.15,-.12,0))
            .premultiply(foot.roadFrame??actor.origin)
        }else if(actor.pivotStep && actor.phaseStep===0){
          ankle.makeTranslation(foot.x,foot.y,foot.z)
            .multiply(matrix.makeRotationY(foot.yaw))
            .multiply(matrix.makeScale(actor.pivotStep.width,actor.scale,1))
            .multiply(matrix.makeRotationX(foot.pitch))
            .multiply(matrix.makeTranslation(-side*.092*1.15,-.12,0))
          if(foot.release<1)for(let i=0;i<16;i++)
            ankle.elements[i]+=(1-foot.release)*foot.soleDelta[i]
        }else if(actor.walking)hinge(ankle,knee,.12,foot.ankle)
        pose(actor['thigh'+side],hip)
        pose(actor['shin'+side],knee)
        if(actor.walking){
          pose(actor['boot'+side],ankle)
          walkingShade(foot)
        }
      }
    }
    poseUpperBody(actor,t,look,inclination,upperTime,actorMeshes,pose)
  }
  if(actorMeshes.stepShade){
    actorMeshes.stepShade.instanceMatrix.needsUpdate=true
    actorMeshes.stepShade.computeBoundingSphere()
  }
  actorMeshes.buttonStud?.computeBoundingSphere()
  actorMeshes.buckle?.computeBoundingSphere()
}
// A hanging lead has fixed length between the hand and bridle. Fit
// the catenary to the twelve rendered chords, including unequal heights.
function leadProfile(start,end,length){
  const dx=Math.hypot(end.x-start.x,end.z-start.z),dy=end.y-start.y
  if(length<=Math.hypot(dx,dy) || dx<.001)return null
  const values=new Float64Array(13)
  let low=0,high=6
  for(let step=0;step<17;step++){
    const u=(low+high)/2,a=dx/(2*u)
    const offset=Math.asinh(dy/(2*a*Math.sinh(u)))-u
    const origin=Math.cosh(offset)
    let total=0
    for(let i=1;i<=12;i++){
      values[i]=a*(Math.cosh(offset+u*i/6)-origin)
      total+=Math.sqrt((dx/12)**2+(values[i]-values[i-1])**2)
    }
    if(total<length)low=u
    else high=u
  }
  return values
}
function poseUpperBody(actor,t,look,inclination,seconds,actorMeshes,pose){
  poseChest(actor,t,look,inclination)
  neck.makeTranslation(0,1.507,.011)
    .multiply(matrix.makeRotationFromEuler(axes.set(look.pitch-(inclination+(look.incline??0))*.72-(actor.gradeLean??0)*(.91+.38*Math.sin(actor.phase+seconds*.91)),look.yaw,-look.lean*.72)))
    .multiply(matrix.makeTranslation(0,-1.47,0))
  arms(actor,pivot,seconds,look,pose,neck)
  neck.premultiply(pivot)
  for(const side of [-1,1]){
    const piece=actor['hand'+side][0]
    const weights=actorMeshes[piece.shape].expressions?.[piece.index].morphTargetInfluences
    if(!weights)continue // The lead and pail have fixed grips.
    const open=side<0?look.adjust:0
    if(side<0)weights[1]=T.MathUtils.smoothstep(open,.86,1)
    const march=actor.march || actor.approach
    const flex=march?.79+.105*Math.sin(actor.phase*3+side)+.063*side*Math.cos(Math.PI*actor.phaseStep-.45)
      :.62+.18*Math.sin(actor.phase*3+side)+.09*Math.cos(2.1*t+side)
    weights[0]=flex*
      (1-T.MathUtils.smoothstep(open,.18,.86))*(1-.62*look.rest)*(1-.94*(look.cover??0))*
      (side===look.signalSide?1-.83*look.open:1)
  }
  if(actor.standard){
    actorMeshes.grip.getMatrixAt(actor.hand1[0].index,matrix)
    actor.standard.update(seconds,matrix)
  }
  if(actor.carrying) carry(actor,seconds,actorMeshes.grip,pose)
  if(actor.handler){
    const driving=actor.pair!==undefined
    if(driving){
      const rig=parkedTeam.userData.nearHorses[actor.pair]
      parkedTeam.getObjectByName('wheel').getMatrixAt(rig.ring,matrix)
    }else actorMeshes.wheel.getMatrixAt(horses[0].ring,matrix)
    const end=new T.Vector3().setFromMatrixPosition(matrix)
    if(driving)end.add(parkedTeam.position)
    const hand=actor['hand1'][0]
    actorMeshes[hand.shape].getMatrixAt(hand.index,matrix)
    const start=new T.Vector3(-.03,-.075,0).applyMatrix4(matrix)
    const slack=driving?leadProfile(start,end,actor.pair===0?1.04:.92):null
    const prev=start.clone(),next=new T.Vector3(),direction=new T.Vector3()
    const scale=new T.Vector3(),turn=new T.Quaternion()
    for(let i=0;i<12;i++){
      const t=(i+1)/12
      next.lerpVectors(start,end,t)
      if(slack)next.y=start.y+slack[i+1]
      else if(!driving)next.y-=.115*4*t*(1-t)
      direction.subVectors(next,prev)
      scale.set(.018,direction.length()+.002,.018)
      turn.setFromUnitVectors(up,direction.normalize())
      matrix.compose(prev.lerp(next,.5),turn,scale)
      actorMeshes.lead.setMatrixAt((actor.leadStart??0)+i,matrix)
      prev.copy(next)
    }
    actorMeshes.lead.instanceMatrix.needsUpdate=true
  }
  pose(actor.chest,pivot)
  if(actor.dress){
    pose(actor.skirt,actor.body)
    swingSkirt(actorMeshes.skirt,actor,seconds,height)
  }else moveCoat(actorMeshes[actor.garment],actor)
  pose(actor.head,neck)
  for(const piece of actor.head){
    const expression=actorMeshes[piece.shape].expressions?.[piece.index]
    if(expression){
      const weights=expression.morphTargetInfluences
      weights[0]=look.brow
      weights[1]=look.squint
      weights[2]=look.jaw
      weights[3]=actor.jawShape
      weights[4]=actor.profile
    }
  }
  // Rotate inside the fixed ellipsoid so the lid clearance is invariant.
  gaze.makeRotationFromEuler(axes.set(-look.eyeY/.0145,look.eyeX/.0155,0))
  const close=look.blink+.21*look.squint*(1-look.blink)
  const {lidFrame,lidAcross}=actorMeshes.globe.geometry.attributes
  const g=gaze.elements
  for(const piece of actor.gaze){
    lidAcross.setXYZ(piece.index,g[0],g[4],g[8])
    lidFrame.setXYZW(piece.index,g[1],g[5],g[9],close)
    matrix.multiplyMatrices(neck,piece.local).multiply(gaze)
    actorMeshes.globe.setMatrixAt(piece.index,matrix)
  }
  lidAcross.needsUpdate=lidFrame.needsUpdate=true
  actorMeshes.globe.instanceMatrix.needsUpdate=true
  pose(actor.lids,neck)
  const lids={morphTargetInfluences:[1-Math.abs(2*close-1),Math.max(0,2*close-1)]}
  for(const piece of actor.lids)actorMeshes.eyelid.setMorphAt(piece.index,lids)
  actorMeshes.eyelid.morphTexture.needsUpdate=true
}

let vehicle,impressions,roadDust,looseSoil

function wagonDust(cart,contacts){
  const events=[]
  for(const {x,z,leg,moving} of contacts){
    if(!moving || !leg)continue
    // Skip hooves already planted at the start. The ground pose is
    // stationary throughout stance, independent of the harness sway.
    for(let cycle=1;;cycle++){
      const time=(cycle-leg.phase)*period
      if(time>12)break
      const b=z+hoofPath(leg,time).z
      const phase=cycle*2.39+leg.phase*7
      events.push({x,z:b,y:height(x,b),time,phase,dirt:(leg.front?.84:.67)*(.92+.14*Math.sin(phase))})
    }
  }
  // The narrow tires stir less dust than a hoof. The rear pair follows
  // the ruts made by the front pair and disturbs less loose earth.
  for(const {dx,dz} of cart.wheels){
    const x=cart.x+dx
    for(let i=0;i<48;i++){
      const phase=i*2.13+dx*2.72+dz*3.11
      const time=(i+.5+.29*Math.sin(phase))*.25
      const z=cart.z+dz+travel(time)
      events.push({x,z,y:height(x,z),time,phase,dirt:(dz>0?.32:.18)*(.85+.35*Math.cos(phase))})
    }
  }
  return dustClouds(events,'Farm road dust')
}

// The path is exposed soil only in a narrow strip. Use the same verge as
// the cover map and solve the local clock once for each actual heel strike.
function bootDust(){
  const events=[]
  for(const a of actors){
    if(!a.approach || a.origin || a.stones || Math.abs(a.x+8)>2)continue
    for(let k=1;k<=a.steps;k++){
      const x=a.feet[k%2?0:1].x,z=a.z+k*a.length
      const dirt=1-T.MathUtils.smoothstep(pathDistance(3,x,z)+patch(x,z)*.31,-.18,.41)
      if(dirt<.08)continue
      const strike=a.delay+k*a.duration
      const local=strike-(a.passageOffset??0)
      let l=local-.22,h=local+.22
      for(let j=0;j<16;j++){
        const t=(l+h)/2
        if(walkingClock(a,t)<strike)l=t
        else h=t
      }
      events.push({x,z,y:height(x,z),time:h,dirt,phase:a.phase+k*2.4})
    }
  }
  return dustClouds(events)
}
// Sample the same banked axle and pitched trail used for the visible
// carriage. Once disturbed, soil drifts independently of the moving gun.
function recoilDust(events,rigs,ground,origin){
  const tip=new T.Vector3()
  for(const rig of rigs){
    // Leave the live wheel contacts untouched during precomputation.
    const sample={...rig,wheels:rig.wheels.map(w=>({...w}))}
    for(const lag of [.025,.09,.17,.28,.44]){
      const time=rig.start+lag
      const speed=(1-lag/.74)**2
      sample.travel=recoilDistance(lag)
      seatCarriage(sample,ground,(parts,m)=>{
        if(parts===sample.chassis)tip.set(0,sample.trailDrop,2.1).applyMatrix4(m)
      })
      function emit(x,z,strength,phase){
        events.push({time,x:origin?origin.north-x:x,z:origin?origin.east-z:z,
          y:ground(x,z),phase:time*21+phase,dirt:strength*(.24+.76*speed),
          direction:origin?-1:1,speed,trail:strength>1})
      }
      for(const [i,wheel] of sample.wheels.entries())
        emit(wheel.contactX,rig.z+sample.travel,.69,i*2.4)
      emit(tip.x,tip.z,1.19,4.8)
    }
  }
}
// Small clods lifted from the three fresh tracks. Reconstruct each
// ballistic arc from the release time, including on backward seeks.
function soilSpray(events){
  const geometry=new T.IcosahedronGeometry(1,0)
  const mesh=new T.InstancedMesh(geometry,material,events.length*7)
  mesh.name='Recoil soil'
  mesh.frustumCulled=false
  mesh.receiveShadow=true
  mesh.addEventListener('dispose',()=>geometry.dispose())
  field.add(mesh)
  const piece=new T.Object3D()
  const tones=[0x65462b,0x936c41,0x493621,0x8b7842].map(c=>new T.Color(c))
  return seconds=>{
    mesh.count=0
    for(const {x,y,z,time,phase,speed,direction,trail} of events){
      const t=seconds-time
      if(t<=0 || t>.56)continue
      for(let i=0;i<(trail?7:3);i++){
        const angle=phase+i*2.4
        const lateral=Math.sin(angle)
        const energy=(.28+.72*speed)*(trail?1:.74)
        const up=(1.46+.84*Math.cos(angle*3))*energy
        const a=x+lateral*((trail?.113:.04)+1.02*energy*t)
        const b=z+direction*(.52+.81*Math.cos(angle))*energy*t
        const h=y+t*(up-4.905*t)
        if(h<height(a,b))continue
        const r=(.008+.008*Math.sin(angle*7)**2)*(.5+.5*energy)
        piece.position.set(a,h,b)
        piece.rotation.set(angle+t*22,lateral+t*14,angle-t*19)
        piece.scale.set(r*1.28,r*.73,r)
        piece.updateMatrix()
        mesh.setColorAt(mesh.count,tones[i%4])
        mesh.setMatrixAt(mesh.count++,piece.matrix)
      }
    }
    if(mesh.count)mesh.instanceColor.needsUpdate=mesh.instanceMatrix.needsUpdate=true
  }
}
function dustClouds(events,name='Path dust'){
  if(!events.length)return
  const quad=new T.PlaneGeometry()
  const drift=new T.InstancedBufferAttribute(new Float32Array(events.length*2),2)
  quad.setAttribute('drift',drift)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{amount:{value:1}},
    vertexShader:`
      attribute vec2 drift;
      varying vec2 cloud,info;
      void main(){
        vec4 center=modelViewMatrix*instanceMatrix[3];
        float size=instanceMatrix[0].x;
        center.xy+=position.xy*vec2(size,size*.68);
        cloud=position.xy*2.;
        info=drift;
        gl_Position=projectionMatrix*center;
      }`,
    fragmentShader:`
      varying vec2 cloud,info;
      uniform float amount;
      void main(){
        vec2 p=cloud;
        float phase=info.y;
        p.x+=.11*sin(5.*p.y+phase);
        p.y+=.09*cos(7.*p.x-phase);
        float opacity=max(0.,1.-dot(p,p));
        float grain=.83+.17*cos(11.*p.x+phase)*sin(p.y*9.+phase);
        gl_FragColor=vec4(vec3(.48,.345,.21),opacity*opacity*grain*info.x*amount);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.InstancedMesh(quad,material,events.length)
  mesh.name=name
  mesh.frustumCulled=false
  mesh.addEventListener('dispose',()=>{quad.dispose();material.dispose()})
  field.add(mesh)
  const m=new T.Matrix4()
  return {material,seek(seconds){
    mesh.count=0
    for(const {x,z,y,time,dirt,phase} of events){
      const age=seconds-time
      if(age<=0 || age>=.92)continue
      const spread=Math.sqrt(age)
      const size=.16+.58*spread
      const opacity=.46*dirt*T.MathUtils.smoothstep(age,0,.08)*(1-T.MathUtils.smoothstep(age,.09,.92))
      m.makeScale(size,size,size).setPosition(x+age*(.14+.13*Math.sin(phase)),
        y+.035+.17*spread,z+age*(.21+.12*Math.cos(phase)))
      drift.setXY(mesh.count,opacity,phase+age*1.8)
      mesh.setMatrixAt(mesh.count++,m)
    }
    drift.needsUpdate=mesh.instanceMatrix.needsUpdate=true
  }}
}
export function wagonTravel(seconds){return vehicle?travel(seconds):0}
function markParts(){
  return Object.fromEntries(Object.entries(batches).map(([key,items])=>[key,items.length]))
}
function relativeParts(mark,x,y,z){
  const parts=[]
  for(const [shape,items] of Object.entries(batches)){
    for(let index=mark[shape]??0;index<items.length;index++){
      const local=items[index][0].clone()
      const e=local.elements
      local.setPosition(e[12]-x,e[13]-y,e[14]-z)
      parts.push({shape,local,index})
    }
  }
  return parts
}
// Sample displacement from the scene clock, so a rewind restores the
// exact tire angle, ground shadow and chassis position without integration.
let westernBattery
const recoilRigs=[]
// Shots do not overlap. Keep a single light in the scene for the whole
// bombardment so a firing cue never triggers shader compilation.
const muzzleLight=new T.PointLight(0xffbd70,0,5.6,2)
muzzleLight.name='Ridge flash'
let flashPower=0,lightBlend=1
const axleHeight=carriageRadius
function moveCarriages(seconds){
  for(const [index,rig] of recoilRigs.entries()){
    const {start}=rig
    rig.travel=recoilDistance(seconds-start)
    carriageTracks.runs.value[index].z=rig.travel
    seatCarriage(rig,height,pose)
  }
}
function updateFlash(seconds){
  flashPower=0
  muzzleLight.position.set(0,0,0)
  if(muzzleLight.parent){
    for(const {x,z,start} of recoilRigs){
      const pulse=firePulse(seconds-start)
      if(!pulse)continue
      flashPower=21*pulse
      muzzleLight.position.set(x,height(x,z)+1.01,z-1.62)
    }
    if(westernBattery)for(const {north,east,start} of westernGuns){
      const pulse=firePulse(seconds-start)
      if(!pulse)continue
      flashPower=21*pulse
      muzzleLight.position.set(north,height(north,east)+1.01,east+1.62)
    }
    for(const {time,point} of fieldShots){
      const pulse=firePulse(seconds-time)
      if(!pulse)continue
      muzzleLight.position.copy(point)
      flashPower=2.1*pulse
    }
  }
  muzzleLight.intensity=flashPower*lightBlend
}
function artilleryWheel(u,hub,z,side,paint){
  part('tire',0x3f3b33,u,hub,z,1.13,1.13,1.13)
  for(let j=0;j<6;j++){
    part('felloe',j%2?0xbab58a:paint,u,hub,z,1.13,1.13,1.13,j*Math.PI/3)
  }
  for(let j=0;j<12;j++)part('spoke',j%3?paint:0xbab789,u,hub,z,1.13,1.13,1.13,(j+.5)*Math.PI/6)
  part('hub',0x82744c,u,hub,z,1.13,1.13,1.13)
  for(const edge of [-1,1])part('hoop',0x514c46,u+.126*edge,hub,z,1.13,1.13,1.13)
  part('nut',0x655e50,u+side*.174,hub,z,1.13,1.13,1.13)
}

// Detached, empty two-wheel limber. Build in axle space, then bank the
// rigid chassis to the two tire contacts and lower the pole onto the ground.
function limber(x,z,display=false,hitched=false){
  const start=markParts(),paint=0x969961,iron=0x393931
  const wood=(a,b,c,w,h,d,tilt=0)=>part('limberBoard',paint,a,b,c,w,h,d,0,tilt)
  const band=(a,b,c,w,h,d)=>part('limberIron',iron,a,b,c,w,h,d)
  const half=.77
  for(const side of [-1,1])artilleryWheel(side*half,0,0,side,paint)
  wood(0,0,0,1.56,.152,.17)
  wood(0,.064,1.41,.107,.113,3.84)
  for(const side of [-1,1]){
    wood(side*.409,.117,-.036,.096,.118,1.11)
    wood(side*.226,.102,.91,.074,.085,1.12,-side*.33)
    for(const dz of [-.48,.405])band(side*.409,.116,dz,.112,.128,.056)
    band(side*.626,0,0,.067,.168,.183)
  }
  wood(0,.125,.66,1.34,.077,.085)
  for(const dx of [-.611,-.083,.083,.611])band(dx,.125,.66,.05,.089,.098)
  for(const dz of [1.69,3.04,3.29])band(0,.064,dz,.121,.127,.074)
  // Chest boards, angle irons, copper-covered lid and folding end handles.
  wood(0,.19,0,1.18,.042,.664)
  for(let i=0;i<4;i++){
    const y=.267+.113*i
    for(const side of [-1,1]){
      wood(0,y,.314*side,1.118,.111,.036)
      wood(.573*side,y,0,.031,.111,.664)
    }
  }
  part('limberLid',0xaa724b,0,.688,0,1.213,.056,.69)
  for(const side of [-1,1]){
    band(.59*side,.637,0,.014,.035,.668)
    for(const edge of [-1,1]){
      band(.554*side,.431,.335*edge,.074,.469,.014)
      band(.592*side,.431,.298*edge,.014,.469,.079)
      for(const y of [.243,.431,.621])
        part('nut',0x585549,.558*side,y,.347*edge,.224,.224,.224,0,Math.PI/2)
      band(.598*side,.476,.076*edge,.027,.066,.034)
    }
    part('limberHandle',iron,.611*side,.476,0,1,1,1,Math.PI,Math.PI/2)
    band(.39*side,.598,.338,.067,.178,.022)
    band(.39*side,.718,.212,.069,.012,.263)
  }
  band(0,.607,-.349,.072,.19,.022)
  band(0,.57,-.368,.108,.045,.018)
  band(0,.711,-.258,.073,.017,.17)
  const lo=height(x-half,z),hi=height(x+half,z)
  const roll=Math.atan2(hi-lo,2*half)
  const y=(lo+hi)/2+axleHeight*Math.cos(roll)
  const cx=x-axleHeight*Math.sin(roll)
  let tilt=0
  for(let i=0;i<3;i++){
    // The metal shoe extends slightly below the timber pole.
    const reach=3.327*Math.cos(tilt)+.0005*Math.sin(tilt)
    const ground=height(x,z+reach)+(hitched?1.03:0)
    tilt=Math.asin(((y-ground)/Math.cos(roll)+.0005*Math.cos(tilt))/3.327)
  }
  const frame=new T.Matrix4().makeRotationZ(roll).multiply(new T.Matrix4().makeRotationX(tilt))
  frame.setPosition(cx,y,z)
  for(const {shape,index} of relativeParts(start,0,0,0))batches[shape][index][0].premultiply(frame)
  if(!display)for(const side of [-1,1])groundContact(x+side*half*Math.cos(roll),z,false)
  return frame
}

// A resting team shares the wagon horse's skeleton. Anchor each trace
// to the harness in the sloping body frame rather than to a flat plane.
function limberTeam(display){
  const chassis=limber(0,0,display,true)
  const rigs=[],coats=[0x673d2c,0x402f29,0x905238,0x49372e,0x7d4d32,0x543022]
  const up=new T.Vector3(0,1,0)
  function line(a,b,sag,width){
    const prev=a.clone(),point=new T.Vector3(),axis=new T.Vector3()
    const rotation=new T.Quaternion(),size=new T.Vector3()
    for(let i=1;i<=8;i++){
      const t=i/8
      point.lerpVectors(a,b,t)
      point.y-=4*sag*t*(1-t)
      axis.subVectors(point,prev)
      size.set(width,axis.length()+.002,width*.58)
      rotation.setFromUnitVectors(up,axis.normalize())
      const m=new T.Matrix4().compose(prev.lerp(point,.5),rotation,size)
      ;(batches.trace??=[]).push([m,new T.Color(0x513422)])
      prev.copy(point)
    }
  }
  for(const side of [-1,1]){
    let previous
    for(let row=0;row<3;row++){
      const x=side*.61,z=2.96+3.29*row
      const rig=horse(x,z,coats[rigs.length],false,true,.74+rigs.length*1.89)
      rig.body.updateMatrix()
      const frame=rig.body.matrix
      for(const edge of [-1,1]){
        const end=new T.Vector3(edge*.43,1.16,.29).applyMatrix4(frame)
        const anchor=previous?new T.Vector3(edge*.43,1.16,.29).applyMatrix4(previous):
          new T.Vector3(side*.418+edge*.216,.126,.66).applyMatrix4(chassis)
        line(anchor,end,.103+.015*row,.034)
        if(!row && edge===-side)
          line(new T.Vector3(0,.064,3.29).applyMatrix4(chassis),end,.025,.043)
      }
      if(!display)for(const leg of legs)groundContact(x+leg.x,z,false,leg)
      rigs.push(rig)
      previous=frame
    }
  }
  return rigs
}
function attachPairs(group,rigs){
  const meshes=Object.fromEntries(group.children.map(mesh=>[mesh.name,mesh]))
  const place=(parts,bone)=>pose(parts,bone,meshes)
  for(const rig of rigs){
    group.add(rig.body)
    rig.pose=place
    rig.animate(0,place)
  }
  return meshes
}
let parkedTeam,waterCarrier
// Anonymous drivers on the near side of the team. Keep their boots and
// leads in the field frame while the horses use the limber's local frame.
function teamDrivers(){
  const {north,east}=limberAxle
  for(const row of [0,1]){
    person(north+1.58,east+3.97+row*3.29,true,1,false,false,false,-1.44,undefined,.038,false,false,false,'driver')
    const actor=actors.at(-1)
    actor.pair=row
    actor.leadStart=batches.lead?.length??0
    for(let j=0;j<12;j++)part('lead',0x5c3d27,actor.x,1,actor.z,.018,.1,.018)
  }
  person(north+waterRoute.north,east+waterRoute.east,true,1,true,false,false,0,undefined,0,false,false,false,'water')
  waterCarrier=actors.at(-1)
  Object.assign(waterCarrier,{delay:.14,duration:.38,steps:21})
  // Approach from beyond the lead pair. The final stance is independent
  // of individual stride length, with room between the driver and muzzle.
  const approach=waterRoute.angle,distance=waterCarrier.steps*waterCarrier.length
  waterCarrier.x+=distance*Math.sin(approach)
  waterCarrier.z+=distance*Math.cos(approach)
  for(const foot of waterCarrier.feet)foot.x+=distance*Math.sin(approach)
  streetPath(waterCarrier,Math.PI+approach,height)
}
export function waterPoint(){
  const m=waterCarrier.body.elements
  const close=T.MathUtils.smoothstep(waterCarrier.phaseStep,14,22)
  return [m[12]-.32*close,m[14]-.21*close,1.08,-.18,3.68,.24]
}
function addLimberTeam(){
  const team=new T.Group()
  team.name='Cemetery Ridge horse team'
  team.position.set(limberAxle.north,0,limberAxle.east)
  const ground=height,first=groundContacts.length
  height=(x,z)=>ground(x+team.position.x,z+team.position.z)
  batches={}
  const rigs=limberTeam(false)
  flush(team)
  const meshes=attachPairs(team,rigs)
  team.userData.nearHorses=rigs.slice(3)
  const lip=rigs[5].drinkAt().add(team.position)
  const angle=1.21
  waterCarrier.offer={angle,support:lip.clone().add(new T.Vector3(.157,.136,.059)),grip:lip.add(new T.Vector3(.197*Math.sin(angle),.081+.197*Math.cos(angle),.018))}
  horses.push(...rigs)
  updateGroundContacts(0,meshes.groundShade,groundContacts.splice(first),height)
  height=ground
  field.add(team)
  parkedTeam=team
}

function ridgeScenery(active,guns=ridgeGuns){
  const rigs=[]
  for(const {north:x,east:z,start} of guns){
    const rig={x,z,start,wheels:[],travel:0}
    const y=height(x,z)
    const paint=0xadae7e
    for(const side of [-1,1]){
      const mark=markParts()
      const u=x+.77*side,hub=height(u,z)+axleHeight
      artilleryWheel(u,hub,z,side,paint)
      rig.wheels.push({u,parts:relativeParts(mark,u,hub,z)})
      groundContact(u,z,false)
      groundContacts.at(-1).wheel=rig.wheels.at(-1)
      if(active)groundContacts.at(-1).rig=rig
    }
    const frame=markParts()
    part('planks',paint,x,y+axleHeight,z,1.56,.16,.19)
    const rear=height(x,z+2.1)+.083
    const slope=Math.atan2(y+.74-rear,2.1)
    const beam=Math.hypot(2.1,y+.74-rear)-.12
    part('planks',paint,x,y+.74-.5*beam*Math.sin(slope),z+.5*beam*Math.cos(slope),.38,.225,beam,slope)
    part('trailShoe',0x504c43,x,rear,z+2.1,1,1,1,slope)
    for(const t of [.24,.71,.94]){
      const top=y+.74+(rear-y-.74)*t
      part('block',0x423c32,x,top,z+2.1*t,.398,.242,.078,slope)
      for(const side of [-1,1])part('nut',0x645d49,x+side*.199,top,z+2.1*t,.41,.41,.41,slope)
    }
    for(const side of [-1,1]){
      // The bronze pivots and dark arched bands remain part of the
      // moving chassis, separate from the revolving wheel hardware.
      part('carriagePin',0x967044,x+.188*side,y+1.01,z-.09,.18,1,1)
      for(const offset of [-.034,.034])
        part('carriageBand',0x4f483c,x+.192*side+offset,y+1.01,z-.09,1,1,1)
      for(const t of [-.09,.09])
        part('block',0x544c3e,x+.192*side,y+1.034-t*.105,z-.09+t,.102,.021,.059,.105)
      part('planks',0xb4af7b,x+.192*side,y+.835,z-.025,.125,.365,1.01,.105)
      part('block',0x403f35,x+.192*side,y+1.016,z,.138,.025,.61,.105)
      for(const dz of [-.38,-.07,.29])part('nut',0x534b3c,x+.256*side,y+.846-dz*.105,z+dz,.58,.58,.58)
    }
    part('ridgeProfile',0xa17c48,x,y+1.01,z-.45,1,1,1,-Math.PI/2)
    rig.chassis=relativeParts(frame,x,y+axleHeight,z)
    rig.trailDrop=rear-y-axleHeight
    seatCarriage(rig,height,(parts,transform)=>{
      for(const {shape,index,local} of parts)batches[shape][index][0].multiplyMatrices(transform,local)
    })
    rigs.push(rig)
  }
  if(active)recoilRigs.push(...rigs)
  return rigs
}

// Store the opposing guns in their own east-facing frame. Reuse the
// axle and trail solve, including grade at both wheels after recoil.
function buildWesternBattery(events){
  const group=new T.Group(),origin=westernGuns[0]
  group.name='Seminary Ridge battery'
  group.position.set(origin.north,0,origin.east)
  group.rotation.y=Math.PI
  const ground=height,first=groundContacts.length
  const local=(a,b)=>ground(origin.north-a,origin.east-b)
  height=local
  batches={}
  const rigs=ridgeScenery(false,westernGuns.map(gun=>({
    north:origin.north-gun.north,east:origin.east-gun.east,start:gun.start
  })))
  recoilDust(events,rigs,local,origin)
  for(const i of [0,3,5,8]){
    const rig=rigs[i]
    limber(rig.x,rig.z+12.5)
  }
  const contacts=groundContacts.splice(first)
  contacts.forEach((c,i)=>c.rig=rigs[Math.floor(i/2)])
  // Taper grass into the wider pasture, with shorter vegetation around
  // each axle and behind the wheels. Preserve the shared wardrobe seed.
  let state=51433
  const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  for(let i=0;i<47500;i++){
    const a=rand()*6.283,r=rand()**.71
    const center=i<17500?0:i<32500?-35:-72
    const u=center+36*r*Math.sin(a),v=26*r*Math.cos(a)-6
    const vigor=.54+.19*Math.sin(u*.61+v*.41)+.21*Math.cos(u*.39-v*.72)
    if(rand()>vigor*1.52*(1-T.MathUtils.smoothstep(r,.69,1)))continue
    const wear=rigs.some(g=>Math.abs(u-g.x)<2 && v-g.z>-.7 && v-g.z<3.9)
    const h=(.09+.22*vigor)*(.5+.86*rand())*(wear?.23:1)
    const w=.34+.32*rand(),angle=rand()*6.28
    const dx=(local(u+.14,v)-local(u-.14,v))/.28
    const dz=(local(u,v+.14)-local(u,v-.14))/.28
    part('blade',vigor>.37+.38*rand()?0x80903f:0xb4a457,u,local(u,v)-.014,v,w,h,w,
      -Math.atan(dz),angle,Math.atan(dx),'ZXY')
  }
  // Short, dense tufts along each wheel and the trailing timber make
  // individual contact patches visible even on sparse parts of the slope.
  for(const rig of rigs)for(const side of [-1,0,1]){
    for(let i=0;i<72;i++){
      const x=rig.x+.77*side+(rand()-.5)*(side?.28:.46)
      const z=rig.z+(side?0:2.1)+rand()*1.42-.24
      part('blade',rand()<.55?0x84923f:0xb4a457,x,local(x,z)-.009,z,
        .12,.064+.065*rand(),.12,0,rand()*6.28,0)
    }
  }
  flush(group)
  height=ground
  const meshes=Object.fromEntries(group.children.map(m=>[m.name,m]))
  const place=(parts,bone)=>pose(parts,bone,meshes)
  field.add(group)
  // Index only tufts in reach of the wheels. Always deform from their
  // original basis so reverse playback never accumulates a bend.
  const strips=[]
  for(const grass of group.children){
    if(grass.name!=='blade')continue
    const data=grass.instanceMatrix.array
    for(let i=0;i<grass.count;i++){
      const k=i*16,x=data[k+12],z=data[k+14]
      for(const rig of rigs){
        const across=Math.abs(x-rig.x)
        const trail=across<.32
        const along=z-rig.z-(trail?2.1:0)
        const edge=trail?Math.max(0,across-.12):Math.abs(across-.77)
        if(edge>.155 || along<-.155 || along>1.07)continue
        strips.push({rig,grass,k,along,edge,up:data.slice(k+4,k+7)})
        break
      }
    }
  }
  westernBattery={
    animate(seconds){
      for(const [i,rig] of rigs.entries()){
        rig.travel=recoilDistance(seconds-rig.start)
        carriageTracks.runs.value[ridgeGuns.length+i].z=rig.travel
        seatCarriage(rig,local,place)
      }
      for(const tuft of strips){
        const {rig,grass,k,along,edge,up}=tuft
        const gap=Math.max(-along,along-rig.travel,0)
        const pressure=1-T.MathUtils.smoothstep(edge*edge+gap*gap,.002,.024)
        if(pressure===tuft.last)continue
        tuft.last=pressure
        const m=grass.instanceMatrix
        m.array[k+4]=up[0]
        m.array[k+5]=up[1]*(1-.91*pressure)
        m.array[k+6]=up[2]+up[1]*.63*pressure
        m.needsUpdate=true
      }
      updateGroundContacts(seconds,meshes.groundShade,contacts,local)
    },
    dispose(){for(const mesh of group.children)mesh.dispose()}
  }
}

// Use the field builders on a level display surface. Restore the
// original batches and wheel contacts before returning to the scene.
export function equipmentModel(kind){
  const prior={batches,height,seed,contacts:groundContacts.length}
  const group=new T.Group()
  try{
    height=()=>0
    batches={}
    const roster=[]
    let displayRig,team,cart,pairs
    if(kind==='trench'){
      seed=1863
      height=sectionGrade
      dressEarthwork(sectionHeight)
      // Cut the central stack at the two exposed section faces.
      for(const [name,parts] of Object.entries(batches)){
        batches[name]=parts.filter(([matrix])=>{
          const e=matrix.elements
          if(name==='timber'){
            if(Math.abs(e[12])>1)return false
            const t=e[12]/e[4]
            e[13]-=t*e[5]
            e[14]-=t*e[6]
            e[12]=0
            const scale=2.76/Math.abs(e[4])
            for(let i=4;i<=6;i++)e[i]*=scale
            return true
          }
          const r=Math.max(Math.hypot(e[0],e[1],e[2]),Math.hypot(e[4],e[5],e[6]))*.57
          return Math.abs(e[12])+r<1.4 && Math.abs(e[14])+r<2.2
        })
        if(!batches[name].length)delete batches[name]
      }
      seatTimbers(sectionHeight)
    }else if(kind==='defender'){
      seed=1863
      height=sectionHeight
      person(0,.46,true,-1,false,false,false,0,undefined,.18,false,false,true,false,roster)
      delete batches.contact
    }else if(kind==='soldier'){
      seed=1863
      person(0,0,true,1,false,false,false,0,undefined,0,false,false,false,false,roster)
      delete batches.contact
    }else if(kind==='horse'){
      cart=wagon(-8,1)
      team=horse(-8,4.2,0x74442e,true,true)
    }else if(kind==='canteen')part('canteen',0xffffff,0,0,0,1,1,1)
    else if(kind==='wagon')wagon(0,0)
    else if(kind==='team')pairs=limberTeam(true)
    else if(kind==='limber')limber(0,0,true)
    else if(kind==='carriage')displayRig=ridgeScenery(false,[{north:0,east:0}])[0]
    else if(kind==='rifle')part('carriedArm',0xffffff,0,0,0,1,1,1,0,0,-Math.PI/2)
    else throw Error('Unknown model')
    delete batches.groundShade
    flush(group)
    if(displayRig){
      const meshes=Object.fromEntries(group.children.map(mesh=>[mesh.name,mesh]))
      const place=(parts,bone)=>pose(parts,bone,meshes)
      // Use a private level surface. The field height function and
      // recoil clock may belong to a different date or location.
      group.userData.recoil=seconds=>{
        displayRig.travel=recoilDistance(seconds)
        seatCarriage(displayRig,()=>0,place)
        for(const mesh of group.children)mesh.computeBoundingSphere()
      }
    }
    if(roster.length){
      const actor=roster[0],seconds=4
      const meshes=Object.fromEntries(group.children.map(mesh=>[mesh.name,mesh]))
      // Full-detail faces and hands bypass the field's distance batches.
      for(const mesh of group.children){
        const morphs=mesh.geometry.morphAttributes.position
        if(morphs && mesh.name!=='longArm')mesh.expressions=Array.from({length:mesh.count},()=>({morphTargetInfluences:Array(morphs.length).fill(0)}))
      }
      const place=(parts,bone)=>pose(parts,bone,meshes)
      function stance(bend){
        const look=attention(actor,seconds)
        let inclination=0
        if(actor.rest){
          // Use the same planted feet and two-joint leg solution as the
          // hillside scene. The display has its own meshes and clock.
          actor.bend=bend
          // Shift the pelvis back as the knees flex. The same offset
          // enters the ankle solve, leaving both feet on their marks.
          const squat=T.MathUtils.smoothstep(bend,.04,.36)
          inclination=plantedStance(actor,seconds,look.brace,.14*squat)+.17*squat
          look.yaw=-.12
          look.pitch=-.06*squat
          for(const foot of actor.feet){
            hinge(hip,actor.body,.92,foot.hip)
            hinge(knee,hip,.515,foot.knee)
            place(actor['thigh'+foot.side],hip)
            place(actor['shin'+foot.side],knee)
          }
        }
        poseUpperBody(actor,seconds+actor.phase,look,inclination,seconds,meshes,place)
        for(const mesh of group.children){
          if(mesh.expressions && mesh!==meshes.eyelid){
            mesh.expressions.forEach((expression,i)=>mesh.setMorphAt(i,expression))
            mesh.morphTexture.needsUpdate=true
          }
          if(actor.rest)mesh.computeBoundingSphere()
        }
      }
      stance(actor.bend)
      if(kind==='defender')group.userData.crouch=amount=>stance(T.MathUtils.lerp(.035,.36,amount))
      group.userData.eyeHeight=actor.scale*1.605
    }
    // Battlefield transparency changes with the era slider. Materials
    // in the display have independent opacity and illumination.
    for(const mesh of group.children){
      const original=mesh.material
      const copy=original.clone()
      copy.opacity=1
      copy.transparent=false
      copy.onBeforeCompile=original.onBeforeCompile
      copy.customProgramCacheKey=original.customProgramCacheKey.bind(original)
      mesh.material=copy
    }
    if(pairs){
      attachPairs(group,pairs)
      group.updateMatrixWorld(true)
      for(const mesh of group.children)mesh.computeBoundingSphere()
    }
    if(team){
      // Keep the moving origin, skeleton and fabric separate from the field.
      const stand=new T.Group(),floor=()=>0
      const meshes=Object.fromEntries(group.children.map(mesh=>[mesh.name,mesh]))
      const place=(parts,bone)=>pose(parts,bone,meshes)
      const cloth=meshes.canvas.geometry=meshes.canvas.geometry.clone()
      meshes.canvas.addEventListener('dispose',()=>cloth.dispose())
      group.add(team.body)
      stand.add(group)
      stand.userData.stride=seconds=>{
        group.position.z=-travel(seconds)
        roll(cart,seconds,floor,place,floor)
        team.animate(seconds,place)
        hitch(meshes,team.body,seconds,true)
        billow(cloth,seconds)
        // SkinnedMesh updates its inverse bind matrix in updateMatrixWorld.
        stand.updateMatrixWorld(true)
        for(const mesh of group.children)mesh.computeBoundingSphere()
      }
      stand.userData.stride(0)
      return stand
    }
    if(kind==='trench')group.add(soilSection(),bankRoots(sectionHeight,true))
    return group
  }finally{
    seed=prior.seed
    batches=prior.batches
    height=prior.height
    groundContacts.length=prior.contacts
  }
}

function wagon(x,z,moving=false){
  const y=height(x,z)
  const start=markParts()
  for(let i=-3;i<=3;i++) part('planks',0xbf9568,x+i*.21,y+.636,z,.206,.082,3)
  part('canvas',0xd7c7a5,x,y+1.19,z,1,1,1)
  for(let i=-2;i<=2;i++){
    const station=z+i*bowSpacing
    part('bow',0x9e754d,x,y+1.19,station,1,1,1)
    for(const side of [-1,1]){
      const outer=Math.abs(i)===2
      // The end sockets extend back over the bed rail beneath the overhang.
      part('block',0x563d28,x+side*.781,y+1.105,station-(outer?.048*Math.sign(i):0),
        .044,.19,outer?.15:.055)
      part('pole',0x463c30,x+side*.813,y+1.08,station,.024,.03,.024,0,0,Math.PI/2)
      part('pole',0x806441,x+side*.828,y+1.08,station,.038,.008,.038,0,0,Math.PI/2)
      part('coverTie',0x977750,x,y+1.19,station,1,1,1,0,side<0?Math.PI:0)
    }
  }
  // Crates and rolled fabric are illustrative, not a documented load.
  for(const side of [-1,1]){
    const a=x+side*.34,b=z+side*.51
    for(let j=0;j<5;j++) part('planks',0xcb9866,a,y+.747+j*.14,b,.584,.136,1.24)
    for(const end of [-1,1]){
      part('lashing',0xa88c61,a,y+1.027,b+end*.106*2.72,1,1,1)
      part('crateHandle',0xbd9c68,a,y+1.241,b+end*.652,1,1,1)
      for(const edge of [-1,1]){
        part('planks',0x976a45,a+edge*.232,y+1.027,b+end*.633,.065,.7,.034)
        part('block',0x4a392d,a+edge*.128,y+1.24,b+end*.639,.044,.061,.044)
        for(const dy of [-.28,0,.28])
          part('pole',0x574937,a+edge*.232,y+1.027+dy,b+end*.651,.019,.007,.019,Math.PI/2)
      }
    }
    for(let j=-1;j<=1;j++){
      const u=a+j*.18
      part('bedroll',j===0?0x978671:0xb2a88e,u,y+1.46,b,1.25,2.72,1.25,Math.PI/2)
      for(const e of [-1,1]) part('cargoBand',0x59432e,u,y+1.46,b+e*.106*2.72,1,1,1,Math.PI/2)
    }
  }
  for(const side of [-1,1]){
    for(let j=0;j<4;j++) part('planks',0xffd9a1,x+side*.76,y+.65+j*.16,z,.045,.143,3)
    for(const end of [-1,1]) part('block',0x533924,x+side*.79,y+.89,z+end*1.25,.06,.76,.12)
  }
  for(const end of [-1,1]){
    for(let i=0;i<3;i++) part('planks',0xd5ad79,x,y+.745+i*.15,z+end*1.47,1.474,.144,.05)
  }
  const rig={x,z,chassis:relativeParts(start,x,y,z),wheels:[],axles:[]}
  for(const end of [-1,1]){
    const axleStart=markParts(),b=z+end*1.03
    part('wagonAxle',0xc1976c,x,y+wheelRadius,b,1.75,.119,.13)
    part('planks',0x86562c,x,y+.533,b,1.56,.089,.22)
    rig.axles.push(relativeParts(axleStart,x,y+wheelRadius,b))
  }
  for(const side of [-1,1]) for(const end of [-1,1]){
    const wheelStart=markParts()
    const a=x+side*.86,b=z+end*1.03
    const hub=height(a,b)+wheelRadius
    part('tire',0x504b42,a,hub,b,1,1,1)
    for(let j=0;j<6;j++)part('felloe',j%2?0xbd8e59:0xac7747,a,hub,b,1,1,1,j*Math.PI/3)
    part('hub',0xb37d4d,a,hub,b,1,1,1)
    for(const edge of [-1,1])part('hoop',0x514c46,a+.112*edge,hub,b,1,1,1)
    part('nut',0x625b50,a+side*.154,hub,b,1,1,1)
    for(let j=0;j<12;j++)part('spoke',[0xae7648,0xb78151,0xa36b41][j%3],
      a,hub,b,1,1,1,(j+.5)*Math.PI/6)
    rig.wheels.push({dx:a-x,dz:b-z,parts:relativeParts(wheelStart,a,hub,b)})
  }
  for(const w of rig.wheels){
    groundContact(x+w.dx,z+w.dz,moving)
    groundContacts.at(-1).wheel=w
  }
  if(moving) vehicle=rig
  else roll(rig,0,height,(pieces,frame)=>{
    for(const {shape,index,local} of pieces)batches[shape][index][0].multiplyMatrices(frame,local)
  })
  return rig
}

const horses=[]
function horse(x,z,coat,moving=false,display=false,pairPhase){
  const y=height(x,z)
  const start=Object.fromEntries(Object.keys(shapes).map(k=>[k,batches[k]?.length??0]))
  const accessories=[]
  function headPart(shape,color,a,b,c,...args){
    part(shape,color,a,b,c,...args)
    const list=batches[shape]
    const local=list.at(-1)[0].clone()
    local.setPosition(a-x,b-y,c-z)
    accessories.push({shape,local,index:list.length-1})
  }
  for(const side of [-1,1]){
    // Layer the dark inner lid and catchlight over the shaded socket.
    headPart('oval',0x34221d,x+side*.143,y+2.029,z+1.18,.022,.043,.078,.14,-side*.36)
    headPart('oval',0x160f0c,x+side*.147,y+2.029,z+1.182,.022,.032,.064,.14,-side*.36)
    headPart('oval',0x100d0c,x+side*.155,y+2.029,z+1.185,.008,.011,.042,.14,-side*.36)
    headPart('oval',0xf1debe,x+side*.155,y+2.036,z+1.19,.005,.005,.006)
    headPart('oval',0x1b1510,x+side*.099,y+1.819,z+1.56,.015,.034,.056,.48,-side*.41)
    headPart('cheek'+side,0x54301e,x,y,z,1,1,1)
    headPart('strapStud',0xa77c44,x+side*.167,y+2.029,z+1.017,.005,.011,.011)
    headPart('strapStud',0x946737,x+side*.119,y+1.866,z+1.392,.004,.006,.006)
    // A small brass frame wraps the leather at the cheek.
    for(const edge of [-1,1]){
      headPart('buckle',0xb68b53,x+side*.133,y+1.918+edge*.019,z+1.272+edge*.008,.008,.005,.05,.4)
      headPart('buckle',0xb68b53,x+side*.133,y+1.918-edge*.009,z+1.272+edge*.022,.008,.044,.005,.4)
    }
    headPart('wheel',0xad803a,x+side*.122,y+1.824,z+1.447,.064,.064,.064,0,Math.PI/2)
  }
  headPart('crownStrap',0x442819,x,y,z,1,1,1)
  headPart('wheel',0x502d19,x,y+1.848,z+1.448,.255,.249,.26,.57)
  // These pieces use two moving frames, so exclude them from the
  // rigid harness batch. All yoked scenes put the team first.
  if(x===-8)for(const side of [-1,1]){
    part('shaft',0xb57b46,x+side*.43,y,z,1,1,1)
    for(let j=0;j<traceSegments;j++)part('trace',0x5d3b25,x+side*.43,y,z,1,1,1)
  }
  const harnessStart=markParts()
  if(x===-8 || pairPhase!==undefined){
    part('draftCollar',0x543729,x,y,z,1,1,1)
    part('girth',0x40291f,x,y,z,1,1,1)
    for(const side of [-1,1]){
      part('tug'+side,0x563627,x,y,z,1,1,1)
      if(x===-8)part('shaftLoop',0x39281f,x+side*.43,y+.981,z+.255,1,1,1)
      part('wheel',0xae8752,x+side*.43,y+1.16,z+.29,.1,.1,.1,0,Math.PI/2)
    }
  }
  const draft=moving?{x,z,height,harness:relativeParts(harnessStart,x,y,z)}:null
  const tilt=new T.Matrix4().makeTranslation(x,y,z)
    .multiply(new T.Matrix4().makeRotationX(-Math.atan2(height(x,z+.58)-height(x,z-.74),1.32)))
    .multiply(new T.Matrix4().makeRotationZ(Math.atan2(height(x+.18,z)-height(x-.18,z),.36)))
    .multiply(new T.Matrix4().makeTranslation(-x,-y,-z))
  for(const [key,items] of Object.entries(batches)){
    for(let i=start[key];i<items.length;i++) items[i][0].premultiply(tilt)
  }
  const placement=tilt.clone().multiply(new T.Matrix4().makeTranslation(x,y,z))
  const rig=createHorse(shapes.horse,coat,placement,pairPhase??(display?0:horses.length*3.1),accessories,draft)
  if(pairPhase!==undefined)rig.ring=accessories.filter(a=>a.shape==='wheel')[1].index
  if(display)return rig
  if(moving) rig.ring=accessories.find(a=>a.shape==='wheel').index
  for(const leg of legs)groundContact(x+leg.x,z,moving,leg)
  horses.push(rig)
  field.add(rig.body)
}

const up=new T.Vector3(0,1,0)
function limb(x,y,z,endX,endY,endZ,width,color){
  const delta=new T.Vector3(endX-x,endY-y,endZ-z)
  const length=delta.length()
  const rotation=new T.Quaternion().setFromUnitVectors(up,delta.normalize())
  const center=new T.Vector3((x+endX)/2,(y+endY)/2,(z+endZ)/2)
  const matrix=new T.Matrix4().compose(center,rotation,new T.Vector3(width,length,width))
  ;(batches.limb??=[]).push([matrix,new T.Color(color)])
}

// Interpreted aid supplies in the first-day landscape. No specific
// farmhouse is identified as a hospital here.
function reliefSupplies(date){
  for(let i=0;i<(date===2?5:3);i++){
    const x=-4.6+i*.96,z=2+.14*Math.sin(i)
    const y=height(x,z)
    part('planks',0xe9c59b,x,y+.24,z,.82,.51,.59)
    for(const side of [-1,1]){
      part('block',0x574331,x+side*.29,y+.24,z,.04,.529,.608)
    }
    if(i%2===0) for(let j=0;j<3;j++){
      part('pack',j%2?0xa39e89:0xd9d1b6,x,y+.55+j*.09,z,.65,.12,.46,0,j*.06)
    }
  }
  for(let i=0;i<3;i++){
    const x=-5.2+i*.7,z=3.65,y=height(x,z)
    part('bark',0xc3a27c,x,y+.4,z,.6,.8,.6)
    for(let j=0;j<3;j++) part('wheel',0x383633,x,y+.11+j*.29,z,.625-j*.024,.625-j*.024,.58,Math.PI/2)
  }
  if(date===3) wagon(-4.2,6.4)
}

// Build vegetation and structures once. The local actors can then change
// without replacing scenery still visible behind them.
const populationSeeds=[]
export function forest(stops,elevation){
  return regionalWoods(stops,elevation,{leaves,fern,sapling,twigFan,meadow,litter,woodHerb,woodGrass,woodLeaf,bark:finishes.bark})
}
export function fixedLandmarks(stops,elevation){
  const world=new T.Group()
  world.userData.hillObstacles=[]
  const names=['Oak Ridge farms','Culp’s Hill rocks','Cemetery Ridge wall','Leister farm buildings','Gettysburg streets']
  for(const [i,anchor] of stops.entries()){
    const group=new T.Group()
    group.name=names[i]
    group.position.set(anchor.x,0,anchor.z)
    const location=i+1
    group.rotation.y=siteYaw(i)
    const height=siteHeight(i,anchor,elevation)
    batches={}
    seed=1863+location
    if(location===5) buildTown(part,height)
    if(location===4){
      buildLeister(part,height)
      buildBarn(part,height)
      // The park records lost fencing, but individual panels are unknown.
      // Keep the same ground cover and random sequence on both dates.
      const lostRails=[]
      fieldRails((shape,tint,x,y,z,...rest)=>{
        const local=x-brian.x
        const inYard=z-brian.z>4 && z-brian.z<9 && Math.abs(local)<(shape==='bark'?11:12)
        if(inYard && shape!=='verge')lostRails.push([shape,tint,x,y,z,...rest])
        else part(shape,tint,x,y,z,...rest)
      },height)
      flush(group)
      for(const damaged of [false,true]){
        batches={}
        if(!damaged)for(const rail of lostRails)part(...rail)
        brianFarm(part,height,damaged)
        const farm=new T.Group()
        farm.name=damaged?'Brian losses':'Brian intact'
        farm.visible=!damaged
        flush(farm)
        group.add(farm)
      }
      batches={}
      brianGrove(part,height,limb)
      groveFloor(part,height)
    }else if(location===1){
      buildMcClean(part,height)
      // Short illustrative run west of the 12th MA and 88th PA markers.
      ridgeWall(part,height,[[-19,32,-21,106]])
    }
    if(location===2){
      for(let i=0;i<125;i++){
        const x=random()*44-22,z=-4-random()*21
        const size=.35+random()*1.8
        const clearance=.5*size+.47
        world.userData.hillObstacles.push([x,z,clearance,clearance])
        // Angular slabs and smaller fragments share the same clearance
        // envelope as the walking routes. Preserve the placement stream.
        const tilt=random(),yaw=random()*6.28
        const key='fieldstone'+i%5
        if(!shapes[key].boundingSphere)shapes[key].computeBoundingSphere()
        const radius=shapes[key].boundingSphere
        const width=.5*size/(radius.radius+radius.center.length())
        part(key,[0xbeb9ac,0x9d9995,0x8e8879,0xafa693][i%4],
          x,height(x,z),z,width,width*(.53+.48*tilt),width*.89,tilt*.45,yaw)
        for(let j=0;j<5;j++){
          const angle=yaw+j*2.4
          const a=x+.38*size*Math.sin(angle),b=z+.38*size*Math.cos(angle)
          const chip=size*(.09+.08*Math.sin(j+tilt)**2)
          part('shale',j%2?0x998b72:0xafa99b,a,height(a,b),b,chip,chip*.83,chip,.7*tilt,angle)
        }
      }
    }
    if(location===3){
      ridgeWall(part,height)
      const intact=[],fallen=[]
      emmitsburgFences(part,height,(...args)=>intact.push(args),(...args)=>fallen.push(args))
      roadMeadow(part,height)
      flush(group)
      for(const damaged of [false,true]){
        const road=new T.Group()
        road.name=damaged?'Emmitsburg gaps':'Emmitsburg intact'
        road.visible=!damaged
        batches={}
        for(const panel of damaged?fallen:intact)part(...panel)
        flush(road)
        group.add(road)
      }
      batches={}
    }
    if(location===1) for(let i=-30;i<=30;i++){
      const x=i*.56
      if(Math.abs(x+8)<1.9) continue
      if(i%4===0){
        part('bark',0xd8b391,x,height(x,-1)+.6,-1,.16,1.45,.16)
        for(let j=0;j<3;j++) part('planks',0xffefd9,x+1.12,height(x,-1)+.4+j*.32,-1,2.28,.1,.1,0,0,Math.atan2(height(x+2.24,-1)-height(x,-1),2.24))
      }
    }
    // Keep actor variation stable when the fixed structures are cached.
    // Preserve the original Ridge cast independently of stone layout.
    populationSeeds[location]=location===3?1940924562:seed
    flush(group)
    const plants=new T.Group()
    plants.name='Vegetation '+location
    group.add(plants)
    batches={}
    const trees=landscape(location,anchor,height,part,limb)
    if(location===3)copseFloor(part,height)
    if(location===2)for(const {x,z,h} of trees){
      const clearance=.022*h+.48
      world.userData.hillObstacles.push([x,z,clearance,clearance])
    }
    flush(plants)
    batches=null
    world.add(group)
  }
  return world
}

// Keep loose debris registered to the interpolated surface during comparison.
// Always evaluate from the original positions to avoid drift on repeated seeks.
// The logs are batched in stacks of four. Seat one course at a time,
// after any trimming for the cutaway. Staggered ends can bear on a
// neighboring stack, so test the full preceding course.
function seatTimbers(soil){
  const shape=shapes.timber,p=shape.attributes.position
  const ray=new T.Raycaster(),point=new T.Vector3()
  ray.ray.direction.set(0,-1,0)
  const material=new T.MeshBasicMaterial()
  let below=[]
  for(let row=0;row<4;row++){
    const course=[]
    for(let i=row;i<batches.timber.length;i+=4){
      const [matrix]=batches.timber[i]
      const log=new T.Mesh(shape,material)
      log.matrixWorld.copy(matrix)
      let gap=Infinity
      const hits=[]
      for(let j=0;j<p.count;j++){
        point.fromBufferAttribute(p,j).applyMatrix4(matrix)
        const e=matrix.elements
        if(point.y>e[13]+e[5]*p.getY(j)-.042)continue
        if(!row){
          gap=Math.min(gap,point.y-soil(point.x,point.z))
          continue
        }
        ray.ray.origin.copy(point).y+=.6
        hits.length=0
        ray.intersectObjects(below,false,hits)
        if(hits.length)gap=Math.min(gap,point.y-hits[0].point.y)
      }
      // Embed the bottom course in the loose bank. A shallow overlap
      // above it accounts for the rough, compressed bark at the joint.
      if(Number.isFinite(gap)){
        matrix.elements[13]-=Math.max(0,gap+(row?.012:.036))
        log.matrixWorld.copy(matrix)
      }
      course.push(log)
    }
    below=course
  }
  material.dispose()
}

function dressEarthwork(soilHeight){
  const [u,v]=canteenSpot
  // Seat the lowest point on the same triangles as the trench floor.
  const shell=shapes.canteen.attributes.position
  const q=new T.Vector3(),tilt=new T.Euler(-Math.PI/2,0,.74)
  let base=-Infinity
  for(let i=0;i<shell.count;i++){
    q.fromBufferAttribute(shell,i).applyEuler(tilt)
    base=Math.max(base,soilHeight(u+q.x,v+q.z)-q.y)
  }
  part('canteen',0xffffff,u,base,v,1,1,1,tilt.x,tilt.y,tilt.z)
  for(let i=-30;i<=30;i++){
    const x=i*.56
    if(i%5===0 && Math.abs(i)<=10){
      for(let j=0;j<4;j++){
        const n=i*17+j*41
        // Break the repeated end grain and straight seams. Shared end
        // coordinates keep adjacent sections aligned over the hillside.
        const edge=k=>k+.42*Math.sin(k*1.73+j*3.79)
        const left=edge(x-1.4),right=edge(x+1.4)
        const z=a=>-.82+.083*Math.sin(a*1.54)+.026*Math.cos(n)
        const y=a=>height(a,z(a))+.176*j+.044*Math.cos(a*1.7+j*.57)
        const vector=new T.Vector3(right-left,y(right)-y(left),z(right)-z(left))
        const length=vector.length()
        const rotation=new T.Quaternion().setFromUnitVectors(up,vector.normalize())
          .multiply(new T.Quaternion().setFromAxisAngle(up,n))
        const roll=new T.Euler().setFromQuaternion(rotation)
        const diameter=.208+.023*Math.sin(n)
        part('timber',[0xcaad92,0xffe1b2,0xc9b8a5,0xe7c093][(j+Math.abs(i))%4],
          (left+right)/2,(y(left)+y(right))/2,(z(left)+z(right))/2,
          diameter,length+.012,diameter,roll.x,roll.y,roll.z)
      }
    }
    if(Math.abs(x)<6) for(let j=0;j<10;j++){
      const a=x+random()*.53,b=-1.49-random()*.61
      const size=.06+.23*(.5+.5*Math.sin(a*7+b*37))**2
      part('shale',[0xc6af91,0x907860,0xa29280,0x7f6b56][j%4],
        a,soilHeight(a,b)-size*.12,b,size*1.27,size*.82,size,random(),random())
    }
  }
  // Local randomness keeps ground dressing independent of the actors.
  let debris=1742
  const next=()=>((debris=(Math.imul(1664525,debris)+1013904223)>>>0)/4294967296)
  // Small clustered fragments collect at either foot of the cut.
  let fragments=316
  const chip=()=>((fragments=(Math.imul(1664525,fragments)+1013904223)>>>0)/4294967296)
  for(let i=0;i<47;i++){
    const x=(chip()-.5)*10.6,z=.45+(i%2?1:-1)*(.39+.29*chip())-.08*Math.sin(x*1.94)
    for(let j=0;j<6;j++){
      const a=x+.36*(chip()-.5),b=z+.23*(chip()-.5)
      const size=(.027+.091*chip())/(1+.36*j)
      part('shale',[0x98755a,0xa99176,0x785a48][j%3],
        a,soilHeight(a,b)-.09*size,b,size*1.21,size*.76,size,chip(),chip()*6)
    }
  }
  // Irregular stone outcrops, fallen twigs and chips from the wooded slope.
  for(let cluster=0;cluster<9;cluster++){
    const cx=-5.9+cluster*1.42+next()*.64,cz=-1.24-next()*.47
    for(let k=0;k<7;k++){
      const a=cx+(next()-.5)*1.04,b=cz+(next()-.5)*.59
      const size=(.13+.37*next())*(1-k*.085)
      part('fieldstone'+((k+cluster)%5),[0x918578,0xa99c86,0x756959][k%3],
        a,soilHeight(a,b)+size*.038,b,size*1.23,size*.74,size,.47*next(),next()*6,.64*next()-.32)
    }
  }
  for(let i=0;i<76;i++){
    const x=11.8*(next()-.5),z=next()*3.7-1.89
    const angle=next()*6.28,span=.045+next()**2*.32
    let a=x,b=z
    for(let j=0;j<3;j++){
      const u=a+span*Math.cos(angle+.23*next())/3,v=b+span*Math.sin(angle+.23*next())/3
      limb(a,soilHeight(a,b)+.009,b,u,soilHeight(u,v)+.009,v,.025-j*.005,0x8a6849)
      a=u;b=v
    }
  }
  for(let i=0;i<460;i++){
    const a=12.8*(next()-.5),b=next()*4.25-2.14
    const size=.026+next()**3*.084
    const y=soilHeight(a,b)
    if(i%3===0){
      const yaw=next()*Math.PI*2
      const rise=soilHeight(a+size*Math.cos(yaw),b-size*Math.sin(yaw))-y
      part('litter',i%2?0xab824e:0x82633b,a,y+.005,b,size,size,size,0,yaw,Math.atan2(rise,size))
    }else part('shale',i%2?0x83654c:0xba9879,a,y,b,size,.65*size,size*.88,next(),next())
  }
}

let roots
const hillCover=[]
let hillAmount=1
function bindHillCover(soilHeight){
  for(const mesh of field.children){
    if(!/^(canteen|shale|litter|fieldstone[0-4]|limb)$/.test(mesh.name))continue
    const data=mesh.instanceMatrix.array
    const full=new Float32Array(mesh.count),rise=new Float32Array(mesh.count)
    for(let i=0;i<mesh.count;i++){
      const k=16*i,x=data[k+12],z=data[k+14]
      full[i]=data[k+13]
      rise[i]=soilHeight(x,z)-soilHeight(x,z,0)
    }
    mesh.computeBoundingSphere()
    mesh.boundingSphere.radius+=.65
    hillCover.push({mesh,full,rise})
  }
}
// Parked equipment at headquarters uses the same clock as the ridge,
// but has its own mesh indices and terrain frame.
let headquarters
function addHeadquarters(farm){
  const yard=new T.Group()
  yard.name='Leister equipment'
  yard.position.set(farm.north,0,farm.east)
  yard.rotation.y=-Math.PI/2
  const originalHeight=height,contactStart=groundContacts.length
  height=farm.height
  batches={}
  horse(-6.7,2.4,0x7c5038)
  const rig=horses.at(-1)
  yard.add(rig.body)
  wagon(-7.8,-3)
  flush(yard)
  height=originalHeight
  const local=Object.fromEntries(yard.children.map(mesh=>[mesh.name,mesh]))
  rig.pose=(parts,bone)=>pose(parts,bone,local)
  updateGroundContacts(0,local.groundShade,groundContacts.splice(contactStart),farm.height)
  headquarters=yard
  field.add(yard)
}
// Match the end of the approach to the next interval. Sample the two
// crest landings from the rendered stones only once per scene build.
function wallFootholds(){
  const wall=field.parent.getObjectByName('Cemetery Ridge wall')
  wall.updateWorldMatrix(true,true)
  const rocks=wall.children.filter(m=>m.name.startsWith('fieldstone'))
  const ray=new T.Raycaster()
  ray.ray.direction.set(0,-1,0)
  // Only the stones under this step need to take part in the contact
  // search. Work in wall coordinates, before the survey rotation.
  function landing(actor,foot,z){
    const nearby=[],matrix=new T.Matrix4()
    const x=actor.x+foot.side*.092*1.15*actor.width
    for(const batch of rocks)for(let j=0;j<batch.count;j++){
      batch.getMatrixAt(j,matrix)
      if(Math.abs(matrix.elements[12]-x)>.78 || Math.abs(matrix.elements[14]-z)>1)continue
      const mesh=new T.Mesh(batch.geometry,batch.material)
      mesh.matrixWorld.multiplyMatrices(batch.matrix,matrix)
      nearby.push(mesh)
    }
    const top=height(x,z)+2
    // Use the actual outsole, including toe rotation. The extruded
    // mesh repeats vertices across triangles, so sample each root once.
    const sole=actor['boot'+foot.side].find(piece=>piece.shape==='sole')
    const base=shapes.sole.attributes.position,point=new T.Vector3()
    const samples=[],seen=new Set()
    for(let i=0;i<base.count;i++){
      if(base.getY(i)>-.0029)continue
      point.fromBufferAttribute(base,i).applyMatrix4(sole.local)
      const key=point.x+','+point.z
      if(seen.has(key))continue
      seen.add(key)
      samples.push([actor.x+point.x*actor.width,point.z])
    }
    for(const along of [-.065,0,.065,.13,.17])
      samples.push([x+actor.width*foot.side*Math.sin(.1)*along,Math.cos(.1)*along])
    let best=Infinity,landing
    for(let step=-4;step<=4;step++){
      const pitch=step*.045,c=Math.cos(pitch),s=Math.sin(pitch)
      let y=height(x,z),support
      for(const [sx,along] of samples){
        ray.ray.origin.set(sx,top,z-.12*s+along*c)
        const hit=ray.intersectObjects(nearby,false)[0]
        if(!hit)continue
        const level=hit.point.y+actor.scale*(along*s+.12*(c-1))
        if(level>y){
          y=level
          support=hit.point
        }
      }
      const score=y+.022*Math.abs(pitch)
      if(score<best){
        best=score
        landing={z,y,pitch,support}
      }
    }
    // Cache both stone facets so the moving contact shadows never
    // need to raycast on a playback frame.
    foot.crest=[-.036,.113].map(offset=>{
      const along=offset*Math.cos(.1)
      ray.ray.origin.set(x+actor.width*offset*foot.side*Math.sin(.1),top,
        z-.12*Math.sin(landing.pitch)+along*Math.cos(landing.pitch))
      const hit=ray.intersectObjects(nearby,false)[0]
      if(!hit)return null
      const n=hit.face.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(hit.object.matrixWorld))
      return n.y>.45?{point:hit.point,dx:-n.x/n.y,dz:-n.z/n.y}:null
    })
    return landing
  }
  return (actor,crest,start,i)=>{
    actor.z=start
    actor.delay=.03+2.48*(.5+.5*Math.sin(i*4.33))
    actor.duration=.53+.037*Math.cos(i)
    // Let some keep moving while others come to rest nearer the wall.
    actor.steps=14+Math.floor(6.95*Math.sin(actor.phase*1.61+i)**2)
    actor.stones=Array.from({length:actor.steps+1},(_,k)=>{
      const foot=actor.feet[k%2?0:1]
      const z=k<=4?T.MathUtils.lerp(start,crest-.69,k/4):
        crest+(k===5?-.058:k===6?.04:.67+(k-7)*actor.length)
      if(k===5 || k===6)return landing(actor,foot,z)
      return {z,y:height(foot.x,z)}
    })
  }
}

function climb({x,z,yaw,steps,length,delay,dx,dz,swayLimit}){
  person(x,z,false,1,true,false,false,0,undefined,0,false,false,actors.length%4!==0)
  const actor=actors.at(-1)
  const grade=(height(x+dx,z+dz)-height(x,z))/(steps*length)
  Object.assign(actor,{steps,length,delay,duration:.48+.035*Math.cos(actor.phase),
    crossing:true,swayLimit,climb:T.MathUtils.clamp(grade*.6,.05,.24)})
  streetPath(actor,yaw,height)
  for(const foot of actor.feet)foot.x=foot.side*.092*1.15*actor.width
}
// These files reach three different stretches of the long wall. Keep
// the original road cast and let each group encounter the line on its
// own clock. Nothing here places those files in the separate breach.
function ridgeArrival(files){
  const stations=[[41.7,45.6,47.2],[77.4,79.3,81.6],[141.76,147.39]]
  const point=new T.Vector3(),frame=new T.Matrix4()
  for(const [group,positions] of stations.entries()){
    const file=files.slice(group*12,group*12+12)
    const arrival=Math.min(...file.map(a=>a.arrival))
    // A standing observer in a space between the defenders. Look at
    // the center of the file rather than bobbing with any single boot.
    const north=[44.45,80.38,145.56][group]
    const post={north,east:wallEast(north)+[2.65,2.53,2.23][group],file}
    const shots=[]
    for(const [i,north] of positions.entries()){
      const east=wallEast(north)+.93+.12*Math.sin(north)
      person(north,east,true,-1,false,false,false,.05*Math.sin(north),undefined,.15+.035*Math.cos(north),false,false,true)
      const guard=actors.at(-1)
      guard.longScene=true
      const time=arrival-4.1+i*.78+.19*Math.sin(north*2)
      markVolley(guard,time)
      shots.push(fieldShots.at(-1))
    }
    for(const [i,actor] of file.entries()){
      actor.post=post
      const shot=shots[i%shots.length]
      const distance=(walkingClock(actor,shot.time)-actor.delay-.5)*actor.length/actor.duration
      point.set(0,1.52*actor.scale+actor.ground(0,distance),distance)
        .applyMatrix4(actor.march.frame(distance,frame))
      const range=point.distanceTo(shot.point)
      actor.reactions=[{onset:shot.time+range/343+.073+.025*actor.phase,
        strength:.52+.28*Math.sin(actor.phase*2)**2,side:Math.sign(point.x-shot.point.x),recovery:.55+.065*actor.phase}]
      // After the last foot has settled, lower the hips between the
      // planted boots. Keep the turn and lean unique to each walker.
      actor.coverAt=actor.delay+(actor.steps+1)*actor.duration+.44+.12*Math.sin(actor.phase)
      actor.coverDepth=.17+.15*Math.cos(actor.phase*2)**2
      actor.watchSide=actor.roadSide
      actor.arrival=Math.ceil(actor.coverAt+2.9)
    }
  }
  fieldShots.sort((a,b)=>a.time-b.time)
}

export function buildScene(location,elevation,date=location,moment,soilHeight=elevation,farm=null,hillObstacles=[]){
  if(headquarters){
    for(const mesh of headquarters.children)if(mesh.isInstancedMesh)mesh.dispose()
    headquarters=null
  }
  for(const rig of horses) rig.dispose()
  horses.length=0
  if(roots){
    roots.geometry.dispose()
    roots.material.dispose()
    roots=null
  }
  hillCover.length=0
  hillAmount=1
  if(parkedTeam)for(const mesh of parkedTeam.children)if(mesh.isInstancedMesh)mesh.dispose()
  parkedTeam=waterCarrier=null
  westernBattery?.dispose()
  westernBattery=null
  recoilRigs.length=0
  carriageTracks.active.value=false
  for(const run of carriageTracks.runs.value)run.z=0
  groundContacts.length=0
  vehicle=null
  traceTeam(null,groundContacts,0)
  roadDust=null
  looseSoil=null
  impressions=null
  field.children.forEach(mesh=>{if(mesh.isInstancedMesh) mesh.dispose()})
  field.clear()
  for(const key of Object.keys(actorMeshes)) delete actorMeshes[key]
  for(const {source} of levels) source.dispose()
  sections.length=0
  levels.length=0
  actors.length=0
  bearer=colorBearer=null
  height=elevation
  seed=populationSeeds[location]
  batches={}
  fieldShots.length=0
  if(location>3 && location!==7)background=backgroundScene(location,field,height,date,moment,crowdDetail)
  if(location===7){
    seed=7302
    westernSlope(part,height,person,date,moment,climb,summitGrowth,time=>{
      const guard=actors.at(-1)
      guard.summit=true
      if(time!==undefined)markVolley(guard,time)
    })
    if(date===2 && moment?.id==='featured'){
      fieldShots.sort((a,b)=>a.time-b.time)
      for(const actor of actors){
        if(actor.volley!==undefined)continue
        // Climbers use a rotated stride frame. Recover the listener's
        // hillside coordinates at each cue before comparing distances.
        const basis=actor.origin?.elements
        let range=Infinity,near,side
        for(const shot of fieldShots){
          const t=walkingClock(actor,shot.time)
          const travel=basis?actor.length*T.MathUtils.clamp((t-actor.delay)/actor.duration-.5,0,actor.steps):0
          const x=basis?basis[12]+travel*basis[8]:actor.x
          const z=basis?basis[14]+travel*basis[10]:actor.z
          const dx=shot.point.x-x,dz=shot.point.z-z
          const distance=Math.hypot(dx,dz,shot.point.y-height(x,z)-1.48)
          if(distance>=range)continue
          range=distance
          near=shot
          side=Math.sign(basis?basis[0]*dx+basis[2]*dz:dz)
        }
        if(Math.cos(actor.phase*3.41)<-.24 || range>55)continue
        actor.reactions=[{onset:near.time+range/343+.08+.028*actor.phase,
          strength:(.52+.22*Math.cos(actor.phase))*(1-range/95),side,recovery:.68+.066*actor.phase}]
      }
      muzzleLight.name='Summit flash'
      muzzleLight.distance=2.8
      field.add(muzzleLight)
    }
    background=backgroundScene(location,field,height,date,moment,crowdDetail,fieldShots)
    flush()
    batches=null
    animateFigures(0)
    return
  }
  if(location===6){
    // The farm and grove are permanent meshes in the Leister coordinate frame.
    batches=null
    return
  }
  if(location===5){
    // Illustrative street activity. The named residents in the captions
    // are not represented by these anonymous figures.
    for(let i=0;i<(moment?.residents??(date===1?14:date===2?7:10));i++){
      const x=date===1?(i%5-2)*1.8+random()*.44:12+(i%4)*2.7+random()*.5
      const z=date===1?-3-Math.floor(i/5)*4.4+random()*.46:3-Math.floor(i/4)*5.2+random()*.5
      person(x,z,false,1,true,false,true)
      residentRoute(actors.at(-1),i,date,height)
    }
    if(moment?.withdrawal){
      // Keep the illustrative stream clear of the resident routes.
      for(const [x,z,yaw,duration,delay] of crossings){
        person(x,z,true,1,true)
        const actor=actors.at(-1)
        Object.assign(actor,{steps:40,duration,delay,crossing:true})
        streetPath(actor,yaw,height)
      }
    }
    for(const [x,z,yaw,duration,delay,outfit] of yorkRoutes(date,moment?.id)){
      person(x,z,false,1,true,false,true,0,outfit)
      const actor=actors.at(-1)
      Object.assign(actor,{steps:29,duration,delay,crossing:true})
      streetPath(actor,yaw,height)
    }
    impressions=streetImpressions(actors,height)
    field.add(impressions.mesh)
    if(date>1){
      wagon(-8,1)
      horse(-8,4.25,0x72402d)
      reliefSupplies(date)
    }
    flush()
    animateFigures(0)
    batches=null
    return
  }
  if(location===4){
    if(date>=2){
      horse(-6.7,2.4,0x7c5038)
      if(date===2) horse(-8.4,3.6,0x462e23)
      else wagon(-7.8,-3)
    }
    flush()
    animateFigures(0)
    batches=null
    return
  }
  if(location===1){
    wagon(-8,1,date!==3)
    horse(-8,4.2,0x74442e,date!==3)
    if(date===1) horse(-13,1.7,0x463631)
    else reliefSupplies(date)
  }
  if(location===3 && date===3)ridgeScenery(moment?.id==='midday')
  if(location===3 && date>=2){
    wagon(-8,1+ridgeWagonOffset)
    horse(-8,4.25+ridgeWagonOffset,0x72402d)
  }
  if(location===2 && date>=2 && moment?.works!==false){
    dressEarthwork(soilHeight)
    seatTimbers(soilHeight)
  }
  // The populations illustrate a sequence, not a count from the historical record.
  const population=moment?.count??[[24,0,0],[8,24,16],[8,18,24]][location-1][date-1]
  for(let i=0;i<population;i++){
    const x=(i%12-5.5)*1.04+random()*.35
    const row=Math.floor(i/12)
    if(location===1) person((i%4-1.5)*1.25+random()*.28,(Math.floor(i/4)*1.48)+random()*.18,true,1,true)
    else if(location===2){
      const z=date===1?1.9+random()*2.6:date===3?2.05+row*2.3+random()*1.35:1.65+row*1.6+random()*.7
      // Turn a few pairs partway toward one another without disturbing
      // the seed sequence used for clothing and the surrounding figures.
      const first=[2,7,16].find(n=>i===n || i===n+1)
      const paired=first!==undefined && first+1<population
      const reply=paired && i!==first
      const neighbor=actors[i-1]
      const depth=reply?neighbor.z+T.MathUtils.clamp(z-neighbor.z,-.24,.24):z
      const bend=date>=2 && moment?.works!==false && !paired && i!==5 && i%3!==0?.11+.11*Math.sin(i*5)**2:0
      person(x,depth,true,-1,false,false,false,paired?(reply?.81:-.81):0,undefined,bend)
      if(reply)pairGlance(neighbor,actors[i],first===2?.45:first===7?4.17:7.54)
    }else{
      const offset=random()*.7
      // Distribute the existing cast along the wall. Keep the selected
      // portrait and the random wardrobe sequence stable across shots.
      const cornerCount=moment?.id==='evening'?4:8
      if(date===3 && i>=population-cornerCount){
        const j=i-(population-cornerCount)
        const north=135.6+j*1.8+.28*Math.sin(3*j)
        const east=wallEast(north)+1.05+offset+(j%3===1?1.35:0)
        person(north,east,true,-1,false,false,false,0,undefined,j%3===0?.18:moment?.id==='midday'?.065:0,false,j===2)
      }else if(date===3 && moment?.id==='midday'){
        const low=.062+.135*Math.sin(2.19*i+.38)**4
        person(x,row*1.6+offset,true,-1,false,false,false,.26*Math.sin(i*4),undefined,low)
      }else if(date===3 && (moment?.advance || moment?.id==='crossing')){
        // Two short exchanges break up the row at the arrival viewpoint.
        // Keep each pair in its own row and the reply within sight.
        const first=[3,9].find(n=>i===n || i===n+1)
        const paired=first!==undefined && first+1<population-cornerCount
        const reply=paired && i!==first
        const neighbor=actors.at(-1)
        const depth=reply?neighbor.z+T.MathUtils.clamp(offset-neighbor.z,-.18,.18):row*1.6+offset
        const bend=!paired && i!==5 && i%3!==1?.1+.12*Math.sin(i*2.7)**2:0
        const withdraw=moment.id==='crossing'
        // Keep the same rifles in hand through the cut to the withdrawal.
        // Only unpaired men in the front rank rise for this passage.
        const rifle=row===0 && bend>0
        person(x,depth,true,-1,withdraw,false,false,paired?(reply?.68:-.68):0,undefined,withdraw?0:bend,withdraw,false,rifle)
        if(rifle && !withdraw)markVolley(actors.at(-1),3.28+.19*i+.18*Math.cos(i*4))
        if(withdraw){
          // Reconstruct the last planted pose even on direct chapter entry.
          const actor=actors.at(-1),turn=actor.pivotStep
          const rest=actor.body.clone()
          turn.pitch=bend?plantedStance({...actor,rest,bend},12):0
          turn.sway=actor.body.elements[8]*(actor.body.elements[12]-x)+
            actor.body.elements[10]*(actor.body.elements[14]-depth)
          turn.height=actor.body.elements[13]
          actor.body.copy(rest)
        }
        else if(reply)pairGlance(neighbor,actors.at(-1),first===3?5.2:.62)
      }else person(x,row*1.6+offset,true)
      if(date===3 && moment?.id==='midday'){
        const actor=actors.at(-1)
        actor.reactions=[]
        // Select a few local events per person without disturbing the wardrobe seed.
        ridgeSmoke.forEach(([start,north,east],k)=>{
          const distance=Math.hypot(north-actor.x,east-actor.z)
          const response=.5+.5*Math.sin(actor.phase*7+k*4.32+i)
          if(distance>85 || response<.53)return
          actor.reactions.push({
            onset:start+distance/343+.09+.04*actor.phase,
            strength:response*(1-distance/145),side:Math.sign(north-actor.x),
            recovery:.64+.14*actor.phase
          })
        })
      }
    }
  }
  if(location===1 && date===1 && moment?.id==='featured'){
    // Leave the walking column near the farm road in its original order.
    // Separate pairs crouch against the east face of the wall.
    for(let i=0;i<40;i++){
      const z=40+i*1.47+.36*random()
      const x=-19-2*(z-32)/74+.95+random()*.4+(i%5===3?.85:0)
      const bend=.14+.102*random()
      person(x,z,true,-1,false,false,false,1.13+random()*.44,undefined,bend,false,false,true)
      const actor=actors.at(-1)
      if(i%5!==3)markVolley(actor,6.25+.064*i+.32*Math.sin(actor.phase))
    }
  }
  if(location===2 && moment?.defense){
    // Place the first rank on the triangulated floor rather than the DEM.
    // Keep an opening opposite the near end of the trench camera.
    const ground=height
    height=soilHeight
    for(const [i,x] of hillRank.entries()){
      const z=.51-.082*Math.sin(x*1.94)-.046*Math.cos(4.83*x)
      person(x,z,true,-1,false,false,false,.025,undefined,.16+.04*Math.cos(i*1.27),false,false,true)
      const time=3.3+((i*3+date)%7)*.91+.18*Math.sin(i*7)
      markVolley(actors.at(-1),time)
    }
    height=ground
    if(date===2 && hillObstacles.length){
      for(const path of ascentRoutes(hillObstacles,true))climb(path)
    }
  }
  if(location<=2 && fieldShots.length){
    for(const actor of actors){
      if(actor.rest && !actor.walking && actor.held)actor.nearby=nearbyReports(actor,fieldShots)
    }
  }
  if(location<=3 && moment?.id!=='fences')background=backgroundScene(location,field,height,date,moment,crowdDetail,fieldShots)
  // A few anonymous crew members stay clear of the moving wheels.
  // Append them after the infantry to preserve the existing portrait seeds.
  const crews=recoilRigs.map(({x,z,start})=>({north:x,east:z,start,west:false}))
  if(crews.length)crews.push(...westernGuns)
  for(const {north:x,east:z,start,west} of crews){
    const sign=west?-1:1
    for(const [dx,dz,turn,bend] of [[-1.46,.32,-1.08,.07],[-1.18,2.23,-.52,.052],[1.54,3.18,.73,.08]]){
      // Break up repeated silhouettes along the flanks. Keep the inside
      // crew outside the wheel track through the entire recoil stroke.
      const spread=west && (x<82 || x>109)?1:0
      const lateral=dx+Math.sign(dx)*spread*(.23+.21*Math.sin(x+dz))
      const depth=dz+spread*.47*Math.sin(x*.89+dx)
      const bearing=turn+spread*.32*Math.cos(x*.71+dz)
      person(x+sign*lateral,z+sign*depth,!west,-sign,false,false,false,bearing,undefined,bend,false,false,false,true)
      const gunner=actors.at(-1)
      gunner.shot=start
      gunner.reactions=[{onset:start+.06,strength:.72,side:Math.sign(-dx),recovery:.88+.06*gunner.phase}]
      if(west)for(const other of westernGuns){
        const range=Math.hypot(other.north-gunner.x,other.east+1.44-gunner.z)
        if(other.start===start || range>19 || Math.abs(other.start-start)<1.4)continue
        gunner.reactions.push({onset:other.start+range/343+.075+.019*gunner.phase,
          strength:.42*(1-range/29),side:Math.sign(gunner.x-other.north),recovery:.47})
      }
    }
  }
  const continuation=location===3 && date===3 && moment?.id==='crossing'
  // Entry, withdrawal and the climb over stone use local foot clocks.
  // Keep expressions, breathing, flags and weapons on the 24-second clock.
  if(continuation)for(const actor of actors)actor.poseOffset=12
  const footholds=continuation?wallFootholds():null
  const overWall=[]
  if(location===3 && date===3 && (!moment || moment.advance || continuation))for(let i=0;i<76;i++){
    const lateral=random(),offset=random()
    const corner=i>=64
    const leading=i>=8 && i<=29
    if(!corner && !leading){
      // One illustrative color bearer in the following rank. Continue
      // the cloth and arm clock at the cut, as the legs already do.
      const carriesColors=i===47
      person((i%38-18.5)*1.15+lateral*.6,-23-Math.floor(i/38)*2-offset*1.1,
        false,1,true,false,false,0,undefined,0,false,carriesColors)
      const follower=actors.at(-1)
      // Keep the ranks moving through the second chapter. A file shares
      // a ground speed, while stride length sets each person's cadence.
      // Leave room behind the crouching line and the adjacent front rank.
      const file=i%38
      const rear=i>=38
      const behindCover=file>=8 && file<=29
      const standOff=behindCover?4.6:rear?4.2:2.1
      const limit=(wallEast(follower.x)??-1)-standOff
      const speed=.82+.039*Math.sin(file*1.42)+.024*Math.cos(file*.53)
      follower.steps=Math.floor((limit-follower.z)/follower.length)
      follower.duration=follower.length/speed
      follower.delay=.42+.21*Math.sin(file*.76)+(rear?.36:0)
      follower.passageOffset=continuation?12:0
      follower.approach=true
      continue
    }
    // A short illustrative passage at the surviving wall, with staggered
    // arrivals. Plan backwards from each final stance, so even the longest
    // stride comes to rest clear of the sloping stonework.
    // Shift small groups together. Bound the change between neighbors
    // so that even opposite extremes of the random jitter stay separated.
    const lane=corner?i-64:i-8
    const drift=Math.sin(lane*1.32)*(corner?.39:.22)
    const north=corner?132.6+lane*1.39+drift+lateral*.31:
      (i-18.5)*1.15+drift+lateral*.29
    const boundary=wallEast(north)
    const end=(boundary??-1)-.98-offset**2*(corner?3.1:2.15)
    const steps=13+Math.floor(6*lateral)
    // Alternate slung and hand-carried rifles. Leave both arms free
    // for the people balancing on the stones in the next passage.
    const carrying=(i<15 || i>22) && i%3!==0
    person(north,end-steps*.42,false,1,true,false,false,0,undefined,0,false,false,carrying)
    const actor=actors.at(-1)
    actor.steps=steps
    actor.z=end-steps*actor.length
    if(continuation)actor.poseOffset=12
    // Some figures are already mid-stride at the opening of the passage.
    actor.approach=true
    // A few nearby walkers react, with different delays and recovery.
    // Keep the foot clock continuous through the next chapter.
    if(!continuation && !corner && i%4!==0){
      const shot=fieldShots.reduce((best,cue)=>!best ||
        Math.abs(cue.point.x-north)<Math.abs(best.point.x-north)?cue:best,null)
      if(shot)actor.reactions=[{onset:shot.time+.12+.29*lateral+Math.abs(actor.z-shot.point.z)/343,
        strength:.45+.49*offset,side:Math.sign(north-shot.point.x),recovery:.32+.43*lateral}]
    }
    actor.delay=-1.17+2.46*offset
    actor.duration=.47+.064*Math.cos(actor.phase)
    actor.wallPassage=i>=15 && i<=22?i-15:null
    // Settle behind the wall once the trailing boot lands.
    // Use the uncut clock for both chapters.
    if(actor.wallPassage===null || !continuation){
      actor.coverAt=actor.delay+(steps+1)*actor.duration+.12+.46*lateral
      actor.coverDepth=.17+.19*(1-offset)
      actor.watchSide=lane%2?1:-1
      if(actor.wallPassage!==null)actor.riseAt=10.48+.55*lateral
    }
    if(continuation && actor.wallPassage!==null){
      footholds(actor,boundary,end,i-15)
      overWall.push(actor)
    }else{
      actor.atWall=true
      if(continuation)actor.delay-=12
    }
  }
  // Two nearby pairs exchange a glance once both men have stepped
  // clear. Cue from their routes so seeking never depends on prior poses.
  if(overWall.length)for(const [a,b] of [[0,1],[5,6]]){
    const left=overWall[a],right=overWall[b]
    const clear=actor=>actor.delay+9.2*actor.duration
    const start=Math.max(clear(left),clear(right))+(a===0?.22:1.04)
    const first=clear(left)<clear(right)?left:right
    const route=({delay,duration,stones,steps,x})=>({delay,duration,stones,steps,x})
    left.regroup={start,side:1,lead:left===first,partner:route(right)}
    right.regroup={start,side:-1,lead:right===first,partner:route(left)}
  }
  if(location===3 && date===3 && (moment?.advance || continuation))roadDust=bootDust()
  if(location===3 && moment?.id==='fences'){
    for(const [i,route] of roadRoutes().entries()){
      const {x,z,yaw}=route
      // Vary the number of steps per metre without letting shorter
      // strides fall behind. Keep the prints and dust on the foot clock.
      const length=.439+.027*Math.sin(i*2.4+.8)
      const steps=Math.ceil(17.5/length)
      climb({x,z,yaw,steps,length,delay:-.16,dx:Math.sin(yaw)*steps*length,dz:Math.cos(yaw)*steps*length})
      const actor=actors.at(-1)
      actor.duration=length*(.358/.448)
      actor.roadSide=i%2?-1:1
      actor.march=roadMarch(route,height)
      actor.ground=actor.march.elevation
      actor.steps=Math.floor(actor.march.distance/length)
      actor.arrival=Math.ceil(actor.delay+(actor.steps+1)*actor.duration+.36)
      for(const foot of actor.feet)foot.roadFrame=new T.Matrix4()
    }
    ridgeArrival(actors.filter(a=>a.march))
    background=backgroundScene(location,field,height,date,moment,crowdDetail,fieldShots)
    const events=[]
    impressions=streetImpressions(actors,height,(x,y,z,time,actor,step)=>{
      const dirt=1-T.MathUtils.smoothstep(Math.abs(roadOffset(x,z)),2.35,3.67)
      if(dirt<=0)return false
      events.push({x,y,z,time,dirt,phase:actor.phase+step*2.4})
      return true
    })
    field.add(impressions.mesh)
    roadDust=dustClouds(events)
  }
  if(recoilRigs.length)teamDrivers()
  if(vehicle){
    roadDust=wagonDust(vehicle,groundContacts)
    person(-8.91,5.32,false,1,true,true)
    for(let i=0;i<12;i++) part('lead',0x8b6240,-8,1,5,.018,.1,.018)
  }
  flush()
  if(location===2 && batches.timber){
    bindHillCover(soilHeight)
    roots=bankRoots(soilHeight)
    field.add(roots)
  }
  if(location===2 && fieldShots.length && ['predawn','evening'].includes(moment?.id)){
    muzzleLight.name='Hill flash'
    muzzleLight.distance=2.8
    field.add(muzzleLight)
  }
  if(recoilRigs.length){
    const events=[]
    recoilDust(events,recoilRigs,height)
    buildWesternBattery(events)
    roadDust=dustClouds(events,'Carriage dust')
    looseSoil=soilSpray(events)
    addLimberTeam()
    muzzleLight.name='Ridge flash'
    muzzleLight.distance=5.6
    field.add(muzzleLight)
    carriageTracks.active.value=true
  }
  if(farm)addHeadquarters(farm)
  batches=null
  animateFigures(0)
}

export function fadeScene(t,sun){
  lightBlend=t
  muzzleLight.intensity=flashPower*t
  if(roots && hillAmount!==t){
    roots.morphTargetInfluences[0]=1-t
    roots.material.opacity=t
    if(roots.material.transparent!==(t<1)){
      roots.material.transparent=t<1
      roots.material.needsUpdate=true
    }
  }
  if(hillAmount!==t){
    for(const {mesh,full,rise} of hillCover){
      for(let i=0;i<mesh.count;i++)mesh.instanceMatrix.array[16*i+13]=full[i]-(1-t)*rise[i]
      mesh.instanceMatrix.needsUpdate=true
    }
    hillAmount=t
  }
  background.fade(t,sun)
  reflectedDay.value=t*T.MathUtils.smoothstep(sun?.y??1,-.06,.28)
  contact.opacity=t
  if(impressions)impressions.mesh.material.opacity=t
  if(roadDust)roadDust.material.uniforms.amount.value=t
  for(const surface of [material,detailed,skinSurface,facialHair,meadow,woodLeaf,leaves,sprays,...new Set(Object.values(finishes)),...horses.map(rig=>rig.body.material)]){
    if(surface===finishes.shopGlass){surface.opacity=t;continue}
    if(surface.transparent!==(t<1)){
      surface.transparent=t<1
      surface.needsUpdate=true
    }
    surface.opacity=t
  }
  leaves.alphaTest=.38*t
}
export {sway}

// Look at the front row, including the changing position of the July 1 walkers.
export function guidonPoint(aspect){
  const compact=1-T.MathUtils.smoothstep(aspect,1.08,1.65)
  return [bearer.x+.16,bearer.z-.12,2.06+.48*compact,Math.PI-.38,3.64+.31*compact,.31]
}
export function colorsPoint(aspect){
  const e=colorBearer.body.elements
  const compact=1-T.MathUtils.smoothstep(aspect,1.36,1.98)
  return [e[12]+.47-.32*compact,e[14]+.23,1.97+.37*compact,-.38,
    Math.max(5.6,5.1/aspect),.14]
}
// Project the pose actually on screen, including the front ranks that
// use individual skeletons instead of the distant instanced batches.
// The original 36 road links must keep their indices. Append the
// surrounding ranks in section, wave, row and lane order.
export function marchPositions(emit){
  for(const actor of actors)if(actor.roadSide)
    emit(actor.body.elements,12,false,null,actor,actor)
  background.marchPositions(emit)
}
export function formationPositions(emit){
  for(const [name,union] of [['Distant figures',false],['Union line',true]]){
    const mesh=field.getObjectByName(name)
    if(!mesh)continue
    for(let i=0;i<mesh.count;i++)emit(mesh.instanceMatrix.array,i*16+12,union,null,mesh)
  }
  for(const actor of actors)if(!actor.handler && !actor.dress)emit(actor.body.elements,12,actor.union,actor.wallPassage,actor)
}
// Foreground eyes have separate articulated matrices. For instanced
// ranks, apply the same head and torso rotations as the crowd shader.
const eyeFrame=new T.Matrix4(),otherEye=new T.Vector3()
const axisX=new T.Vector3(1,0,0),axisY=new T.Vector3(0,1,0),axisZ=new T.Vector3(0,0,1)
export function formationEye({source,data,index},point){
  if(source.gaze){
    const eyes=actorMeshes.globe.instanceMatrix.array
    point.fromArray(eyes,source.gaze[0].index*16+12)
    return point.lerp(otherEye.fromArray(eyes,source.gaze[1].index*16+12),.5)
  }
  const {bearing,posture,gesture}=source.geometry.attributes
  const i=(index-12)/16
  const roll=gesture.getZ(i),lean=posture.getY(i)
  const trait=T.MathUtils.euclideanModulo(bearing.getW(i)*5.83+gesture.getW(i)*3.79,1)-.5
  point.set(0,1.605-1.49,.076*(1+.108*trait))
    .applyAxisAngle(axisX,posture.getZ(i)).applyAxisAngle(axisY,-bearing.getX(i))
  point.y+=1.49-.96+.023+.024*trait
  point.z+=.016+.061*lean
  point.applyAxisAngle(axisZ,roll).applyAxisAngle(axisY,-posture.getX(i)).applyAxisAngle(axisX,lean)
  point.y+=.96
  point.x+=(.032+.012*posture.getW(i))*T.MathUtils.clamp(roll*20,-1,1)
  return point.applyMatrix4(eyeFrame.fromArray(data,index-12))
}
// Follow the center of the eight routes across the wall. Average their
// positions to absorb individual strides without stateful camera smoothing.
export function passageCenter(){
  let x=0,z=0,count=0
  for(const a of actors)if(Number.isInteger(a.wallPassage)){
    x+=a.body.elements[12]
    z+=a.body.elements[14]
    count++
  }
  return [x/count,z/count]
}
export function crowdPoint(){return background.subject()}
// Frame the same two standing figures on either side of their midpoint.
// The view follows the perpendicular of the line joining their feet.
export function pairPoint(aspect){
  const a=actors[2],b=actors[3]
  const dx=b.x-a.x,dz=b.z-a.z
  const width=Math.hypot(dx,dz)+.92
  return [(a.x+b.x)/2,(a.z+b.z)/2,.79*(a.scale+b.scale),
    Math.atan2(dz,-dx),Math.max(1.52,1.19*width/aspect),.12]
}
export function figurePoint(day){
  if(day===7){
    const walker=actors.find(a=>a.climb && a.held)
    const [x,,z]=walker.body.elements.slice(12,15)
    return [x,z,1.28,1.28,2.14,.08]
  }
  const actor=actors[day===5?0:day===1?21:5]
  const origin=new T.Vector3().setFromMatrixPosition(actor.body)
  if(day===5) return [origin.x,origin.z,.97,.37,3.2]
  return [origin.x,origin.z,1.49*actor.scale,day===1?.21:Math.PI-.27,1.43]
}

const trackFrame=new T.Matrix4(),trackPoint=new T.Vector3()
export function ridgeLandings(emit){
  background?.landings(emit)
  // Rebuild the compressed strips from the original axle each frame.
  // The pressure texture uses east and south coordinates.
  for(const {x,z,travel,wheels} of recoilRigs){
    const steps=Math.ceil(travel/.105)
    for(let i=0;i<=steps;i++){
      const east=z+travel*i/Math.max(steps,1)
      for(const {u} of wheels)emit(east,-u,1)
      for(const edge of [-.09,.09])emit(east+2.1,-x+edge,1)
    }
  }
  for(const a of actors)if(a.march){
    const step=Math.floor(a.phaseStep)
    for(let k=Math.min(step,a.steps);k>=Math.max(1,step-5);k--){
      const distance=k*a.length
      const pressure=1-T.MathUtils.smoothstep(a.phaseStep-k,.85,5)
      trackPoint.set(a.feet[k%2?0:1].x,0,distance+.05*a.scale)
        .applyMatrix4(a.march.frame(distance,trackFrame))
      emit(trackPoint.z,-trackPoint.x,pressure)
    }
  }else if(a.atWall){
    const step=Math.floor(a.phaseStep)
    for(let k=Math.min(step,a.steps);k>=Math.max(1,step-5);k--){
      const age=a.phaseStep-k
      const pressure=1-T.MathUtils.smoothstep(age,.85,5)
      if(pressure>0)emit(a.z+k*a.length+.05*a.scale,-a.feet[k%2?0:1].x,pressure)
    }
  }
}

const contactPoint=new T.Vector3()
export function footsteps(previous,emit){
  function place(foot,actor,support){
    if(support)contactPoint.copy(support)
    else contactPoint.set(foot.x,foot.y-.12*actor.scale,foot.z)
    if(actor.origin)contactPoint.applyMatrix4(foot.roadFrame??actor.origin)
    contactPoint.applyMatrix4(field.matrixWorld)
    emit(contactPoint,foot.side,actor.phase,support?'stone':null)
  }
  for(const actor of actors)if(actor.walking){
    if(actor.stones && actor.phaseStep+1e-10>=4 && actor.phaseStep<9){
      wallContacts(actor,previous,place)
      continue
    }
    const foot=plantedFoot(actor,walkingClock(actor,previous))
    if(foot)place(foot,actor)
  }
  background.footsteps(previous,place)
}
