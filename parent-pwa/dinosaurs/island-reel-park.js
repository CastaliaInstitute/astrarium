import * as THREE from '../vendor/three.module.js';
import { aviaryRoad, crossingEnds, eastRoad, frontGateSite, gateDriveway, parkLandmarks, parkRoad, roadCurve } from './island-geography.js';
export { frontGateSite };
import { reelGroundHeight } from './island-reel-walk.js';

const material = (color, roughness=.8, metalness=0) => new THREE.MeshStandardMaterial({color,roughness,metalness});
const concrete = material(0xaba38b);
const stone = material(0x615a48);
const post = material(0x344a49,.59,.32);
const timber = material(0x7a6751);
const roof = material(0x40656a,.51,.36);
const fascia = material(0xd9c9a4,.69,.08);
const glass = material(0x2b5964,.28,.32);
const tread = material(0x636a56);
const bronze = material(0xb88957,.55,.25);
const beacon = new THREE.MeshStandardMaterial({ color:0xffcf85,emissive:0xf39747,emissiveIntensity:.64 });
const boxGeometry = new THREE.BoxGeometry(1,1,1);
const tubeGeometry = new THREE.CylinderGeometry(1,1,1,9);
const up = new THREE.Vector3(0,1,0);

function box(parent, x,y,z, width,height,depth, coat) {
  const mesh = new THREE.Mesh(boxGeometry,coat);
  mesh.position.set(x,y,z);
  mesh.scale.set(width,height,depth);
  mesh.castShadow=true;
  mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh;
}

function beam(parent, [ax,ay,az], [bx,by,bz], radius, coat, round=false) {
  const delta = new THREE.Vector3(bx-ax,by-ay,bz-az);
  const mesh = new THREE.Mesh(round?tubeGeometry:boxGeometry,coat);
  mesh.position.set((ax+bx)*.5,(ay+by)*.5,(az+bz)*.5);
  mesh.quaternion.setFromUnitVectors(up,delta.clone().normalize());
  mesh.scale.set(radius,delta.length(),radius);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function road(scene,detail) {
  const points=[], indices=[], uvs=[];
  for(const path of [parkRoad,eastRoad,aviaryRoad]){
    const route=roadCurve(path);
    const steps=Math.ceil(route.getLength()/1.1);
    const first=points.length/3;
    const columns=5;
    for(let i=0;i<=steps;i++){
      const point=route.getPointAt(i/steps);
      const tangent=route.getTangentAt(i/steps);
      for(let j=0;j<columns;j++){
        const across=j/(columns-1);
        const offset=(across-.5)*(path===aviaryRoad?4.7:6);
        const x=point.x+tangent.z*offset, z=point.z-tangent.x*offset;
        points.push(x,reelGroundHeight(x,z)+.17,z);
        uvs.push(across,i/steps);
        const index=first+i*columns+j;
        if(i&&j)indices.push(index-columns-1,index-columns,index-1,index-columns,index,index-1);
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const gravel=detail(new THREE.MeshStandardMaterial({color:0x827f66,roughness:.98,side:THREE.DoubleSide}),8.2,.66);
  const prepare=gravel.onBeforeCompile.bind(gravel);
  const key=gravel.customProgramCacheKey();
  gravel.customProgramCacheKey=()=>key+':road-tracks';
  gravel.onBeforeCompile=shader=>{
    prepare(shader);
    shader.vertexShader='varying float roadAcross;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nroadAcross=uv.x;');
    shader.fragmentShader='varying float roadAcross;\n'+shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      float patches=grain(texturePoint*.61);
      float lateral=abs(roadAcross-.5+(patches-.5)*.10);
      float ruts=1.-smoothstep(.028,.087,abs(lateral-.178));
      float verge=smoothstep(.32,.50,lateral+(patches-.5)*.13);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.65,.62,.54),ruts*(.30+patches*.44));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.68,.80,.56),verge*.77);
      roughnessFactor-=ruts*.15;
    `);
  };
  const lane=new THREE.Mesh(geometry,gravel);
  lane.receiveShadow=true;
  scene.add(lane);
}

function weatheredConcrete(detail) {
  const coat=detail(concrete.clone(),7.8,.37);
  const prepare=coat.onBeforeCompile.bind(coat);
  const key=coat.customProgramCacheKey();
  coat.customProgramCacheKey=()=>key+':bridge-pier';
  coat.onBeforeCompile=shader=>{
    prepare(shader);
    shader.vertexShader='varying float pierHeight;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\npierHeight=position.y+.5;');
    shader.fragmentShader='varying float pierHeight;\n'+shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      vec3 p=texturePoint;
      float runoff=grain(p*vec3(5.5,.20,5.5));
      float spots=grain(p*2.3);
      float staining=smoothstep(.43,.79,runoff)*(.34+.66*spots);
      float base=1.-smoothstep(.08,.35+spots*.24,pierHeight);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.48,.49,.42),staining*.62);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.062,.077,.042),base*(.34+.58*spots)*.76);
      roughnessFactor=mix(roughnessFactor,.56,base*.47);
    `);
  };
  return coat;
}

