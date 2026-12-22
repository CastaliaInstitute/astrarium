import {jawOpening} from './browse-motion.js';
import {browseSite} from './brachiosaurus-grove.js';
import * as T from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { DRACOLoader } from '../vendor/DRACOLoader.js';
import { addLagoonLight } from './island-reel-water-light.js';
import { addFlightFeathers } from './island-reel-plumage.js';
import { sculptSauropod } from './island-reel-sauropod.js';
import { animatedModels } from './animated-models.js';
import { habitats } from './island-habitats.js';
import { clamp, crossingEnds, hash, landscape, lagoon, riverDistance, terrainSegments, terrainSize } from './island-geography.js';
import { createResidentWalk, reelGroundHeight } from './island-reel-walk.js';

export const islandFootprintScale = 2;
// Preserve cruising speed and chase distance as the route grows.
export const flightDuration = Math.round(102*islandFootprintScale/1.28);
const viewSamples=flightDuration*4+1;
const elevation = (x,z) => landscape(x/islandFootprintScale,z/islandFootprintScale);
const terrainCells=terrainSegments+1;
const heightCache=new Float64Array(terrainCells*terrainCells).fill(NaN);
function terrainVertex(x,z) {
  const column=Math.round((x+terrainSize*.5)*terrainSegments/terrainSize);
  const row=Math.round((z+terrainSize*.5)*terrainSegments/terrainSize);
  if(column<0||column>=terrainCells||row<0||row>=terrainCells)return landscape(x,z);
  const index=row*terrainCells+column;
  if(Number.isNaN(heightCache[index])) heightCache[index]=landscape(x,z);
  return heightCache[index];
}
const groundHeight = (x,z) => reelGroundHeight(x/islandFootprintScale,z/islandFootprintScale,terrainVertex);
const lagoonEllipse = (x,z)=>((x/islandFootprintScale-lagoon.x)/lagoon.rx)**2+
  ((z/islandFootprintScale-lagoon.z)/lagoon.rz)**2;
const waypoints = [
  [-438,84,344],[-370,62,280],[-282,34,194],[-280,24,96],[-298,18,23],
  [-269,13,-41],[-208,14,-67],[-139,16,-57],[-66,14,-60],[0,15,-94],
  [49,18,-169],[113,16,-218],[174,15,-205],[182,18,-142],[129,17,-73],
  [111,15,-18],[96,14,43],[132,15,97],[154,17,140],[103,17,157],
  [63,12,142],[33,10.6,127],[0,10.4,116],[-37,10.3,112],[-72,13,99],
  [-120,21,65],[-160,39,-4],[-161,55,-90],[-144,75,-152],[-109,101,-207],[-62,123,-248],
];
// Waypoints over the lagoon specify absolute height. Elsewhere the flight
// follows the terrain with the listed vertical clearance.
const route = new T.CatmullRomCurve3(waypoints.map(([x,height,z],index) => new T.Vector3(
  x*islandFootprintScale, index >= 21 && index <= 24 ? height : Math.max(index < 2 ? height : 0, landscape(x,z)+height), z*islandFootprintScale
)));
route.arcLengthDivisions = (waypoints.length-1)*64;
const lengths = route.getLengths();
const totalLength = lengths[lengths.length-1];
const fraction = index => lengths[index*64] / totalLength;
const intervals = [
  ['canopy',4,7],['plains',7,10],['ridge',10,14],['bluff',14,17],
  ['river',17,20],['lagoon',21,24],
];

export function flightChapters() {
  const next = intervals.map(([id,start])=>({
    id,name:habitats.find(habitat=>habitat.id===id).name,
    start:Math.floor(fraction(start)*flightDuration),
  }));
  return [{name:'Pacific approach',start:0}, ...next,
    {id:'volcano',name:'Northern volcano',start:Math.floor(fraction(26)*flightDuration)}];
}

const bridgeStart=new T.Vector2(...crossingEnds[0]).multiplyScalar(islandFootprintScale);
const bridgeRun=new T.Vector2(...crossingEnds[1]).multiplyScalar(islandFootprintScale).sub(bridgeStart);
const bridgeTop=Math.max(...crossingEnds.map(end=>reelGroundHeight(...end)))+2.5;
const bridgeDelta=new T.Vector2();
function clearBridge(point, clearance) {
  bridgeDelta.set(point.x,point.z).sub(bridgeStart);
  const t=clamp(bridgeDelta.dot(bridgeRun)/bridgeRun.lengthSq(),0,1);
  const distance=bridgeDelta.addScaledVector(bridgeRun,-t).length();
  const blend=1-T.MathUtils.smoothstep(distance,13,58);
  point.y+=Math.max(0,bridgeTop+clearance-point.y)*blend;
}

const cameraTarget=new T.Vector3();
const clearanceRate=24;
// Sample the terrain under the hull's swept footprint. The clearance profile
// starts the climb before the hill reaches the nose and eases back afterward.
const groundLift=(()=>{
  const count=flightDuration*clearanceRate+1;
  const minimum=new Float32Array(count);
  for(let i=0;i<count;i++){
    const point=route.getPointAt(i/(count-1));
    let highest=-Infinity;
    for(let z=-7;z<=7;z+=1.4){
      for(let x=-7;x<=7;x+=1.4){
        if(Math.hypot(x,z)>7.25)continue;
        highest=Math.max(highest,groundHeight(point.x+x,point.z+z));
      }
    }
    minimum[i]=Math.max(0,highest+4.25-point.y);
  }
  const radius=Math.round(clearanceRate*1.25);
  return minimum.map((value,index)=>{
    for(let offset=-radius;offset<=radius;offset++){
      const neighbor=minimum[index+offset]??0;
      const weight=1-T.MathUtils.smoothstep(Math.abs(offset),0,radius);
      value=Math.max(value,neighbor*weight);
    }
    return value;
  });
})();