function bridge(scene,detail) {
  const [start,end]=crossingEnds;
  const path=new THREE.Vector3(end[0]-start[0],0,end[1]-start[1]);
  const distance=path.length();
  const crossing=new THREE.Group();
  crossing.name='Eastern River Crossing';
  crossing.position.set(start[0],0,start[1]);
  crossing.rotation.y=Math.atan2(-path.z,path.x);
  scene.add(crossing);
  const a=reelGroundHeight(...start)+.25, b=reelGroundHeight(...end)+.35;
  const height=x=>THREE.MathUtils.lerp(a,b,x/distance)+1.2*Math.sin(Math.PI*x/distance);
  const pierCoat=weatheredConcrete(detail);
  const deckCoat=detail(tread.clone(),5.4,.52);
  for(let i=0;i<16;i++){
    const x=i/16*distance, next=(i+1)/16*distance;
    const mid=(x+next)*.5;
    const deck=box(crossing,mid,height(mid)-.4,0,(next-x)+.07,.79,6.25,deckCoat);
    deck.rotation.z=Math.atan2(height(next)-height(x),next-x);
    for(const side of [-1,1]){
      beam(crossing,[x,height(x)+1.03,side*3.0],[next,height(next)+1.03,side*3.0],.16,post);
      beam(crossing,[x,height(x)+.23,side*3.0],[next,height(next)+.23,side*3.0],.11,post);
      box(crossing,x,height(x)+.54,side*3.0,.19,1.09,.19,post);
    }
    if(i%2===0){
      const wy=height(x);
      const centerX=start[0]+path.x*x/distance,centerZ=start[1]+path.z*x/distance;
      for(const side of [-1,1]){
        const offset=side*2;
        const bottom=reelGroundHeight(centerX-path.z/distance*offset,centerZ+path.x/distance*offset)-.6;
        const depth=wy-bottom-.35;
        if(depth>.25)box(crossing,x,bottom+depth*.5,offset,.9,depth,1,pierCoat);
      }
      box(crossing,x,wy-.87,0,1.23,.48,5.45,pierCoat);
    }
    if(i%4===0) box(crossing,x+.4,height(x)+.01,0,1.85,.022,.10,fascia);
  }
}

function roofFacet(group, width, depth, y, ridge) {
  const a=width*.5,b=depth*.5;
  const points=[-a,y,-b,0,y+ridge,-b,-a,y,b,0,y+ridge,b,a,y,-b,a,y,b];
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setIndex([0,2,1,1,2,3,1,3,4,4,3,5]);
  geometry.computeVertexNormals();
  const cap=new THREE.Mesh(geometry,roof);
  cap.castShadow=true;
  cap.receiveShadow=true;
  group.add(cap);
  beam(group,[-a,y,-b],[-a,y,b],.24,fascia);
  beam(group,[a,y,-b],[a,y,b],.24,fascia);
  beam(group,[0,y+ridge,-b],[0,y+ridge,b],.15,post,true);
  for(const z of [-b,b]){
    beam(group,[-a,y,z],[0,y+ridge,z],.23,fascia);
    beam(group,[0,y+ridge,z],[a,y,z],.23,fascia);
  }
}