function routeWithGroundClearance(u){
  const point=route.getPointAt(u);
  const sample=u*(groundLift.length-1);
  const index=Math.floor(sample);
  point.y+=T.MathUtils.lerp(groundLift[index],groundLift[index+1]??groundLift[index],sample-index);
  return point;
}

function follow(time,camera,ship){
  const u=clamp(time/flightDuration,0,1);
  const point=routeWithGroundClearance(u);
  const tangent=route.getTangentAt(u);
  const rear=routeWithGroundClearance(clamp(u-.013*102/flightDuration,0,1));
  const forward=new T.Vector3(tangent.x,0,tangent.z).normalize();
  const right=new T.Vector3(forward.z,0,-forward.x);
  clearBridge(point,10);
  clearBridge(rear,10);
  ship.position.copy(point);
  const overLagoon=lagoonEllipse(point.x,point.z)<.96;
  const dive=overLagoon ? (1-T.MathUtils.smoothstep(point.y,14,22)) : 0;
  // Keep the chase camera at the same depth on entry and exit so the
  // crossing of the surface is an actual camera move.
  camera.position.copy(rear).addScaledVector(forward,-5-5*(1-dive)).addScaledVector(right,4.0);
  camera.position.y=T.MathUtils.lerp(rear.y+6.5,point.y+.25,dive);
  const floor=groundHeight(camera.position.x,camera.position.z);
  camera.position.y=Math.max(camera.position.y,floor+T.MathUtils.lerp(4.0,1.20,dive));
  clearBridge(camera.position,6);
  cameraTarget.copy(point).addScaledVector(forward,13);
  cameraTarget.y=point.y-T.MathUtils.lerp(8,3.2,dive);
  camera.lookAt(cameraTarget);
  const ahead=route.getTangentAt(clamp(u+.007*102/flightDuration,0,1));
  const bank=clamp(forward.x*ahead.z-forward.z*ahead.x,-.23,.23);
  ship.rotation.set(.065*tangent.y,Math.atan2(-tangent.z,tangent.x),bank,'YXZ');
  return overLagoon && camera.position.y<lagoon.y;
}

const aerialTaxa = ['Archaeopteryx','Microraptor'];
const flightPoint=new T.Vector3(),flightPrior=new T.Vector3(),flightAhead=new T.Vector3();

function aerialOrbit(avatar,time,target) {
  const angle=avatar.phase+(time-avatar.encounter)*avatar.rate;
  target.x=avatar.x+avatar.rx*Math.cos(angle);
  target.z=avatar.z+avatar.rz*Math.sin(angle);
  return angle;
}

function aerialAltitude(avatar,angle,x,z) {
  const cruise=avatar.altitude+2.8*Math.sin(angle*2+avatar.phase);
  const canopy=elevation(x,z)+11;
  const difference=cruise-canopy;
  return canopy+.5*(difference+Math.sqrt(difference*difference+9));
}

export function aerialPosition(avatar,time,target) {
  const angle=aerialOrbit(avatar,time,target);
  target.y=aerialAltitude(avatar,angle,target.x,target.z);
  return target;
}

const horizontalDistanceSquared=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;

export function planFliers() {
  const camera=new T.PerspectiveCamera(46,16/9,1,5600);
  const ship=new T.Group();
  const footprints=Array.from({length:viewSamples},(_,index)=>{
    const time=index*.25;
    follow(time,camera,ship);
    camera.updateMatrixWorld();
    return {time,eye:camera.position.clone(),ship:ship.position.clone(),
      projection:new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)};
  });
  const fliers=[], paths=[];
  const p=new T.Vector3(), projected=new T.Vector3();
  for(const [group,encounter] of [21,43,94].map(t=>Math.round(t*flightDuration/102)).entries()){
    const view=footprints[encounter*4];
    const tangent=route.getTangentAt(encounter/flightDuration);
    const normal=new T.Vector3(tangent.z,0,-tangent.x).normalize();
    const forward=new T.Vector3(-normal.z,0,normal.x);
    for(let index=0;index<3;index++){
      const seed=group*3+index;
      const taxon=aerialTaxa[(group+index)%aerialTaxa.length];
      const model=animatedModels.find(item=>item.taxon===taxon);
      let best;
      for(let attempt=0;attempt<120;attempt++){
        const rx=30+24*hash(seed,104+attempt);
        const rz=22+18*hash(seed,208+attempt);
        const phase=2*Math.PI*hash(seed,303+attempt);
        const distance=15+24*hash(seed,401+attempt);
        const lead=25+38*hash(seed,501+attempt);
        const side=hash(seed,601+attempt)<.5?-1:1;
        const avatar={model,encounter,rx,rz,phase,rate:(.13+.055*hash(seed,702+attempt))*side,
          size:2.5+hash(seed,23)*1.1, pace:1.05+.35*hash(seed,38),
          x:view.eye.x+forward.x*lead+normal.x*distance*side-rx*Math.cos(phase),
          z:view.eye.z+forward.z*lead+normal.z*distance*side-rz*Math.sin(phase),
          altitude:view.eye.y-11+12*hash(seed,805+attempt)};
        let secondsVisible=0, nearest=Infinity, valid=true;
        for(let slot=0;slot<footprints.length;slot++){
          const sample=footprints[slot];
          const angle=aerialOrbit(avatar,sample.time,p);
          const shipNear=horizontalDistanceSquared(p,sample.ship)<13**2;
          const eyeRange=horizontalDistanceSquared(p,sample.eye);
          const show=Math.abs(sample.time-encounter)<=4&&eyeRange<=80**2;
          const neighbors=paths.filter(path=>horizontalDistanceSquared(p,path[slot])<6**2);
          if(!shipNear&&eyeRange>=8**2&&!show&&!neighbors.length)continue;
          p.y=aerialAltitude(avatar,angle,p.x,p.z);
          if((shipNear&&p.distanceToSquared(sample.ship)<13**2)||p.distanceToSquared(sample.eye)<8**2||
            neighbors.some(path=>p.distanceToSquared(path[slot])<6**2)){
            valid=false;
            break;
          }
          if(!show) continue;
          const range=p.distanceTo(sample.eye);
          if(range>80) continue;
          projected.copy(p).applyMatrix4(sample.projection);
          if(Math.abs(projected.x)<.84&&Math.abs(projected.y)<.84&&Math.abs(projected.z)<1){
            secondsVisible+=.25;
            nearest=Math.min(nearest,range);
          }
        }
        const score=secondsVisible*10-nearest*.35;
        if(valid&&secondsVisible>1&&(!best||score>best.score))best={...avatar,score};
      }
      if(!best)throw new Error(`No aerial route near ${encounter}s for ${taxon}`);
      fliers.push(best);
      paths.push(footprints.map(({time})=>aerialPosition(best,time,new T.Vector3())));
    }
  }
  return fliers;
}

const flipperDriven=new Set(['Elasmosaurus','Kronosaurus','Liopleurodon','Plesiosaurus','Pliosaurus']);
const marineForward=new T.Vector3();
const marineAxis=new T.Vector3();
const modelRight=new T.Vector3(1,0,0);
const worldRotation=new T.Quaternion(), parentRotation=new T.Quaternion(), bendRotation=new T.Quaternion();

function streamlineNeck(body,neck,time,phase) {
  if(!neck.length)return;
  body.updateWorldMatrix(true,true);
  body.getWorldQuaternion(worldRotation);
  for(const [bone,amount] of neck){
    bone.parent.getWorldQuaternion(parentRotation).invert();
    marineAxis.copy(modelRight).applyQuaternion(worldRotation).applyQuaternion(parentRotation);
    bendRotation.setFromAxisAngle(marineAxis,amount*(1+.08*Math.sin(time*1.22+phase)));
    bone.quaternion.premultiply(bendRotation);
    bone.updateWorldMatrix(false,true);
  }
}

export function marinePosition(avatar,time,point) {
  const {orbit}=avatar;
  const groove=time-orbit.encounter;
  const wave=groove*orbit.rate;
  const angle=orbit.phase+wave+.14*Math.sin(wave);
  const u=orbit.rx*Math.cos(angle),v=orbit.rz*Math.sin(angle);
  const x=avatar.x+u*orbit.cos-v*orbit.sin;
  const z=avatar.z+u*orbit.sin+v*orbit.cos;
  const floor=groundHeight(x,z);
  const depth=orbit.depth+.28*Math.sin(angle*2+orbit.phase);
  return point.set(x,Math.max(floor+orbit.keel,lagoon.y-depth),z);
}

function planMarineResidents(taxa,start,end,viewpoints,models) {
  const residents=[], pathPoint=new T.Vector3(), neighborPoint=new T.Vector3(), projected=new T.Vector3();
  const sampledRoutes=[];
  for(const [index,taxon] of taxa.entries()){
    const size=4+hash(index,16)*5;
    const neckDepth=taxon==='Elasmosaurus'?1.96:taxon==='Plesiosaurus'?2.58:2.68;
    const keel=taxon==='Elasmosaurus'?3.98:taxon==='Plesiosaurus'?2.67:1.45;
    let best;
    for(let attempt=0;attempt<255;attempt++){
      const guide=clamp((index+.5)/taxa.length+(hash(index,attempt+128)-.5)*.39,.04,.96);
      const u=T.MathUtils.lerp(fraction(start),fraction(end),guide);
      const routePoint=route.getPointAt(u), tangent=route.getTangentAt(u);
      const normal=new T.Vector3(tangent.z,0,-tangent.x).normalize();
      const side=hash(index,attempt+515)<.5?-1:1;
      const lateral=side*(17+hash(index,attempt+243)*25);
      const phase=hash(index,attempt+74)*Math.PI*2;
      const heading=Math.atan2(tangent.z,tangent.x)+(hash(index,attempt+618)-.5)*2.4;
      const orbit={phase,rx:11+hash(index,attempt+41)*11,rz:8+hash(index,attempt+166)*6,
        rate:(.12+hash(index,attempt+613)*.067)*side, encounter:u*flightDuration,
        cos:Math.cos(heading),sin:Math.sin(heading),
        depth:neckDepth+hash(index,attempt+374)*.82,keel};
      const dx=orbit.rx*Math.cos(phase), dz=orbit.rz*Math.sin(phase);
      const avatar={model:models.get(taxon),marine:true,size,orbit,
        x:routePoint.x+normal.x*lateral-dx*orbit.cos+dz*orbit.sin,
        z:routePoint.z+normal.z*lateral-dx*orbit.sin-dz*orbit.cos,
        phase:hash(index,353)*Math.PI*2,pace:(flipperDriven.has(taxon)?.73:1.03)+hash(index,27)*.32};
      const samples=[];
      let valid=true,clearance=Infinity,visible=0;
      for(const [j,view] of viewpoints.entries()){
        marinePosition(avatar,j*.25,pathPoint);
        if(pathPoint.y>lagoon.y-.84||lagoonEllipse(pathPoint.x,pathPoint.z)>.89||
            pathPoint.distanceToSquared(view.ship)<(8+size*.61)**2||
            pathPoint.distanceToSquared(view.position)<(3+size*.63)**2){
          valid=false;break;
        }
        for(const [k,other] of residents.entries()){
          neighborPoint.copy(sampledRoutes[k][j]);
          if(pathPoint.distanceToSquared(neighborPoint)<((size+other.size)*.53+1.0)**2){
            valid=false;break;
          }
        }
        if(!valid)break;
        samples.push(pathPoint.clone());
        if(!view.submerged)continue;
        const range=pathPoint.distanceTo(view.position);
        if(range>64)continue;
        projected.copy(pathPoint).applyMatrix4(view.matrix);
        if(Math.abs(projected.x)<.94&&Math.abs(projected.y)<.91&&Math.abs(projected.z)<1){
          clearance=Math.min(clearance,range);
          visible+=.25;
        }
      }
      const score=visible*9-clearance*.42+Math.min(orbit.rx,16)*.16;
      if(valid&&visible>=.75&&(!best||score>best.score))best={avatar,score,samples};
    }
    if(!best)throw new Error(`No clear swim route for ${taxon}`);
    residents.push(best.avatar);
    sampledRoutes.push(best.samples);
  }
  return residents;
}