function wing(station, x,z, angle, width, depth, height) {
  const frame=new THREE.Group();
  frame.position.set(x,0,z);
  frame.rotation.y=angle;
  station.add(frame);
  box(frame,0,.17,0,width+.4,.33,depth+.4,fascia);
  box(frame,0,height*.5,0,width*.89,height,depth*.79,stone);
  for(const side of [-1,1]){
    box(frame,0,height*.58,side*depth*.405,width*.89,height*.53,.12,glass);
    for(let px=-width*.43;px<=width*.45;px+=2.25){
      box(frame,px,height*.56,side*depth*.423,.17,height*.91,.2,fascia);
    }
    box(frame,side*width*.45,height*.56,0,.12,height*.50,depth*.72,glass);
    box(frame,0,height*.94,side*depth*.42,width*.95,.22,.32,fascia);
  }
  roofFacet(frame,width+2.4,depth+2.0,height+.28,1.35);
}

function station(scene) {
  const {x,z}=parkLandmarks.station;
  const deckY=Math.max(...[[x-18,z],[x+15,z],[x,z-14],[x,z+13]]
    .map(p=>reelGroundHeight(...p)))+.40;
  const deck=new THREE.Group();
  deck.name='Central Lagoon Visitor Station';
  deck.position.set(x,deckY,z);
  deck.rotation.y=Math.PI-.12;
  scene.add(deck);
  box(deck,0,-.55,0,42,1.1,25,concrete);
  box(deck,0,-.14,-15,28,.34,7,timber);
  for(const col of [-17,-8,8,17]){
    for(const row of [-10,10]){
      const angle=deck.rotation.y;
      const wx=x+col*Math.cos(angle)+row*Math.sin(angle);
      const wz=z-col*Math.sin(angle)+row*Math.cos(angle);
      const bottom=reelGroundHeight(wx,wz)-.55-deckY;
      const depth=-bottom;
      if (depth>.1) box(deck,col,bottom*.5,row,1.33,depth,1.33,stone);
    }
  }
  wing(deck,-10,0,-.13,15.5,14.5,4.35);
  wing(deck,11,1.8,.18,15,12.3,4.04);
  wing(deck,0,1,0,9.5,9.3,5.2);
  for(const side of [-1,1]){
    for(const cx of [-13,-7,0,7,13]){
      box(deck,cx,.61,side*12.25,.18,1.23,.18,post);
      if(cx!==13) beam(deck,[cx,.97,side*12.25],[cx+6,.97,side*12.25],.10,post);
    }
    box(deck,side*12.5,.38,-10.6,2.6,.78,.79,bronze);
  }
  for(const lx of [-12,0,12]){
    box(deck,lx,1.82,-17.7,.19,3.63,.19,post);
    box(deck,lx,3.63,-17.7,.94,.22,.38,beacon);
  }
}

function pier(scene) {
  const root=new THREE.Group();
  root.name='Southwest Arrival Pier';
  root.position.set(-234,4.1,210);
  root.rotation.y=.17;
  scene.add(root);
  box(root,-22.5,-.18,0,49,.45,7.5,timber);
  box(root,-45,-.12,0,10.4,.46,16.4,timber);
  for(let px=-46;px<=0;px+=6.55){
    for(const side of [-1,1]){
      const x=root.position.x+px*Math.cos(.17);
      const z=root.position.z-px*Math.sin(.17)+3.2*side;
      const bottom=reelGroundHeight(x,z)-.5-root.position.y;
      beam(root,[px,bottom,3.2*side],[px,.17,3.2*side],.30,stone,true);
      box(root,px,.48,side*3.46,.21,.97,.21,post);
      if(px<-7) beam(root,[px,.9,side*3.46],[px+6.55,.9,side*3.46],.12,post);
    }
  }
  const ramp=box(root,7,2.35,0,18,.44,7.2,tread);
  ramp.rotation.z=.28;
  const shelter=new THREE.Group();
  shelter.position.set(-43,0,0);
  root.add(shelter);
  for(const x of [-3,3]) for(const z of [-3,3]) box(shelter,x,1.6,z,.26,3.2,.26,post);
  roofFacet(shelter,7.8,8.2,3.21,1.1);
  for(const z of [-6.6,6.6]) box(root,-47.6,.38,z,.7,.77,.68,beacon);
}