export function planResidents() {
  const camera=new T.PerspectiveCamera(46,16/9,1,5600);
  const ship=new T.Group();
  const projection=new T.Matrix4();
  const aim=new T.Vector3();
  const viewpoints=Array.from({length:viewSamples},(_,index)=>{
    const submerged=follow(index*.25,camera,ship);
    camera.updateMatrixWorld();
    return {submerged,matrix:projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).clone(),
      position:camera.position.clone(),ship:ship.position.clone()};
  });
  const models = new Map(animatedModels.map(model=>[model.taxon,model]));
  return intervals.flatMap(([id,start,end],habitatIndex) => {
    const {taxa,marine} = habitats.find(habitat=>habitat.id===id);
    if(marine)return planMarineResidents(taxa,start,end,viewpoints,models);
    const placed = [];
    for (const [index,taxon] of taxa.entries()) {
      if(taxon==='Brachiosaurus'){
        placed.push({x:browseSite.x,z:browseSite.z,heading:0,model:models.get(taxon),
          marine:false,browsing:true,size:browseSite.length,phase:0,pace:.24});
        continue;
      }
      const size=id==='canopy'?7+hash(index,7)*9:5+hash(index,9)*6;
      const target=(index+.5)/taxa.length;
      let best;
      for(let attempt=0;attempt<52;attempt++){
        const along=clamp(target+(hash(index,attempt+41)-.5)*.18,.015,.985);
        const u=T.MathUtils.lerp(fraction(start),fraction(end),along);
        const point=route.getPointAt(u);
        const tangent=route.getTangentAt(u);
        const normal=new T.Vector3(tangent.z,0,-tangent.x).normalize();
        const side=hash(index,attempt+113)<.5?-1:1;
        // Keep a few encounters close to the route even on a larger island.
        const distance=index%3===0?16+hash(index,attempt+211)*18:
          (16+hash(index,attempt+211)*62)*islandFootprintScale;
        const x=point.x+normal.x*distance*side, z=point.z+normal.z*distance*side;
        const ground=elevation(x,z);
        const spacing=Math.min(52,...placed.map(other=>
          Math.hypot(x-other.x,z-other.z)-(other.size+size)*.45));
        const terrainPenalty=Math.max(0,13-ground)*9+Math.max(0,ground-point.y+4)*3+Math.max(0,9-riverDistance(x/islandFootprintScale,z/islandFootprintScale))*4;
        const y=groundHeight(x,z);
        const center=new T.Vector3(x,y+size*.2,z);
        // Reserve the entire wander envelope before assigning a habitat
        // position. The extra two metres cover motion between route samples.
        const radius=size*.66+5.5;
        const bottom=y-1.5;
        const top=y+size+2.5;
        const conflicts=(point,horizontal,vertical)=>
          point.y>=bottom-vertical&&point.y<=top+vertical&&
          Math.abs(point.x-x)<radius+horizontal&&Math.abs(point.z-z)<radius+horizontal;
        if(viewpoints.some(view=>conflicts(view.ship,7.1,5.7)||conflicts(view.position,1.1,1.1))) continue;
        let viewTime,viewScore=-Infinity;
        for(const [slot,view] of viewpoints.entries()){
          const range=center.distanceToSquared(view.position);
          if(view.submerged||range>105**2)continue;
          aim.copy(center).applyMatrix4(view.matrix);
          if(Math.abs(aim.x)>=.84||Math.abs(aim.y)>=.89||Math.abs(aim.z)>=1)continue;
          const quality=1-Math.abs(Math.abs(aim.x)-.48)-Math.abs(aim.y)*.45-range/11025;
          if(quality>viewScore){viewScore=quality;viewTime=slot*.25;}
        }
        const score=spacing-terrainPenalty-distance*.075+(viewTime===undefined?-75:viewScore*28);
        if(!best||score>best.score)best={x,z,viewTime,score,heading:Math.atan2(normal.x*side,normal.z*side)};
      }
      if(!best)throw new Error(`No clear habitat position for ${taxon}`);
      placed.push({...best,model:models.get(taxon),marine,size,
        pace:.55+hash(index,109)*.65, phase:hash(index,181+habitatIndex)*Math.PI*2});
    }
    return placed;
  });
}