export function buildParkStructures(scene,detail) {
  road(scene,detail);
  bridge(scene,detail);
  station(scene);
  pier(scene);
}

export function buildFrontGate(scene, footprint, detail, addSign=gateSign) {
  const root=new THREE.Group();
  root.name='Saurian Safari front gate';
  // The apron faces the coast. The gate opens inland toward Raptor Ridge.
  root.rotation.y=Math.PI/2;
  const x=frontGateSite.x*footprint, z=frontGateSite.z*footprint;
  let deck=-Infinity;
  for(let dx=-9;dx<=38;dx+=2){
    for(let dz=-10;dz<=10;dz+=2){
      deck=Math.max(deck,reelGroundHeight((x+dx)/footprint,(z+dz)/footprint));
    }
  }
  deck+=.24;
  root.position.set(x,deck,z);
  scene.add(root);
  const masonry=detail(material(0x51483f,.98),5.4,.72);
  const cap=detail(material(0x746a58,.93),3.6,.51);
  const apron=detail(material(0x595747,.94),4.7,.96);
  const pillars=material(0x332e29,.84);
  const wood=[0x493528,0x563b2a,0x624533,0x483728,0x594739].map(color=>detail(material(color,.88),8.2,.46));
  const iron=material(0x33302b,.55,.55);
  box(root,0,-3,14.5,19,5.6,47,cap);
  box(root,0,-.095,14.5,18.85,.19,46.8,apron);
  const access=new THREE.CatmullRomCurve3([
    new THREE.Vector3(0,0,-8.5),
    ...gateDriveway.map(([px,pz])=>new THREE.Vector3((frontGateSite.z-pz)*footprint,0,(px-frontGateSite.x)*footprint))
  ]);
  const roadPoints=[], roadIndices=[],columns=7;
  for(let i=0;i<=60;i++){
    const u=i/60;
    const point=access.getPoint(u), tangent=access.getTangent(u);
    const width=THREE.MathUtils.lerp(4.6,2.9,u);
    for(let j=0;j<columns;j++){
      const offset=width*(2*j/(columns-1)-1);
      const px=point.x+tangent.z*offset,pz=point.z-tangent.x*offset;
      const terrain=reelGroundHeight((x+pz)/footprint,(z-px)/footprint)-deck;
      roadPoints.push(px,THREE.MathUtils.lerp(.012,terrain+.2,THREE.MathUtils.smoothstep(u,0,.49)),pz);
      const k=i*columns+j;
      if(i&&j)roadIndices.push(k-columns-1,k-columns,k-1,k-columns,k,k-1);
    }
  }
  const accessGeometry=new THREE.BufferGeometry();
  accessGeometry.setAttribute('position',new THREE.Float32BufferAttribute(roadPoints,3));
  accessGeometry.setIndex(roadIndices);
  accessGeometry.computeVertexNormals();
  const lane=new THREE.Mesh(accessGeometry,apron);
  lane.receiveShadow=true;
  root.add(lane);
  for(const side of [-1,1]){
    box(root,side*8.85,.045,14, .105,.09,44,fascia);
    for(let i=0;i<7;i++){
      const width=3.45-i*.20;
      const block=box(root,side*(8.55-i*.1),i*1.82+.9,-.1,width,1.82,3.4-i*.17,i===0?pillars:masonry);
      block.rotation.y=side*.024;
    }
    box(root,side*7.95,12.77,-.1,2.24,.46,2.32,cap);
    let previous=[side*8.9,0,-.43];
    const height=8;
    const cables=[.65,1.5,2.35,3.2,4.05,4.9,5.75,6.6,7.55];
    for(let i=0;i<14;i++){
      const px=side*(11+i*3.15);
      const pz=-.43+Math.max(0,i-5)*(side<0?3.65:-1.20);
      const terrain=reelGroundHeight((x+pz)/footprint,(z-px)/footprint)-deck;
      const y=terrain;
      box(root,px,y+height*.5,pz,.32,height,.41,iron);
      for(const h of cables){
        beam(root,[previous[0],previous[1]+h,previous[2]],[px,y+h,pz],.038,iron,true);
        box(root,px,y+h,pz+.20,.40,.14,.18,fascia);
      }
      previous=[px,y,pz];
    }
  }
  box(root,0,9.83,-.11,14.5,1.28,1.45,masonry);
  addSign(root);
  const doors=[-1,1].map(side=>{
    const hinge=new THREE.Group();
    hinge.name=side<0?'Left gate leaf':'Right gate leaf';
    hinge.position.set(side*7.06,0,.02);
    root.add(hinge);
    for(let i=0;i<13;i++){
      const h=8.34+(i%3)*.035;
      box(hinge,-side*(i+.5)*.54,h*.5+.20,0,.526,h,.36,wood[(i*7+side+6)%wood.length]);
    }
    for(const y of [.52,4.10,8.32])box(hinge,-side*3.49,y,.24,7,.25,.22,wood[0]);
    beam(hinge,[-side*.26,.7,.24],[-side*6.74,7.99,.24],.28,wood[2]);
    for(const y of [1.25,4.6,7.45]){
      box(hinge,-side*.36,y,.33,.77,.17,.13,iron);
      box(hinge,-side*.07,y,.27,.22,.68,.28,iron);
    }
    return hinge;
  });
  const lamps=[];
  const flame=new THREE.MeshStandardMaterial({color:0xff9451,emissive:0xff4915,emissiveIntensity:2.1,roughness:.83});
  const flameShape=new THREE.ConeGeometry(.15,1,7);
  for(const side of [-1,1]){
    for(const y of [3.5,6.1,11.55]){
      const px=side*(8.62-y*.048);
      box(root,px,y,1.70,.32,.48,.39,iron);
      const glow=new THREE.Mesh(flameShape,flame);
      glow.position.set(px,y+.35,1.89);
      glow.rotation.z=side*.12;
      root.add(glow);
      lamps.push(glow);
    }
  }
  return {
    x,y:deck,z,
    pose(time,opening){
      doors.forEach((door,index)=>{door.rotation.y=(index===0?1:-1)*opening*1.49;});
      lamps.forEach((lamp,index)=>{lamp.scale.y=.43+.08*Math.sin(time*13.2+index*2.4);});
    },
  };
}

function gateSign(root){
  const title=document.createElement('canvas');
  title.width=1024;
  title.height=256;
  const ctx=title.getContext('2d');
  ctx.fillStyle='#241d19';
  ctx.fillRect(0,0,1024,256);
  ctx.strokeStyle='#ad7857';
  ctx.lineWidth=8;
  ctx.strokeRect(14,14,996,228);
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  for(const [label,y,size] of [['SAURIAN',104,112],['SAFARI',186,88]]){
    ctx.font='900 '+size+'px Georgia, serif';
    ctx.strokeStyle='#ffe2a2';
    ctx.lineWidth=5;
    ctx.strokeText(label,512,y);
    ctx.fillStyle='#c84d28';
    ctx.fillText(label,512,y);
  }
  const image=new THREE.CanvasTexture(title);
  image.colorSpace=THREE.SRGBColorSpace;
  const arch=new THREE.Mesh(new THREE.PlaneGeometry(9.8,2.45),
    new THREE.MeshStandardMaterial({map:image,roughness:.81,emissive:0xa36541,emissiveMap:image,emissiveIntensity:.11}));
  arch.position.set(0,10.05,.68);
  root.add(arch);
}