function detailSkin(material, box, marine, feathered, visibility) {
  const extent=box.getSize(new T.Vector3());
  const scale=1/Math.max(extent.x,extent.y,extent.z);
  material.alphaHash=true;
  material.customProgramCacheKey=()=>`resident-skin-${marine}-${feathered}`;
  material.onBeforeCompile=shader=>{
    shader.uniforms.skinScale={value:scale};
    shader.uniforms.residentVisibility=visibility;
    if(marine)shader.uniforms.marineBodyHeight={value:new T.Vector2(box.min.y+extent.y*.23,box.min.y+extent.y*.51)};
    shader.vertexShader='varying vec3 vSkinPoint; varying vec3 vSkinNormal;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvSkinPoint=position; vSkinNormal=normal;');
    if(!marine&&!feathered){
      shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_pars_fragment>',`
        #include <lights_physical_pars_fragment>
        void RE_Direct_Skin(IncidentLight light, vec3 point, vec3 normal, vec3 eye,
            vec3 clearcoatNormal, PhysicalMaterial skin, inout ReflectedLight reflected) {
          RE_Direct_Physical(light,point,normal,eye,clearcoatNormal,skin,reflected);
          // Approximate shallow scattering around the terminator. Use the
          // shadowed incident light so it cannot brighten an occluded surface.
          float facing=dot(normal,light.direction);
          float wrapped=clamp((facing+.21)/1.21,0.,1.)-max(facing,0.);
          float rim=pow(1.-max(dot(normal,eye),0.),3.);
          float backlit=pow(max(dot(eye,-light.direction),0.),3.);
          vec3 tint=skin.diffuseContribution*vec3(1.0,.66,.43);
          reflected.directDiffuse+=light.color*BRDF_Lambert(tint)*
            (wrapped*.42+rim*backlit*smoothstep(0.,.42,-facing)*.115);
        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Skin
      `);
    }
    shader.fragmentShader=`varying vec3 vSkinPoint;
      varying vec3 vSkinNormal;
      uniform float skinScale;
      uniform float residentVisibility;
      ${marine?'uniform vec2 marineBodyHeight;':''}
      float skinHash(vec3 q){ return fract(sin(dot(q,vec3(39.3,101.7,53.9)))*1587.31); }
      float skinNoise(vec3 p){
        vec3 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(
          mix(mix(skinHash(i),skinHash(i+vec3(1,0,0)),f.x),mix(skinHash(i+vec3(0,1,0)),skinHash(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(skinHash(i+vec3(0,0,1)),skinHash(i+vec3(1,0,1)),f.x),mix(skinHash(i+vec3(0,1,1)),skinHash(i+vec3(1,1,1)),f.x),f.y),f.z);
      }
      ${marine||feathered?'':`
      float scalePlate(vec2 p) {
        vec2 cell=floor(p), local=fract(p);
        float first=10., second=10.;
        for(int y=-1;y<=1;y++){
          for(int x=-1;x<=1;x++){
            vec2 offset=vec2(float(x),float(y));
            vec3 seed=vec3(cell+offset,0.);
            vec2 center=.5+.38*(vec2(skinHash(seed),skinHash(seed+vec3(13.,9.,3.)))*2.-1.);
            vec2 delta=offset+center-local;
            float distanceSquared=dot(delta,delta);
            second=min(second,max(first,distanceSquared));
            first=min(first,distanceSquared);
          }
        }
        return smoothstep(.018,.24,second-first)*(1.-.23*sqrt(first));
      }`}
      `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        vec3 p=vSkinPoint*skinScale;
        float camouflage=skinNoise(p*7.+skinNoise(p*17.)*.85);
        float mottling=skinNoise(p*31.+camouflage);
        float crease=skinNoise(p*21.+camouflage*1.4);
        float seam=0.;
        float relief=mottling*.32+crease*.20;
        ${marine||feathered?'':`
          vec3 cells=p*vec3(108.,132.,94.)+vec3(camouflage,mottling,crease)*1.3;
          float grainVisibility=1.-smoothstep(.32,.9,length(fwidth(cells)));
          if(grainVisibility>.001){
            vec3 weights=pow(abs(normalize(vSkinNormal)),vec3(4.));
            weights/=max(dot(weights,vec3(1.)),.0001);
            float plates=dot(weights,vec3(scalePlate(cells.yz),scalePlate(cells.zx),scalePlate(cells.xy)));
            seam=(1.-plates)*grainVisibility;
            relief-=seam*.27;
          }
        `}
        diffuseColor.rgb*=mix(.72,1.18,camouflage)*mix(.84,1.13,mottling)*(1.-seam*.15);
        ${marine?`float back=smoothstep(marineBodyHeight.x,marineBodyHeight.y,vSkinPoint.y+(mottling-.5)*.085);
          diffuseColor.rgb*=mix(vec3(1.23,1.23,1.16),vec3(.89,.96,.95),back);`:''}
        diffuseColor.a*=residentVisibility;
      `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+${marine?'-.19':'.04'}+(mottling-.5)*.28+seam*.08,.28,.96);
      `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition);
        vec3 tx=cross(sy,normal), ty=cross(normal,sx);
        float det=dot(sx,tx);
        vec2 slope=vec2(dFdx(relief),dFdy(relief));
        float strength=${marine?'.0024':feathered?'.0011':'.0043'};
        normal=normalize(normal-sign(det)*strength*(tx*slope.x+ty*slope.y)/max(abs(det),.00001));
      `);
  };
}

function contactShadow() {
  const geometry=new T.PlaneGeometry(2,2,4,4);
  geometry.rotateX(-Math.PI/2);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,
    uniforms:{opacity:{value:0}},
    vertexShader:`varying vec2 patchUv;
      void main(){patchUv=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float opacity;varying vec2 patchUv;
      void main(){
        float r=length(patchUv);
        float shade=(1.-smoothstep(.09,.99,r))*exp(-r*r*2.4);
        gl_FragColor=vec4(.045,.061,.029,shade*opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;
  mesh.visible=false;
  return {mesh,displacement:geometry.attributes.position.array.slice()};
}

function layContactShadow(shadow,frame,width,length,opacity) {
  const {mesh,displacement}=shadow;
  const vertices=mesh.geometry.attributes.position;
  const {x,z}=frame.position;
  const angle=frame.rotation.y, cosine=Math.cos(angle), sine=Math.sin(angle);
  mesh.position.set(x,0,z);
  for(let i=0;i<vertices.count;i++){
    const lateral=displacement[i*3]*width, forward=displacement[i*3+2]*length;
    const dx=lateral*cosine+forward*sine, dz=-lateral*sine+forward*cosine;
    vertices.setXYZ(i,dx,groundHeight(x+dx,z+dz)+.072,dz);
  }
  vertices.needsUpdate=true;
  mesh.material.uniforms.opacity.value=opacity;
  mesh.visible=opacity>.01;
}

function disposeAvatar(frame) {
  frame.traverse(node=>{
    if(!node.isMesh) return;
    node.geometry.dispose();
    for(const material of [node.material].flat()){
      for(const value of Object.values(material)) if(value?.isTexture) value.dispose();
      material.dispose();
    }
    node.skeleton?.dispose();
  });
}

export function steerResident(avatar,time,target) {
  const {x,z,phase,pace,heading}=avatar;
  if(avatar.browsing){target.set(x,0,z);return heading;}
  const cycle=time*.21*pace+phase;
  const wander=3.3*Math.sin(cycle);
  target.set(x+Math.sin(heading)*wander,0,z+Math.cos(heading)*wander);
  const turn=.5*Math.PI*(1-Math.tanh(5*Math.cos(cycle)));
  return heading+.14*Math.sin(time*.27+phase)+turn;
}

export function createFlight(scene,waterClock = {value:0},canopyShade) {
  const allResidents=planResidents();
  const residents=allResidents.filter(avatar=>!aerialTaxa.includes(avatar.model.taxon));
  const fliers=planFliers();
  let aerialLoading;
  const active=new Map();
  const pending=new Map();
  const swimmers=residents.filter(avatar=>avatar.marine);
  const diveStart=Math.floor(fraction(intervals.find(([id])=>id==='lagoon')[1])*flightDuration);
  const retryAfter=new Map();
  const loader=new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('../vendor/draco/'));
  const gaps=residents.filter((avatar,index)=>!avatar.marine&&index%2===0).map(avatar=>[avatar.x,avatar.z,8,9]);
  for(let u=.13;u<.86;u+=.0065){
    const point=route.getPointAt(u);
    if(point.y-elevation(point.x,point.z)<31) gaps.push([point.x,point.z,17,17]);
  }

  async function add(avatar){
    const {model}=avatar;
    const {scene:body,animations}=await loader.loadAsync(new URL(model.file,import.meta.url).href);
    const box=new T.Box3().setFromObject(body);
    const size=box.getSize(new T.Vector3());
    const frame=new T.Group();
    frame.name=model.taxon;
    const modelLength=Math.max(size.x,size.y,size.z);
    if(body.getObjectByName('neck_lower')&&body.getObjectByName('fore_right_lower'))
      await sculptSauropod(body,modelLength,model.file);
    const scale=avatar.size/modelLength;
    body.scale.setScalar(scale);
    if(avatar.browsing){
      body.scale.set(avatar.size*.14/size.x,browseSite.height/size.y,avatar.size/size.z);
    }
    body.position.y=(avatar.marine||avatar.encounter!==undefined) ? -box.getCenter(new T.Vector3()).y*scale : -box.min.y*body.scale.y;
    // The Elasmosaurus source pose has its body well below its bounding
    // centre. Lift the flipper stroke without moving the planned swim path.
    if(model.taxon==='Elasmosaurus')body.position.y+=.35;
    frame.add(body);
    frame.visible=false;
    const visibility={value:1};
    const airborne=avatar.encounter!==undefined;
    const shadow=!avatar.marine&&!airborne?contactShadow():null;
    if(shadow)scene.add(shadow.mesh);
    body.traverse(node=>{
      if(!node.isMesh) return;
      node.castShadow=true;
      node.receiveShadow=true;
      for(const material of [node.material].flat()){
        detailSkin(material,box,avatar.marine,airborne,visibility);
        if(avatar.marine)addLagoonLight(material,waterClock,islandFootprintScale,lagoon);
        else canopyShade?.apply(material);
      }
    });
    if(airborne)addFlightFeathers(body,avatar.model.taxon,waterClock,avatar.phase,visibility);
    scene.add(frame);
    const mixer=new T.AnimationMixer(body);
    const clip=(avatar.browsing&&animations.find(item=>item.name==='Browse'))||animations.find(item=>/^(walk|swim|flap|locomotion)$/i.test(item.name)) || animations[0];
    const flap=clip?mixer.clipAction(clip).play():null;
    const glideClip=(airborne||avatar.marine)&&animations.find(item=>/^glide$/i.test(item.name));
    const glide=glideClip?mixer.clipAction(glideClip).play():null;
    const steer=(time,target)=>steerResident(avatar,time,target);
    const walk=shadow&&!avatar.browsing?createResidentWalk(body,frame,{
      mixer,clip,size:avatar.size,pace:avatar.pace,phase:avatar.phase,steer,sampleGround:groundHeight,
    }):null;
    const neckProfile=avatar.model.taxon==='Elasmosaurus'?[['neck_0',.56],['neck_1',.27],['head',-.31]]:
      avatar.model.taxon==='Plesiosaurus'?[['neck_base',.23],['neck_middle',.11],['head',-.13]]:[];
    const neck=neckProfile.map(([name,bend])=>[body.getObjectByName(name),bend]).filter(([bone])=>bone);
    const trunk=avatar.marine?body.getObjectByName('trunk'):null;
    const head=avatar.marine?body.getObjectByName('head'):null;
    let headingCorrection=0;
    if(trunk&&head){
      frame.updateMatrixWorld(true);
      head.getWorldPosition(marineForward);
      const root=trunk.getWorldPosition(new T.Vector3());
      marineForward.sub(root);
      headingCorrection=Math.atan2(marineForward.x,marineForward.z)*.72;
    }
    const contactWidth=Math.max(.65,size.x*scale*.52);
    const contactLength=Math.max(.9,size.z*scale*.34);
    active.set(avatar,{frame,mixer,visibility,flap,glide,shadow,contactWidth,contactLength,steer,walk,headingCorrection,body,neck});
  }
  async function prepare(time,landingPosition,viewPosition,interactive){
    if(!interactive)await (aerialLoading??=Promise.all(fliers.map(add)));
    const samples=viewPosition?[viewPosition]:[time-1,time,time+1,time+2].map(t=>t>flightDuration&&landingPosition
      ?landingPosition(t,new T.Vector3()):route.getPointAt(clamp(t/flightDuration,0,1)));
    const distances=new Map();
    const distance=avatar=>{
      if(!distances.has(avatar)){
        let closest=Infinity;
        for(const point of samples){
          const dx=avatar.x-point.x,dz=avatar.z-point.z;
          closest=Math.min(closest,dx*dx+dz*dz);
        }
        distances.set(avatar,Math.sqrt(closest));
      }
      return distances.get(avatar);
    };
    const candidates=residents.filter(avatar=>distance(avatar)<(avatar.marine?181:234));
    const diving=interactive&&(viewPosition?lagoonEllipse(viewPosition.x,viewPosition.z)<1.6:
      time>=diveStart-9&&time<=diveStart+10);
    const watching=viewPosition?.watch;
    const priority=watching?residents.filter(a=>a.browsing):diving?swimmers:[];
    // Prioritize five nearby residents. Keep previous encounters until clear
    // of the camera to avoid swapping animals as the distance order changes.
    // Prefetch animals the camera will pass, including those beyond the next bend.
    const rank=avatar=>{
      const lead=avatar.viewTime-time;
      return !viewPosition&&lead>=-1.5&&lead<=5
        ? -200+Math.abs(lead-1)*20+distance(avatar)*.25 : distance(avatar);
    };
    const needed=watching?priority:interactive?[...priority,...candidates.filter(a=>!priority.includes(a))
      .sort((a,b)=>rank(a)-rank(b)).slice(0,5)]:candidates;
    for(const [avatar,{frame,mixer,shadow,body}] of active){
      if((!watching&&avatar.encounter!==undefined)||needed.includes(avatar))continue;
      if(!watching&&interactive&&frame.visible&&body.visible&&distance(avatar)<260)continue;
      mixer.stopAllAction();
      scene.remove(frame);
      if(shadow){
        scene.remove(shadow.mesh);
        shadow.mesh.geometry.dispose();
        shadow.mesh.material.dispose();
      }
      disposeAvatar(frame);
      active.delete(avatar);
    }
    const missing=(watching?priority:interactive?[...needed,...fliers]:needed)
      .filter(avatar=>!active.has(avatar)&&Date.now()>=(retryAfter.get(avatar)??0));
    if(interactive){
      const jobs=[];
      for(const avatar of missing){
        if(pending.has(avatar))continue;
        if(pending.size>=(diving&&avatar.marine?12:6))break;
        const job=add(avatar).then(()=>{
          active.get(avatar).arrival=0;
          retryAfter.delete(avatar);
        }).catch(error=>{
          retryAfter.set(avatar,Date.now()+15000);
          console.warn('Tour model will retry:',avatar.model.taxon,error);
        }).finally(()=>pending.delete(avatar));
        pending.set(avatar,job);
        jobs.push(job);
      }
      await Promise.all(jobs);
      return;
    }
    for(let i=0;i<missing.length;i+=6){
      await Promise.all(missing.slice(i,i+6).map(add));
    }
  }
  let lastPose;
  const viewVolume=new T.Frustum(),projectionView=new T.Matrix4(),bounds=new T.Sphere();
  function pose(time,camera,cullLand=false) {
    if(cullLand){
      camera.updateMatrixWorld();
      viewVolume.setFromProjectionMatrix(projectionView.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    }
    const delta=lastPose===undefined?0:Math.min(.1,Math.abs(time-lastPose));
    lastPose=time;
    waterClock.value=time;
    for(const [avatar,resident] of active){
      const {frame,mixer,visibility,flap,glide,shadow,contactWidth,contactLength,steer,walk,headingCorrection,body,neck}=resident;
      if(resident.arrival!==undefined)resident.arrival=Math.min(1,resident.arrival+delta/1.35);
      const fade=T.MathUtils.smoothstep(resident.arrival??1,0,1);
      if(avatar.encounter!==undefined){
        aerialPosition(avatar,time,frame.position);
        if(cullLand){
          bounds.center.copy(frame.position);
          bounds.radius=avatar.size*2+4;
          body.visible=viewVolume.intersectsSphere(bounds);
          if(!body.visible){
            frame.visible=frame.position.distanceToSquared(camera.position)<210*210;
            continue;
          }
        }
        const sample=.22;
        aerialPosition(avatar,time-sample,flightPrior);
        aerialPosition(avatar,time+sample,flightAhead);
        flightPoint.copy(flightAhead).sub(flightPrior).multiplyScalar(.5/sample);
        flightAhead.add(flightPrior).addScaledVector(frame.position,-2).multiplyScalar(1/(sample*sample));
        const {x:dx,y:dy,z:dz}=flightPoint;
        const groundspeed=Math.hypot(dx,dz);
        const lateral=(dx*flightAhead.z-dz*flightAhead.x)/Math.max(groundspeed,.1);
        const bank=clamp(Math.atan2(lateral,9.81),-.47,.47);
        const arch=avatar.model.taxon==='Archaeopteryx';
        const envelope=Math.sin(time*(arch?1.16:.84)+avatar.phase)+.22*Math.sin(time*2.73+avatar.phase*.57);
        const climb=clamp(dy/4,-.09,.26);
        const wings=clamp(T.MathUtils.smoothstep(envelope,arch?-.28:.10,.61)+climb,0,1);
        const flutter=.022*Math.sin(time*8.5+avatar.phase)*wings;
        frame.rotation.set(-Math.atan2(dy,groundspeed)+flutter,Math.atan2(dx,dz),bank,'YXZ');
        if(glide&&flap){glide.setEffectiveWeight(1-wings);flap.setEffectiveWeight(wings);}
        const pace=avatar.pace*(arch?1.38:1.18);
        mixer.setTime(time*pace+avatar.phase+.057*Math.sin(time*2.7+avatar.phase));
        visibility.value=fade*(1-T.MathUtils.smoothstep(frame.position.distanceTo(camera.position),140,210));
        frame.visible=visibility.value>0;
        continue;
      }
      const {marine,phase,pace}=avatar;
      // Keep positions and nearby listings current while skipping offscreen leg IK.
      // Walk and mixer poses use absolute time, so re-entry needs no catch-up.
      if(cullLand&&!marine){
        steer(time,frame.position);
        frame.position.y=groundHeight(frame.position.x,frame.position.z);
        bounds.center.copy(frame.position);
        bounds.radius=avatar.size*1.5+5;
        const distance=frame.position.distanceTo(camera.position);
        body.visible=distance<192&&viewVolume.intersectsSphere(bounds);
        if(!body.visible){
          visibility.value=fade*(1-T.MathUtils.smoothstep(distance,140,192));
          frame.visible=visibility.value>0;
          if(shadow)shadow.mesh.visible=false;
          continue;
        }
      }
      if(marine){
        marinePosition(avatar,time,frame.position);
        if(cullLand){
          bounds.center.copy(frame.position);
          bounds.radius=avatar.size*1.5+4;
          body.visible=frame.position.distanceToSquared(camera.position)<90*90&&viewVolume.intersectsSphere(bounds);
          if(!body.visible){
            frame.visible=frame.position.distanceToSquared(camera.position)<90*90;
            continue;
          }
        }
        marinePosition(avatar,time+.075,marineForward).sub(frame.position);
        const {rate,encounter}=avatar.orbit;
        const pitch=-Math.atan2(marineForward.y,Math.hypot(marineForward.x,marineForward.z));
        const roll=Math.sign(rate)*.125+.035*Math.sin(time*pace*2.1+phase);
        frame.rotation.set(T.MathUtils.clamp(pitch,-.26,.26),
          Math.atan2(marineForward.x,marineForward.z)-headingCorrection,roll,'YXZ');
        const stroke=T.MathUtils.smoothstep(Math.sin((time-encounter)*.92+phase),-.72,.48);
        if(glide&&flap){
          const propulsion=.37+.63*stroke;
          glide.setEffectiveWeight(1-propulsion);
          flap.setEffectiveWeight(propulsion);
        }
        mixer.setTime(time*pace+phase);
        streamlineNeck(body,neck,time,phase);
      }else if(walk&&(!cullLand||frame.position.distanceToSquared(camera.position)<45*45))walk(time);
      else{
        frame.rotation.y=steer(time,frame.position);
        frame.position.y=groundHeight(frame.position.x,frame.position.z);
        mixer.setTime(time*pace+phase);
      }
      if(avatar.browsing&&!resident.cycle){
        const head=body.getObjectByName('head');
        if(head)head.rotateX(jawOpening(time*.12%1)*.35);
      }
      const distance=frame.position.distanceTo(camera.position);
      visibility.value=fade*(1-T.MathUtils.smoothstep(distance,marine?55:140,marine?90:192));
      frame.visible=visibility.value>0;
      if(shadow){
        const opacity=.53*visibility.value*(1-T.MathUtils.smoothstep(distance,92,133));
        if(opacity>.01)layContactShadow(shadow,frame,contactWidth,contactLength,opacity);
        else shadow.mesh.visible=false;
      }
    }
  }
  function pick(raycaster){
    const candidates=[];
    for(const {frame} of active.values())if(frame.visible)candidates.push(frame);
    const hit=raycaster.intersectObjects(candidates,true)[0];
    if(!hit)return null;
    for(let node=hit.object;node;node=node.parent){
      if(candidates.includes(node))return {name:node.name,distance:hit.distance};
    }
    return null;
  }
  function nearby(cameraPosition){
    return [...active.values()].filter(({frame})=>frame.visible)
      .sort((a,b)=>a.frame.position.distanceToSquared(cameraPosition)-b.frame.position.distanceToSquared(cameraPosition))
      .map(({frame})=>frame.name);
  }
  const terrainGaps=gaps.map(gap=>gap.map(value=>value/islandFootprintScale));
  return {gaps:terrainGaps,prepare,pose,pick,nearby,follow,residentCount:allResidents.length,flierCount:fliers.length};
}
