import {feedingBranch} from './browse-motion.js';
import {feedingTree,browseSite} from './brachiosaurus-grove.js';
import { addLagoonLight } from './island-reel-water-light.js';
import * as THREE from '../vendor/three.module.js';
import { createFlight, flightChapters, flightDuration, islandFootprintScale } from './island-continuous-flight.js';
import { HDRLoader } from '../vendor/HDRLoader.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { buildFrontGate, buildParkStructures, frontGateSite } from './island-reel-park.js';
import { deployLandingGear, landingDuration, makeGateLanding } from './island-reel-landing.js';
import { makeMarshShower } from './island-reel-weather.js';
import { buildReelForest, buildReelUndergrowth, createCanopyShade, transmitLeafLight } from './island-reel-vegetation.js';
import { makeExposure } from './island-reel-exposure.js';
import { prepareTerrainWalk, reelGroundHeight } from './island-reel-walk.js';
import { fitSaucerReelDetail } from '../models/saucer-reel-detail.js';
import { createNautilus } from '../models/aluminum-saucer.js?v=446';
import { sea, terrainSize, terrainSegments, lagoon, riverPath, hash, mix, clamp, smooth,
  noise, ellipse, riverDistance, riverLevel, landscape, nearParkRoad } from './island-geography.js';

// The film stages the supplied map's volcano to the north, wooded western
// highlands, eastern river and central-southern lagoon in an original terrain.
export const duration = 25;
const shots = [
  { end: 5, label: 'PACIFIC OCEAN  /  APPROACH', title: 'ISLA NUBLAR', sub: 'A NAUTILUS EXPEDITION',
    camera: [[-525,137,365],[-472,118,300],[-392,98,249]],
    ship: [[-474,104,326],[-405,90,257],[-300,74,198]],
    aim: [[-288,76,197],[-231,68,148],[-205,72,58]] },
  { end: 10.4, label: '01  /  CANOPY BASIN', title: 'Land of giants', sub: 'BRACHIOSAURUS  ·  DIPLODOCUS',
    camera: [[-331,56,63],[-301,52,43],[-263,52,16]],
    ship: [[-309,48,18],[-264,47,-8],[-215,48,-38]],
    aim: [[-250,34,-10],[-239,33,-34],[-188,30,-61]] },
  { end: 15.4, label: '02  /  EASTERN RIVER', title: 'Along the river', sub: 'BARYONYX  ·  DEINOCHEIRUS',
    camera: [[224,53,162],[198,49,114],[183,52,75]],
    ship: [[206,43,118],[163,44,72],[148,53,25]],
    aim: [[149,26,94],[143,24,66],[125,27,34]] },
  { end: 17.0, label: '03  /  CENTRAL LAGOON', title: 'The lagoon pass', sub: 'LAGOON STATION',
    camera: [[66,53,245],[38,37,213],[15,27,185]],
    ship: [[69,51,185],[32,35,140],[0,23,98]],
    aim: [[-26,23,119],[-30,24,111],[-25,20,101]] },
  { end: 20, label: '03  /  CENTRAL LAGOON', title: 'Below the surface', sub: 'PLESIOSAURUS  ·  MOSASAURUS  ·  ICHTHYOSAURUS', submerged: true,
    camera: [[4,10.45,119],[7,10.7,112],[14,10.4,110]],
    ship: [[-3,19,102],[8,19.8,97],[20,23,90]],
    aim: [[-2,11.3,105],[3,11.3,105],[9,11.2,105]] },
  { end: 25, label: '04  /  NORTHERN HIGHLANDS', title: 'Into the highlands', sub: 'NAUTILUS EXPEDITION',
    camera: [[274,103,-43],[216,129,-116],[143,184,-190]],
    ship: [[220,91,-66],[152,132,-151],[73,193,-256]],
    aim: [[12,166,-257],[-18,183,-273],[-52,201,-290]] },
];

function surface(material, scale, variation) {
  material.customProgramCacheKey = () => scale + ':' + variation;
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 texturePoint;\n' + shader.vertexShader.replace(
      '#include <worldpos_vertex>', `#include <worldpos_vertex>
      vec4 surfacePoint = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        surfacePoint = instanceMatrix * surfacePoint;
      #endif
      texturePoint = (modelMatrix * surfacePoint).xyz;`);
    shader.fragmentShader = `varying vec3 texturePoint;
      float grainHash(vec3 p) {
        p = fract(p * .3183099 + vec3(.1,.27,.53));
        p *= 17.;
        return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
      }
      float grain(vec3 p) {
        vec3 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(mix(grainHash(i),grainHash(i+vec3(1,0,0)),f.x),
                       mix(grainHash(i+vec3(0,1,0)),grainHash(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(grainHash(i+vec3(0,0,1)),grainHash(i+vec3(1,0,1)),f.x),
                       mix(grainHash(i+vec3(0,1,1)),grainHash(i+vec3(1,1,1)),f.x),f.y),f.z);
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec3 detailPoint=texturePoint*${scale.toFixed(2)};
        float detail=.61*grain(detailPoint)+.28*grain(detailPoint*3.2)+.11*grain(detailPoint*9.);
        diffuseColor.rgb *= 1.+${variation.toFixed(2)}*(detail-.50);
    `);
  };
  return material;
}

function finishNautilus(ship) {
  const materials=new Set();
  ship.traverse(node=>{
    if(!node.isMesh) return;
    for(const material of [node.material].flat()){
      if(materials.has(material))continue;
      materials.add(material);
      if(node.name.endsWith('window')){
        material.color.set('#456679');
        material.emissiveIntensity=.035;
        material.metalness=.06;
        material.roughness=.115;
        material.transmission=.61;
        material.thickness=.12;
        material.attenuationColor.set('#618a95');
        material.attenuationDistance=.59;
        material.clearcoatRoughness=.11;
        material.envMapIntensity=1.45;
        continue;
      }
      if(material.name!=='Golden yellow brass')continue;
      const prepare=material.onBeforeCompile.bind(material);
      const previousKey=material.customProgramCacheKey();
      material.customProgramCacheKey=()=>previousKey+'-expedition-enamel';
      material.onBeforeCompile=shader=>{
        prepare(shader);
        shader.vertexShader='varying vec3 panelPaintPoint;\n'+shader.vertexShader.replace(
          '#include <begin_vertex>','#include <begin_vertex>\npanelPaintPoint=position;');
        shader.fragmentShader='varying vec3 panelPaintPoint;\n'+shader.fragmentShader.replace(
          '#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          vec3 p=panelPaintPoint;
          vec3 cell=floor(p*473.);
          vec3 fleckPoint=fract(cell*.1031+vec3(.011,.021,.073));
          fleckPoint+=dot(fleckPoint,fleckPoint.yzx+33.33);
          float flake=fract((fleckPoint.x+fleckPoint.y)*fleckPoint.z);
          float mip=1.-smoothstep(.04,.48,length(fwidth(p*473.)));
          float handling=sin(p.x*8.+p.z*7.)*sin(p.y*5.-p.z*6.);
          float rain=sin(72.*atan(p.z,p.x)+sin(p.x*13.))*(1.-smoothstep(-.36,.35,p.y));
          roughnessFactor=clamp(roughnessFactor+.040*handling+.07*rain+.055*mip*(flake-.5),.22,.64);
          diffuseColor.rgb*=.97+.037*handling-.015*rain;
        `);
      };
    }
  });
}

async function terrainPhotographs(interactive) {
  const loader=new THREE.TextureLoader();
  const load=async(file,color=true)=>{
    const name=interactive?file.replace('.jpg','-live.jpg'):file;
    const texture=await loader.loadAsync(new URL('./reel-materials/'+name,import.meta.url).href);
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;
    texture.anisotropy=8;
    return {value:texture};
  };
  const [grass,leafLitter,stone,grassNormal,lagoonSand,cliff,cliffNormal]=await Promise.all([
    load('leafy-grass-color.jpg'),load('forest-floor-color.jpg'),
    load('rock-color.jpg'),load('leafy-grass-normal.jpg',false),load('lagoon-sand-color.jpg'),load('volcanic-rock-color.jpg'),load('volcanic-rock-normal.jpg',false),
  ]);
  return {grass,leafLitter,stone,grassNormal,lagoonSand,cliff,cliffNormal};
}

function photographTerrain(material,textures,footprintScale,rainStrength) {
  const prepare=material.onBeforeCompile.bind(material);
  const cacheKey=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>cacheKey+'-terrain-photographs';
  material.onBeforeCompile=shader=>{
    prepare(shader);
    Object.assign(shader.uniforms,textures);
    shader.uniforms.rainStrength=rainStrength;
    shader.fragmentShader=`uniform float rainStrength;
      uniform sampler2D grass, leafLitter, stone, grassNormal, lagoonSand, cliff, cliffNormal;\n`+
      shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      vec2 groundUv=texturePoint.xz*.54;
      float scaleNoise=grain(texturePoint*.081);
      vec2 offset=vec2(.47,.11)+vec2(scaleNoise*.32,-scaleNoise*.29);
      float groundBlend=smoothstep(.24,.70,grain(texturePoint*.42));
      vec3 grassDetail=mix(texture2D(grass,groundUv).rgb,texture2D(grass,groundUv*.58+offset).rgb,groundBlend);
      vec3 leafDetail=texture2D(leafLitter,groundUv*.86).rgb;
      vec3 stoneDetail=texture2D(stone,groundUv*.34).rgb;
      float litterCoverage=smoothstep(.47,.73,scaleNoise)*smoothstep(9.,18.,texturePoint.y);
      vec3 photographedGrain=mix(grassDetail/vec3(.310,.230,.115),leafDetail/vec3(.185,.117,.046),litterCoverage);
      vec3 cliffAxis=inverseTransformDirection(normalize(vNormal),viewMatrix);
      float incline=1.-abs(cliffAxis.y);
      float erosion=grain(vec3(texturePoint.xz*vec2(.14,.067),texturePoint.y*.19));
      float scree=smoothstep(.18,.48,incline+(erosion-.50)*.17)*smoothstep(12.,28.,texturePoint.y);
      float stoneCoverage=max(smoothstep(48.,113.,texturePoint.y),scree*.88);
      vec3 weights=pow(abs(cliffAxis),vec3(4.));
      weights/=max(dot(weights,vec3(1.)),.0001);
      vec3 cliffSigns=sign(cliffAxis);
      vec3 cliffPoint=texturePoint*.216;
      cliffPoint+=vec3(scaleNoise*.28,scaleNoise*.72,-scaleNoise*.53);
      vec2 uvX=vec2(cliffPoint.z*-cliffSigns.x,cliffPoint.y);
      vec2 uvY=vec2(cliffPoint.x,cliffPoint.z*-cliffSigns.y);
      vec2 uvZ=vec2(cliffPoint.x*cliffSigns.z,cliffPoint.y);
      vec3 cliffDetail=texture2D(cliff,uvX).rgb*weights.x+
        texture2D(cliff,uvY).rgb*weights.y+texture2D(cliff,uvZ).rgb*weights.z;
      float exposed=stoneCoverage*smoothstep(.11,.54,1.-abs(cliffAxis.y));
      vec3 weatheredRock=mix(stoneDetail/vec3(.165,.108,.042),
        cliffDetail/vec3(.115,.118,.117),.37+.63*exposed);
      float ashNoise=grain(texturePoint*.052+vec3(9.7,.2,3.1));
      float ashBed=sin(texturePoint.y*.27+(texturePoint.x-texturePoint.z)*.017+ashNoise*2.8);
      float outcrop=smoothstep(.08,.67,ashBed)*smoothstep(.24,.67,ashNoise);
      weatheredRock*=mix(vec3(.92,.96,1.),vec3(1.26,1.17,1.09),outcrop);
      photographedGrain=mix(photographedGrain,weatheredRock,stoneCoverage);
      // Exposed soil and rock shift the base color as well as its texture.
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.148,.112,.075),scree*.62);
      float photographAmount=smoothstep(8.,17.,texturePoint.y)*.68;
      diffuseColor.rgb*=mix(vec3(1.),clamp(photographedGrain,.34,2.2),photographAmount);
      vec2 bedUv=(texturePoint.xz-vec2(${lagoon.x*footprintScale},${lagoon.z*footprintScale}))
        /vec2(${lagoon.rx*footprintScale},${lagoon.rz*footprintScale});
      float bedCoverage=(1.-smoothstep(.79,1.04,dot(bedUv,bedUv)))*
        (1.-smoothstep(11.5,13.5,texturePoint.y));
      vec3 sandDetail=texture2D(lagoonSand,groundUv*.55).rgb;
      diffuseColor.rgb*=mix(vec3(1.),clamp(sandDetail/vec3(.162,.117,.094),.39,1.78),bedCoverage*.75);
      float damp=rainStrength*(.42+.58*smoothstep(.24,.69,scaleNoise))*(1.-bedCoverage);
      // Damp sand extends slightly above the current waterline.
      float shoreVariation=grain(texturePoint*.43);
      float lagoonEdge=1.-smoothstep(.94,1.40,dot(bedUv,bedUv));
      float lagoonMargin=texturePoint.y-${lagoon.y.toFixed(2)};
      float dampReach=.88+shoreVariation*.59;
      float oceanBand=smoothstep(-.40,-.06,texturePoint.y)*(1.-smoothstep(.13,dampReach,texturePoint.y));
      float lagoonBand=smoothstep(-.40,-.06,lagoonMargin)*(1.-smoothstep(.13,dampReach,lagoonMargin));
      float wetBand=max(oceanBand,lagoonBand*lagoonEdge);
      float beachDamp=wetBand*(1.-smoothstep(.24,.54,incline));
      diffuseColor.rgb*=1.-damp*.21;
      diffuseColor.rgb*=mix(vec3(1.),vec3(.64,.68,.71),beachDamp);
      `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 tangent=(viewMatrix*vec4(1,0,0,0)).xyz;
      tangent=normalize(tangent-normal*dot(tangent,normal));
      vec3 bitangent=cross(normal,tangent);
      vec3 groundNormal=mix(texture2D(grassNormal,groundUv).xyz,
        texture2D(grassNormal,groundUv*.58+offset).xyz,groundBlend)*2.-1.;
      normal=normalize(normal+(.31*photographAmount)*(1.-stoneCoverage)*(groundNormal.x*tangent-groundNormal.y*bitangent));
      if(stoneCoverage>.006){
        vec3 nx=texture2D(cliffNormal,uvX).xyz*2.-1.;
        vec3 ny=texture2D(cliffNormal,uvY).xyz*2.-1.;
        vec3 nz=texture2D(cliffNormal,uvZ).xyz*2.-1.;
        vec3 fracture=weights.x*vec3(0.,nx.y,-nx.x*cliffSigns.x)+
          weights.y*vec3(ny.x,0.,-ny.y*cliffSigns.y)+weights.z*vec3(nz.x*cliffSigns.z,nz.y,0.);
        vec3 relief=(viewMatrix*vec4(fracture,0.)).xyz;
        relief-=normal*dot(relief,normal);
        normal=normalize(normal+relief*stoneCoverage*.68);
        roughnessFactor=mix(roughnessFactor,.82+.07*scaleNoise,stoneCoverage);
      }
      roughnessFactor=mix(roughnessFactor,.38,damp*.68);
      roughnessFactor=mix(roughnessFactor,.27,beachDamp*.75);
      `);
  };
}

function makeTerrain(scene,photographs,waterClock,footprintScale,rainStrength,canopyShade) {
  const geometry = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegments, terrainSegments);
  geometry.rotateX(-Math.PI / 2);
  const points = geometry.attributes.position;
  const colors = new Float32Array(points.count * 3);
  // A single channel encodes the shallow terrain range needed by water shaders.
  const depth = new Uint8Array(points.count);
  const wet = new THREE.Color('#344c2b'), sand = new THREE.Color('#bca989');
  const dry = new THREE.Color('#62774a'), rock = new THREE.Color('#48443a');
  const ash = new THREE.Color('#7e7365'), soil = new THREE.Color('#554432');
  const color = new THREE.Color();
  const grid=terrainSegments+1;
  const spacing=terrainSize/terrainSegments;
  for(let i=0;i<points.count;i++){
    points.setY(i,landscape(points.getX(i),points.getZ(i)));
  }
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), z = points.getZ(i);
    const y = points.getY(i);
    const detail = noise(x * .11, z * .11);
    const drainage = noise(x*.047,z*.064);
    const eroded = noise(x*.18+detail*3,z*.23+drainage*2);
    const col=i%grid;
    const left=col>0?i-1:i, right=col<terrainSegments?i+1:i;
    const top=i>=grid?i-grid:i, bottom=i+grid<points.count?i+grid:i;
    const hillside=Math.hypot(
      (points.getY(right)-points.getY(left))/((right-left)*spacing),
      (points.getY(bottom)-points.getY(top))/((bottom-top)/grid*spacing));
    color.copy(wet).lerp(dry, detail*.55+drainage*.45);
    color.lerp(soil,smooth(eroded,.46,.77)*smooth(hillside,.11,.37)*.62);
    color.lerp(sand, (1 - smooth(y, -.7, 10)) * .94);
    color.lerp(rock, smooth(y, 49, 113));
    const volcanicFlank=smooth(y,68,130);
    const strata=noise(x*.115 + y*.073,z*.13-y*.022);
    const slopeGash=noise(x*.16+y*.14,z*.124-y*.084);
    color.lerp(ash, volcanicFlank*(.18+.48*strata)*(.73+.28*slopeGash));
    color.multiplyScalar(1-volcanicFlank*smooth(hillside,.39,.92)*(.12+.24*(1-strata)));
    if (y > 8 && Math.abs(y-lagoon.y) < 5 && ellipse(x,z,lagoon.x,lagoon.z,lagoon.rx,lagoon.rz) < 1.16) {
      color.lerp(sand, (1 - smooth(Math.abs(y-lagoon.y),1,5)) * .56);
    }
    const riverMargin=y-riverLevel(z);
    if(x>105&&x<287&&z>-229&&z<298&&Math.abs(riverMargin)<2.1){
      const bank=1-smooth(riverDistance(x,z),8,14);
      color.lerp(soil,bank*(1-smooth(riverMargin,.32,2.1))*(.59+.35*detail));
    }
    color.multiplyScalar(.80 + .32 * detail);
    colors.set([color.r, color.g, color.b], i * 3);
    depth[i] = Math.round(255 * clamp((y + 38) / 82, 0, 1));
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const terrain = new THREE.Mesh(geometry, surface(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .91 }), 2.4, .81));
  terrain.name='Island terrain';
  const setPhotographs=photos=>{
    photographTerrain(terrain.material,photos,footprintScale,rainStrength);
    terrain.material.needsUpdate=true;
  };
  if(photographs)setPhotographs(photographs);
  if(waterClock)addLagoonLight(terrain.material,waterClock,footprintScale,lagoon);
  canopyShade?.apply(terrain.material);
  terrain.receiveShadow = true;
  scene.add(terrain);
  const texture = new THREE.DataTexture(depth, terrainSegments + 1, terrainSegments + 1, THREE.RedFormat);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return {texture,setPhotographs};
}

function volcanoDebris(scene,flight,footprintScale,photographs) {
  const geometry=new THREE.IcosahedronGeometry(1,4);
  const vertices=geometry.attributes.position;
  const corner=new THREE.Vector3();
  for(let i=0;i<vertices.count;i++){
    corner.fromBufferAttribute(vertices,i);
    const p=corner.clone();
    const weathering=noise(p.x*2.4+p.y*1.8,p.z*2.7-p.y*.67);
    const chips=noise(p.x*7.1+p.z*3.8,p.y*6.4-p.z*2.7);
    const scale=.76+.42*weathering+.13*chips;
    corner.multiplyScalar(scale);
    corner.y=Math.max(-.46,corner.y*.78+(noise(p.x*4,p.z*4)-.5)*.15);
    vertices.setXYZ(i,corner.x,corner.y,corner.z);
  }
  geometry.computeVertexNormals();
  // The UV seams retain separate vertices. Average their coincident normals
  // so fine chips remain visible without an artificial polygon grid.
  const normals=geometry.attributes.normal;
  const coincident=new Map();
  const key=(i)=>[vertices.getX(i),vertices.getY(i),vertices.getZ(i)].map(v=>Math.round(v*100000)).join(',');
  for(let i=0;i<vertices.count;i++){
    const id=key(i);
    if(!coincident.has(id))coincident.set(id,new THREE.Vector3());
    coincident.get(id).add(corner.fromBufferAttribute(normals,i));
  }
  for(const normal of coincident.values())normal.normalize();
  for(let i=0;i<vertices.count;i++){
    corner.fromBufferAttribute(normals,i).lerp(coincident.get(key(i)),.78).normalize();
    normals.setXYZ(i,corner.x,corner.y,corner.z);
  }
  const material=new THREE.MeshStandardMaterial({
    map:photographs.cliff.value,normalMap:photographs.cliffNormal.value,
    normalScale:new THREE.Vector2(.47,.47),roughness:.89,
  });
  const capacity=215;
  const debris=new THREE.InstancedMesh(geometry,material,capacity);
  const eye=new THREE.PerspectiveCamera(),ship=new THREE.Group();
  const corridor=[];
  for(let time=79;time<=flightDuration;time+=.25){
    flight.follow(time,eye,ship);
    corridor.push([eye.position.clone(),ship.position.clone()]);
  }
  const pose=new THREE.Object3D(),color=new THREE.Color();
  const clearance=new THREE.Vector3();
  debris.count=0;
  for(let i=0;i<3500&&debris.count<capacity;i++){
    const angle=hash(i,601)*Math.PI*2;
    const radius=35+hash(i,619)*104;
    const x=-63+radius*Math.cos(angle), z=-286+radius*Math.sin(angle);
    const y=reelGroundHeight(x,z);
    const scree=noise(x*.073+13,z*.055-4);
    const pitch=Math.hypot(landscape(x+1,z)-landscape(x-1,z),landscape(x,z+1)-landscape(x,z-1))*.5;
    if(y<68||scree<.50||pitch>.94)continue;
    const bulk=.49+hash(i,651)**2.7*3.6;
    const width=1.04*bulk, length=.97*bulk;
    const height=bulk*(.35+hash(i,714)*.53);
    clearance.set(x*footprintScale,y,z*footprintScale);
    const margin=Math.max(width,length)*footprintScale;
    if(corridor.some(([cameraPoint,shipPoint])=>
      clearance.distanceToSquared(cameraPoint)<(margin+4.5)**2||
      clearance.distanceToSquared(shipPoint)<(margin+10)**2))continue;
    pose.position.set(x,y-height*.35,z);
    pose.rotation.set((hash(i,735)-.5)*.42,hash(i,652)*Math.PI*2,(hash(i,980)-.5)*.63);
    pose.scale.set(width,height,length*.78);
    pose.updateMatrix();
    debris.setMatrixAt(debris.count,pose.matrix);
    debris.setColorAt(debris.count++,color.setScalar(.83+.31*hash(i,612)));
  }
  debris.castShadow=true;
  debris.receiveShadow=true;
  scene.add(debris);
}

function groundCover(scene) {
  const geometry = new THREE.BufferGeometry();
  const points = [], bladeColors=[];
  for (let blade = 0; blade < 9; blade++) {
    const theta = blade * 2.399963;
    const x = Math.cos(theta), z = Math.sin(theta);
    const height=.34+hash(blade,7)*.62;
    const root=.12+.10*hash(blade,21);
    const bend=.15+.22*hash(blade,44);
    const point=(t,edge)=>[x*(root+bend*t*t)+z*edge,t*height*(1-.18*t*t),z*(root+bend*t*t)-x*edge];
    for(let row=0;row<4;row++){
      const t=row/4,next=(row+1)/4;
      const width=.041*(1-t)**.74,nextWidth=.041*(1-next)**.74;
      const low=.57+.43*t, high=.57+.43*next;
      points.push(...point(t,-width),...point(t,width),...point(next,-nextWidth),
        ...point(t,width),...point(next,nextWidth),...point(next,-nextWidth));
      for(const tone of [low,low,high,low,high,high])bladeColors.push(tone,tone,tone);
    }
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points,3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(bladeColors,3));
  geometry.computeVertexNormals();
  const plants = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({ color:0xa3a767,vertexColors:true,
    side:THREE.DoubleSide,roughness:.91 }), 9600);
  const matrix = new THREE.Object3D(), color = new THREE.Color();
  let count = 0;
  for(let i=0;i<13500 && count<9600;i++) {
    const forRiver = i % 3 === 0;
    const x=forRiver ? 74+hash(i,19)*166 : -350+hash(i,19)*465;
    const z=forRiver ? 2+hash(i,29)*175 : -185+hash(i,29)*285;
    const y=landscape(x,z);
    if(y < 12 || riverDistance(x,z)<14 || noise(x*.14,z*.14)<.36||nearParkRoad(x,z,3.3)) continue;
    matrix.position.set(x,y-.12,z);
    matrix.rotation.y = hash(i,72)*Math.PI*2;
    matrix.scale.setScalar(.45+hash(i,49)*1.65);
    matrix.updateMatrix();plants.setMatrixAt(count,matrix.matrix);
    color.setHSL(.16+hash(i,12)*.13,.24+hash(i,17)*.38,.42+hash(i,22)*.27);
    plants.setColorAt(count++,color);
  }
  plants.count=count;
  plants.receiveShadow=true;
  scene.add(plants);
}

function meadowGrass(scene, clearings, clock, canopyShade, interactive) {
  const positions=[], colors=[];
  for(let blade=0;blade<7;blade++){
    const angle=blade*2.399963;
    const outward=new THREE.Vector2(Math.cos(angle),Math.sin(angle));
    const across=new THREE.Vector2(outward.y,-outward.x);
    const height=.21+hash(blade,20)*.26;
    const root=.03+hash(blade,29)*.19;
    const bend=.09+hash(blade,38)*.24;
    const width=.016+hash(blade,47)*.017;
    const vertex=(t,edge)=>{
      const radius=root+bend*t*t;
      positions.push(outward.x*radius+across.x*width*edge,height*t,outward.y*radius+across.y*width*edge);
      const light=.49+.51*t;
      colors.push(light,light,light*.94);
    };
    vertex(0,-1); vertex(0,1); vertex(.58,-.62);
    vertex(0,1); vertex(.58,.62); vertex(.58,-.62);
    vertex(.58,-.62); vertex(.58,.62); vertex(1,0);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  const material=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:1,envMapIntensity:.68});
  material.onBeforeCompile=shader=>{
    shader.uniforms.meadowTime=clock;
    shader.vertexShader='uniform float meadowTime;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
        vec2 root=instanceMatrix[3].xz;
        float gust=sin(dot(root,vec2(.21,.32))-meadowTime*2.2)+.35*sin(root.x*.52+meadowTime*3.1);
        vec2 wind=vec2(.95,.32)*gust;
        mat2 heading=mat2(normalize(instanceMatrix[0].xz),normalize(instanceMatrix[2].xz));
        transformed.xz+=transpose(heading)*wind*position.y*position.y*.44;
      `);
  };
  const spacing=.91, tiles=new Set();
  for(const [x,z,rx,rz] of clearings){
    for(let j=Math.floor((z-rz*1.6)/spacing);j<=(z+rz*1.6)/spacing;j++){
      for(let i=Math.floor((x-rx*1.6)/spacing);i<=(x+rx*1.6)/spacing;i++){
        if(ellipse(i*spacing,j*spacing,x,z,rx*1.6,rz*1.6)<1)tiles.add(i+4096*j);
      }
    }
  }
  const grass=new THREE.InstancedMesh(geometry,transmitLeafLight(material,.43),tiles.size);
  const transform=new THREE.Object3D(), color=new THREE.Color();
  let count=0;
  for(const tile of tiles){
    const j=Math.round(tile/4096), i=tile-j*4096;
    const seed=i+2048+(j+2048)*4096;
    const x=(i+hash(seed,67)-.5)*spacing, z=(j+hash(seed,71)-.5)*spacing;
    const patch=noise(x*.32,z*.32)*.63+noise(x*.09,z*.09)*.37;
    if(hash(seed,78)>smooth(patch,.28,.68)*.94 || riverDistance(x,z)<8 ||
      nearParkRoad(x,z,3.8))continue;
    const y=reelGroundHeight(x,z);
    if(y<8 || y>71 || (y<lagoon.y+.38&&ellipse(x,z,lagoon.x,lagoon.z,lagoon.rx,lagoon.rz)<1.12))continue;
    transform.position.set(x,y-.026,z);
    transform.rotation.y=hash(seed,87)*Math.PI*2;
    transform.scale.set(.63+patch*.48,.60+hash(seed,91)*.85,.63+patch*.48);
    transform.updateMatrix();
    grass.setMatrixAt(count,transform.matrix);
    color.setHSL(.143+patch*.133,.34+hash(seed,97)*.23,.20+hash(seed,101)*.13);
    grass.setColorAt(count++,color);
  }
  grass.count=count;
  canopyShade.apply(material);
  grass.receiveShadow=true;
  if(!interactive){
    scene.add(grass);
    return null;
  }
  const cells=new Map();
  const matrix=new THREE.Matrix4();
  for(let i=0;i<count;i++){
    grass.getMatrixAt(i,matrix);
    const key=Math.floor(matrix.elements[12]/44)+','+Math.floor(matrix.elements[14]/44);
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(i);
  }
  const patches=[];
  for(const group of cells.values()){
    const patch=new THREE.InstancedMesh(geometry,material,group.length);
    group.forEach((index,i)=>{
      grass.getMatrixAt(index,matrix);
      patch.setMatrixAt(i,matrix);
      grass.getColorAt(index,color);
      patch.setColorAt(i,color);
    });
    patch.receiveShadow=true;
    patch.computeBoundingSphere();
    patches.push(patch);
    scene.add(patch);
  }
  grass.dispose();
  const center=new THREE.Vector3();
  return camera=>{
    const scale=scene.matrixWorld.getMaxScaleOnAxis();
    for(const patch of patches){
      const bounds=patch.boundingSphere;
      const distance=148+bounds.radius*scale;
      patch.visible=camera.position.distanceToSquared(center.copy(bounds.center).applyMatrix4(scene.matrixWorld))<distance*distance;
    }
  };
}

function water(scene, terrainDepth, footprintScale = 1, detailedLagoon = false, daylight = null, rainStrength = {value:0}, sand = {value:null}) {
  const uniforms = { time: { value: 0 }, terrainDepth: { value: terrainDepth },
    terrainSize: { value: terrainSize*footprintScale }, terrainGrid: { value: terrainSegments + 1 },
    submerged: { value: 0 }, lagoonWaves: {value:0}, riverWater:{value:0}, rainStrength, sand,
    ocean: { value: new THREE.Color('#287884') },
    sky: { value: new THREE.Color('#b4d8d8') }, mist: { value: new THREE.Color('#a8c8cc') },
    skyPhoto:{value:daylight?.lighting??null},skyRotation:{value:daylight?.rotation??0},
    usePhoto:{value:daylight?1:0}, useSand:{value:sand.value?1:0}, sunDirection:{value:daylight?.direction??new THREE.Vector3(-.55,.65,.50).normalize()} };
  const waveHeight=`
    float lagoonHeight(vec2 p,float t) {
      return .072*sin(dot(p,vec2(.34,.53))-t*1.77)
        +.031*sin(dot(p,vec2(-1.02,.43))+t*2.19)
        +.014*sin(dot(p,vec2(1.46,-1.25))-t*3.1);
    }`;
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: `
      uniform float time, lagoonWaves;
      varying vec3 world;
      ${waveHeight}
      void main() {
        world=(modelMatrix*vec4(position,1.)).xyz;
        world.y+=lagoonWaves*lagoonHeight(world.xz,time);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }
    `,
    fragmentShader: `
      uniform float time, terrainSize, terrainGrid, submerged, lagoonWaves, riverWater, rainStrength;
      ${waveHeight}
      uniform sampler2D terrainDepth, skyPhoto, sand;
      uniform float skyRotation, usePhoto, useSand;
      uniform vec3 ocean, sky, mist, sunDirection;
      varying vec3 world;
      float rippleHash(vec2 p) {
        p=fract(p*vec2(.1031,.1077));
        p+=dot(p,p.yx+19.19);
        return fract((p.x+p.y)*p.x);
      }
      float rippleNoise(vec2 p) {
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(rippleHash(i),rippleHash(i+vec2(1,0)),f.x),
          mix(rippleHash(i+vec2(0,1)),rippleHash(i+vec2(1,1)),f.x),f.y);
      }
      vec3 skyReflection(vec3 direction) {
        float c=cos(skyRotation),s=sin(skyRotation);
        vec3 ray=vec3(direction.x*c-direction.z*s,direction.y,direction.x*s+direction.z*c);
        vec2 uv=vec2(atan(ray.z,ray.x)*.15915494+.5,asin(clamp(ray.y,-1.,1.))*.31830989+.5);
        return min(texture2D(skyPhoto,uv).rgb,vec3(2.4));
      }
      void main() {
        vec2 p = world.xz;
        vec2 lagoonShape=(p-vec2(${lagoon.x*footprintScale},${lagoon.z*footprintScale}))
          /vec2(${lagoon.rx*footprintScale*1.25},${lagoon.rz*footprintScale*1.25});
        if(lagoonWaves>.5 && dot(lagoonShape,lagoonShape)>1.)discard;
        vec3 v = normalize(cameraPosition - world);
        vec2 uv = p / terrainSize + .5;
        float onChart = step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.);
        uv = (uv * (terrainGrid - 1.) + .5) / terrainGrid;
        float ground = texture2D(terrainDepth, uv).r * 82. - 38.;
        float depth = mix(32., max(0., world.y - ground), onChart);
        float shallow = exp(-depth * .27);
        float openSea = 1. - step(.5, world.y);
        float current=rippleNoise(p*.044+vec2(time*.043,-time*.018));
        float a=sin(dot(p,vec2(.17,.33))+time*1.26+current*4.3);
        float b=sin(dot(p,vec2(.64,-.23))-time*1.65+current*3.8);
        float c=sin(dot(p,vec2(-.17,.08))+time*.58+current*2.6);
        float chop=rippleNoise(p*1.19+vec2(.24,-.15)*time)-.5;
        float wind=mix(.62,1.28,current)*mix(.59,1.,openSea);
        vec2 corrugation=p*vec2(.87,1.11)+vec2(time*.52,-time*.63);
        float ripples=1.-smoothstep(.58,1.35,length(fwidth(corrugation)));
        vec2 micro=vec2(sin(dot(corrugation,vec2(1.16,.78))+b),
                       sin(dot(corrugation,vec2(-.93,1.57))+a))*.026*ripples*openSea;
        vec2 tilt=vec2(.053*a+.031*b+.019*chop,.053*b+.031*c-.028*chop);
        if(rainStrength>.001){
          vec2 rainCell=floor(p*.78);
          vec2 dropOffset=vec2(rippleHash(rainCell),rippleHash(rainCell+19.))*.50+.25;
          vec2 dropDelta=fract(p*.78)-dropOffset;
          float dropAge=fract(time*1.7+rippleHash(rainCell-17.));
          float distanceToDrop=length(dropDelta);
          float ring=sin((distanceToDrop-dropAge*.51)*51.)*
            (1.-smoothstep(.035,.16,abs(distanceToDrop-dropAge*.51)));
          tilt+=normalize(dropDelta+vec2(.0001))*.075*ring*
            (1.-dropAge)*rainStrength*ripples;
        }
        vec3 n=normalize(vec3(wind*(tilt.x+micro.x),1.,wind*(tilt.y+micro.y)));
        float f=.02+.98*pow(1.-max(dot(v,n),0.),5.);
        vec3 light=sunDirection;
        float sun=pow(max(dot(n,normalize(light+v)),0.),112.);
        vec3 bottom=mix(vec3(.022,.119,.145),vec3(.081,.30,.237),shallow*.9);
        bottom=mix(bottom,vec3(.048,.21,.15),(1.-openSea)*.33);
        if(riverWater>.5){
          vec3 mud=vec3(.127,.097,.049)*(.72+.46*rippleNoise(p*.44));
          vec3 silt=vec3(.048,.080,.059);
          bottom=mix(mud,silt,1.-exp(-depth*1.65));
        }else if(useSand>.5&&onChart>.5&&submerged<.99&&depth<9.){
          // Trace the first underwater segment to the estimated bed.
          vec3 transmitted=refract(-v,n,1./1.333);
          float travel=depth/max(.43,-transmitted.y);
          vec2 bedPoint=p+transmitted.xz*travel;
          vec2 bedChart=bedPoint/terrainSize+.5;
          bedChart=(bedChart*(terrainGrid-1.)+.5)/terrainGrid;
          float bedHeight=texture2D(terrainDepth,bedChart).r*82.-38.;
          float revisedDepth=clamp(world.y-bedHeight,0.,depth*1.6+.12);
          travel=revisedDepth/max(.43,-transmitted.y);
          bedPoint=p+transmitted.xz*travel;
          vec3 grains=texture2D(sand,bedPoint*.297).rgb;
          vec3 absorption=exp(-travel*vec3(.62,.31,.22));
          vec3 suspendedColor=mix(vec3(.034,.143,.105),vec3(.023,.131,.140),openSea);
          vec3 bedRadiance=grains*vec3(1.12,1.16,1.09);
          vec3 transmittedColor=mix(suspendedColor,bedRadiance,absorption);
          bottom=mix(bottom,transmittedColor,.77*(1.-smoothstep(5.,9.,depth)));
        }
        vec3 reflectedSky=sky;
        if(usePhoto>.5){
          vec3 reflection=reflect(-v,n);
          reflectedSky=mix(sky,skyReflection(reflection),.78);
        }
        reflectedSky=mix(reflectedSky,vec3(.20,.26,.30),rainStrength*.82);
        vec3 color=mix(bottom*(.92+.09*current+.051*a+.016*b),reflectedSky,.88*f);
        float shelf=1.-smoothstep(.55,6.,depth);
        float broken=rippleNoise(p*.81+vec2(.1,-.07)*time);
        float swash=sin(depth*3.25-time*2.4+a*.7+current*3.4);
        float foam=smoothstep(.51,.96,swash+broken*.38)*shelf;
        foam*=mix(.10,.74,openSea)*smoothstep(.056,.37,depth)*(1.-riverWater);
        float lace=smoothstep(.48,.77,broken)*exp(-depth*.47)*openSea;
        if(openSea>.5&&onChart>.5&&depth<8.){
          vec2 texel=vec2(1./terrainGrid,0.);
          vec2 gradient=vec2(
            texture2D(terrainDepth,uv+texel.xy).r-texture2D(terrainDepth,uv-texel.xy).r,
            texture2D(terrainDepth,uv+texel.yx).r-texture2D(terrainDepth,uv-texel.yx).r);
          gradient*=41.*terrainGrid/terrainSize;
          float slope=max(length(gradient),.075);
          float shore=depth/slope;
          vec2 along=vec2(-gradient.y,gradient.x)/slope;
          float swell=rippleNoise(p*.062+vec2(.022,-.016)*time);
          float phase=shore*.71+time*1.43+swell*2.4;
          float crest=sin(phase);
          float antialias=min(fwidth(phase)*.35,.22);
          float breaker=smoothstep(.78-antialias,.97+antialias,crest);
          float foamTail=smoothstep(.05,.84,sin(phase-.67))*.21;
          float grains=rippleNoise(p*.63-along*time*.22);
          float channels=rippleNoise(p*.21+along*swell*5.);
          float coverage=smoothstep(.17,.74,grains*.58+channels*.42);
          float offshore=1.-smoothstep(11.,26.,shore);
          float wetEdge=(1.-smoothstep(.18,1.5,shore))*(.4+.6*swell);
          foam=(breaker*.76+foamTail)*coverage*offshore*
            (1.-smoothstep(2.5,7.8,depth))*smoothstep(.025,.27,depth);
          lace=wetEdge*coverage;
          vec3 shoal=mix(vec3(.065,.211,.176),vec3(.135,.284,.222),swell);
          color=mix(color,shoal,(1.-smoothstep(.12,2.7,depth))*(1.-f)*.67);
        }
        color=mix(color,vec3(.79,.86,.79),min(.87,foam+lace*.25));
        float caustic = pow(max(0., a*b),5.) * shallow * (1.-f);
        color += vec3(.045,.088,.056) * caustic*(1.-rainStrength*.85)*(1.-riverWater*.88);
        color += vec3(1., .82, .53)*sun*.53*(1.-rainStrength*.91);
        float hazeDistance=length(cameraPosition-world);
        vec3 horizon=mist;
        float haze=clamp(hazeDistance/4300.,0.,.74);
        if(usePhoto>.5){
          horizon=skyReflection(normalize(vec3(-v.x,.009,-v.z)))*1.14;
          haze=1.-exp(-hazeDistance*.00093);
        }
        horizon=mix(horizon,vec3(.20,.26,.30),rainStrength*.82);
        color=mix(color,horizon,haze);
        // Beneath the surface the steep rays carry transmitted skylight.
        // Grazing rays mostly reflect the water column back toward the camera.
        const float sampleStep=.085;
        vec3 waveNormal=normalize(vec3(
          lagoonHeight(p-vec2(sampleStep,0),time)-lagoonHeight(p+vec2(sampleStep,0),time),
          sampleStep*2.,
          lagoonHeight(p-vec2(0,sampleStep),time)-lagoonHeight(p+vec2(0,sampleStep),time)));
        float incidence=abs(dot(v,normalize(mix(n,waveNormal,lagoonWaves*.72))));
        float refraction=smoothstep(.61,.73,incidence);
        float travelled=length(cameraPosition-world);
        float transmission=exp(-travelled*.022);
        vec3 reflected=mix(vec3(.024,.113,.108),vec3(.092,.265,.211),.52+.22*a+.14*b);
        vec3 underside=mix(reflected,vec3(.46,.63,.59),refraction*.83);
        underside=mix(vec3(.040,.158,.142),underside,transmission);
        underside+=vec3(.21,.36,.30)*sun*transmission*.45;
        color=mix(color,underside,submerged);
        float underwaterOpacity=mix(.91,.26,refraction)*mix(.57,1.,transmission);
        gl_FragColor=vec4(color,mix(1.,underwaterOpacity,submerged));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(12500,12500), material);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = sea;
  scene.add(ocean);
  const lagoonMaterial = material.clone();
  lagoonMaterial.uniforms={...uniforms,submerged:{value:0},lagoonWaves:{value:detailedLagoon?1:0}};
  const surface=detailedLagoon?new THREE.PlaneGeometry(2,2,168,112):new THREE.CircleGeometry(1,120);
  const basin = new THREE.Mesh(surface,lagoonMaterial);
  basin.rotation.x = -Math.PI / 2;
  basin.position.set(lagoon.x, lagoon.y, lagoon.z);
  basin.scale.set(lagoon.rx * 1.25, lagoon.rz * 1.25, 1);
  scene.add(basin);
  const vertices = [], triangles = [];
  for (let i = 0; i <= 125; i++) {
    const p = riverPath.getPoint(i/125), tangent = riverPath.getTangent(i/125);
    const radius = 11.5;
    for (const side of [-1,1]){
      const x=p.x+radius*tangent.z*side;
      const z=p.z-radius*tangent.x*side;
      vertices.push(x,riverLevel(z),z);
    }
    if (i > 0) triangles.push(i*2-2,i*2-1,i*2,i*2-1,i*2+1,i*2);
  }
  const ribbon = new THREE.BufferGeometry();
  ribbon.setAttribute('position', new THREE.Float32BufferAttribute(vertices,3));
  ribbon.setIndex(triangles);
  const riverMaterial=material.clone();
  riverMaterial.uniforms={...uniforms,riverWater:{value:1}};
  const stream = new THREE.Mesh(ribbon, riverMaterial);
  scene.add(stream);
  return { time: uniforms.time, submerged: lagoonMaterial.uniforms.submerged, lagoonMaterial,
    setDaylight({lighting,rotation,direction}){
      uniforms.skyPhoto.value=lighting;
      uniforms.skyRotation.value=rotation;
      uniforms.sunDirection.value=direction;
      uniforms.usePhoto.value=1;
    },
    setSand(texture){
      uniforms.sand.value=texture;
      uniforms.useSand.value=1;
    },
  };
}

async function photographicDaylight(interactive) {
  const load=(file)=>new HDRLoader().loadAsync(new URL('./reel-materials/'+file,import.meta.url).href);
  const [sky,lighting]=await Promise.all([
    load(interactive?'partly-cloudy-live.hdr':'partly-cloudy-sky.hdr'),load('partly-cloudy-lighting.hdr'),
  ]);
  const rotation=-1.80;
  const direction=new THREE.Vector3(.55456,.74198,.37673)
    .applyAxisAngle(THREE.Object3D.DEFAULT_UP,rotation).normalize();

  // Keep the HDR sky visible, while the directional light owns the solar
  // disc's contribution to direct lighting and its corresponding shadows.
  const texels=lighting.image.data;
  for(let index=0;index<texels.length;index+=4){
    const red=THREE.DataUtils.fromHalfFloat(texels[index]);
    const green=THREE.DataUtils.fromHalfFloat(texels[index+1]);
    const blue=THREE.DataUtils.fromHalfFloat(texels[index+2]);
    const peak=Math.max(red,green,blue);
    if(peak<=8)continue;
    const cap=8/peak;
    texels[index]=THREE.DataUtils.toHalfFloat(red*cap);
    texels[index+1]=THREE.DataUtils.toHalfFloat(green*cap);
    texels[index+2]=THREE.DataUtils.toHalfFloat(blue*cap);
  }
  for(const texture of [sky,lighting]){
    texture.mapping=THREE.EquirectangularReflectionMapping;
    texture.wrapS=THREE.RepeatWrapping;
    texture.needsUpdate=true;
  }
  return {sky,lighting,rotation,direction};
}

function setPhotographicDaylight(scene,{sky,lighting,rotation},fog=scene.fog) {
  scene.environment=lighting;
  scene.environmentRotation.y=rotation;
  scene.environmentIntensity=.74;
  scene.background=sky;
  scene.backgroundRotation.y=rotation;
  scene.backgroundIntensity=1.14;
  fog.color.set('#a2b8c0');
}

function skyEnvironment(scene) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  const gradient = context.createLinearGradient(0,0,0,128);
  gradient.addColorStop(0,'#527d9c');
  gradient.addColorStop(.42,'#8fc1d2');
  gradient.addColorStop(.51,'#e9dbb6');
  gradient.addColorStop(.57,'#718e94');
  gradient.addColorStop(1,'#334536');
  context.fillStyle = gradient;
  context.fillRect(0,0,256,128);
  const glare = context.createRadialGradient(82,37,0,82,37,29);
  glare.addColorStop(0,'#fff8d7');glare.addColorStop(1,'#fff0c400');
  context.fillStyle = glare;context.fillRect(0,0,256,128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  scene.environment = texture;
  scene.environmentIntensity = .56;
  scene.background = new THREE.Color('#afc9cb');
  const dome = new THREE.Mesh(new THREE.SphereGeometry(3300,32,18),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 point; void main(){point=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 point;
        void main() {
          vec3 dir=normalize(point);
          float h=clamp(dir.y*1.8,0.,1.);
          vec3 c=mix(vec3(.69,.79,.76),vec3(.20,.42,.59),pow(h,.65));
          float solar=pow(max(dot(dir,normalize(vec3(-.55,.65,.50))),0.),84.);
          c+=vec3(.73,.46,.23)*solar*.65;
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
  dome.renderOrder = -20;
  scene.add(dome);
  return ()=>{
    scene.remove(dome);
    dome.geometry.dispose();
    dome.material.dispose();
    texture.dispose();
  };
}

function summitVapour(scene,detailed=false) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < 22; i++) {
    const angle = hash(i,61) * Math.PI * 2;
    const radius = Math.sqrt(hash(i,64)) * 38;
    const x = 64 + radius * Math.cos(angle), y = 64 + radius * Math.sin(angle);
    const extent = 9 + hash(i,27) * 19;
    const gradient = ctx.createRadialGradient(x,y,0,x,y,extent);
    gradient.addColorStop(0, detailed?'#e9edef63':'#f3ddc44a');
    gradient.addColorStop(1, '#f3ddc400');
    ctx.fillStyle = gradient;
    ctx.fillRect(0,0,128,128);
  }
  const texture = new THREE.CanvasTexture(canvas);
  const origin = new THREE.Vector3(-61, landscape(-61,-286)+.8, -286);
  const puffs = Array.from({length:detailed?22:14}, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map:texture, transparent:true, depthWrite:false, opacity:0, fog:true,
    }));
    scene.add(sprite);
    return sprite;
  });
  return time => {
    for (let i=0;i<puffs.length;i++) {
      const age=(i*(detailed?.93:1.41)+time*.57)%20;
      const puff=puffs[i];
      const spread=detailed?4+age*1.92:7+age*2.5;
      const bend=detailed?age*.69+age*age*.13:age*4.6;
      const lift=detailed?3.5+age*3.3:6+age*2.8;
      puff.position.set(origin.x+bend,origin.y+lift,
        origin.z-age*1.26+Math.sin(i*2.7+age*.25)*age*.64);
      puff.scale.set(spread * 1.35,spread,1);
      puff.material.opacity = smooth(age,0,3) * (1 - smooth(age,11.5,20)) * (detailed?.32:.26);
      puff.material.rotation = i * 1.37 + age * .11;
    }
  };
}

function cloudField(scene) {
  const canvas = document.createElement('canvas');
  canvas.width = 128; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  for (let i=0;i<18;i++) {
    const x=22+hash(i,26)*85, y=18+hash(i,33)*27, spread=10+hash(i,49)*21;
    const fade=ctx.createRadialGradient(x,y,0,x,y,spread);
    fade.addColorStop(0,'#fff3dc57'); fade.addColorStop(1,'#fff3dc00');
    ctx.fillStyle=fade;ctx.fillRect(0,0,128,64);
  }
  const texture = new THREE.CanvasTexture(canvas);
  const cloud = new THREE.SpriteMaterial({ map:texture, depthWrite:false, transparent:true, opacity:.69, fog:true });
  const field = [];
  for(let i=0;i<22;i++) {
    const sprite = new THREE.Sprite(cloud);
    const x=(hash(i,91)-.5)*2100, z=(hash(i,51)-.5)*1650;
    sprite.position.set(x,128+hash(i,19)*225,z);
    sprite.scale.set(185+hash(i,34)*270,42+hash(i,22)*71,1);
    field.push({sprite, x});
    scene.add(sprite);
  }
  return field;
}

async function dinosaurs(scene) {
  const loader = new GLTFLoader();
  const roles = [
    ['brachiosaurus',30,-258,-33,.64,.2,'quadruped',.36],
    ['brachiosaurus',22,-230,-62,1.09,1.1,'quadruped',.36],
    ['diplodocus',29,-220,-9,-.74,.15,'quadruped',.36],
    ['diplodocus',22,-201,-44,.45,.73,'quadruped',.36],
    ['baryonyx',10,133,103,2.8,.42,'biped',.62],
    ['deinocheirus',11,128,65,1.38,.71,'biped',.48],
    ['baryonyx',8,121,123,-.91,1.13,'biped',.62],
  ];
  const assets = new Map(await Promise.all([...new Set(roles.map(role => role[0]))].map(async name => [
    name, await loader.loadAsync(new URL('./animated/' + name + '-atlas.glb', import.meta.url).href),
  ])));
  const { clone } = await import('../vendor/utils/SkeletonUtils.js');
  return roles.map(([name,length,x,z,yaw,offset,mode,speed]) => {
    const asset = assets.get(name);
    const animal = clone(asset.scene);
    const bounds = new THREE.Box3().setFromObject(animal);
    const size = bounds.getSize(new THREE.Vector3());
    const scale = length / Math.max(size.x,size.y,size.z);
    animal.scale.setScalar(scale);
    animal.position.set(x,0,z);
    animal.rotation.y = yaw;
    animal.traverse(node => { if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; } });
    scene.add(animal);
    const mixer = new THREE.AnimationMixer(animal);
    const clip = asset.animations.find(item => /walk/i.test(item.name)) || asset.animations[0];
    const gait = prepareTerrainWalk(animal, {
      mode, scale, x, z, yaw, offset, mixer,
      duration: clip.duration, speed, soleY: bounds.min.y * scale,
    });
    mixer.clipAction(clip).play();
    return gait;
  });
}

function lagoonCaustics(animal, waterClock) {
  animal.traverse(node => {
    if (!node.isMesh) return;
    node.material = node.material.clone();
    node.material.onBeforeCompile = shader => {
      shader.uniforms.waterClock = waterClock;
      shader.vertexShader = 'varying vec3 swimPoint;\n' + shader.vertexShader.replace(
        '#include <worldpos_vertex>', `#include <worldpos_vertex>
        swimPoint=(modelMatrix * vec4(transformed,1.)).xyz;`);
      shader.fragmentShader = 'varying vec3 swimPoint;\nuniform float waterClock;\n'
        + shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec2 p=swimPoint.xz;
        float a=sin(dot(p,vec2(2.13,.92))+waterClock*1.9+sin(p.y*1.1));
        float b=sin(dot(p,vec2(-.88,2.34))-waterClock*1.7+cos(p.x*.74));
        float ripple=pow(max(0.,1.-abs(a+b)),13.);
        float topLight=smoothstep(.1,.68,normal.y+.36);
        totalEmissiveRadiance+=vec3(.08,.19,.13)*ripple*topLight;
      `);
    };
  });
}

async function lagoonSwimmers(scene) {
  const loader = new GLTFLoader();
  const waterClock = {value:0};
  const paths = [
    {name:'plesiosaurus', length:4.7, origin:[-2.5,10.7,105.5], velocity:[3.55,0,-.21],
      yaw:1.30, tempo:1.05, phase:1.5, heave:.17},
    {name:'mosasaurus', length:10.8, origin:[8.5,10.85,95.7], velocity:[-5.1,0,.53],
      yaw:-1.55, tempo:.85, phase:.35, heave:.08},
    {name:'ichthyosaurus', length:2.7, origin:[7.6,9.25,105.9], velocity:[-3.8,.10,-1.30],
      yaw:-1.89, tempo:1.35, phase:.65, heave:.07},
  ];
  const swimmers = await Promise.all(paths.map(async path => {
    const asset = await loader.loadAsync(new URL('./animated/' + path.name + '-atlas.glb', import.meta.url).href);
    const animal = asset.scene;
    const size = new THREE.Box3().setFromObject(animal).getSize(new THREE.Vector3());
    animal.scale.setScalar(path.length / Math.max(size.x,size.y,size.z));
    lagoonCaustics(animal,waterClock);
    const mixer = new THREE.AnimationMixer(animal);
    mixer.clipAction(asset.animations.find(clip => clip.name === 'Swim')).play();
    animal.visible = false;
    scene.add(animal);
    return { animal,mixer,path, origin:new THREE.Vector3(...path.origin),
      velocity:new THREE.Vector3(...path.velocity) };
  }));
  return (time, submerged) => {
    waterClock.value = time;
    const progress = time - 17;
    for (const {animal,mixer,path,origin,velocity} of swimmers) {
      animal.visible = submerged;
      if (!submerged) continue;
      mixer.setTime(progress * path.tempo + path.phase);
      const wave = progress * 2.8 + path.phase;
      animal.position.copy(origin).addScaledVector(velocity,progress);
      animal.position.y += path.heave * Math.sin(wave);
      animal.rotation.set(.043*Math.sin(wave),path.yaw+.071*Math.sin(wave*.55),.055*Math.sin(wave));
    }
  };
}

function lagoonHabitat(scene,clock,footprintScale) {
  const positions=[];
  for(let blade=0;blade<8;blade++){
    const angle=blade*2.399963;
    const sine=Math.sin(angle),cosine=Math.cos(angle);
    const height=.43+.53*hash(blade,32);
    const lean=.19+.43*hash(blade,72);
    function strand(t,side){
      const bend=.18+lean*t*t;
      const width=(.045+.022*hash(blade,98))*Math.sin(Math.PI*(.09+.91*t))**.6;
      return [cosine*bend-sine*side*width,height*t*(1-.14*t*t),sine*bend+cosine*side*width];
    }
    for(let row=0;row<6;row++){
      const a=row/6,b=(row+1)/6;
      positions.push(...strand(a,-1),...strand(b,-1),...strand(a,1),...strand(a,1),...strand(b,-1),...strand(b,1));
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.computeVertexNormals();
  const leaves=new THREE.MeshStandardMaterial({color:0xffffff,side:THREE.DoubleSide,roughness:.68});
  leaves.onBeforeCompile=shader=>{
    shader.uniforms.lagoonCurrent=clock;
    shader.vertexShader='uniform float lagoonCurrent;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
        float sway=sin(lagoonCurrent*1.13+instanceMatrix[3].x*.31+instanceMatrix[3].z*.23);
        transformed.x+=transformed.y*transformed.y*sway*.27;
        transformed.z+=transformed.y*.13*sway;`);
  };
  addLagoonLight(leaves,clock,footprintScale,lagoon);
  const meadow=new THREE.InstancedMesh(geometry,leaves,1450);
  const stoneGeometry=new THREE.IcosahedronGeometry(1,1);
  const stoneMaterial=surface(new THREE.MeshStandardMaterial({color:0xffffff,roughness:.82}),7.5,.83);
  addLagoonLight(stoneMaterial,clock,footprintScale,lagoon);
  const stones=new THREE.InstancedMesh(stoneGeometry,stoneMaterial,310);
  const transform=new THREE.Object3D(),color=new THREE.Color();
  let grassCount=0,stoneCount=0;
  for(let i=0;i<9200&&(grassCount<meadow.count||stoneCount<stones.count);i++){
    const x=lagoon.x+(hash(i,27)*2-1)*lagoon.rx;
    const z=lagoon.z+(hash(i,78)*2-1)*lagoon.rz;
    const depth=lagoon.y-reelGroundHeight(x,z);
    if(ellipse(x,z,lagoon.x,lagoon.z,lagoon.rx,lagoon.rz)>.91||depth<1.15)continue;
    const patch=noise(x*.078+15,z*.085);
    const size=.28+hash(i,61)*.64;
    transform.rotation.set(0,hash(i,16)*Math.PI*2,0);
    if(patch>.54&&grassCount<meadow.count){
      transform.position.set(x,lagoon.y-depth-.014,z);
      transform.scale.set(size,size*Math.min(1.18,depth*.35),size);
      transform.updateMatrix();
      meadow.setMatrixAt(grassCount,transform.matrix);
      meadow.setColorAt(grassCount++,color.setHSL(.20+.078*hash(i,115),.39+.22*hash(i,63),.16+.14*hash(i,164)));
    }else if(patch<.46&&stoneCount<stones.count&&i%3===0){
      transform.position.set(x,lagoon.y-depth-.1,z);
      transform.scale.set(size*.90,size*.31,size*.51);
      transform.updateMatrix();
      stones.setMatrixAt(stoneCount,transform.matrix);
      stones.setColorAt(stoneCount++,color.setHSL(.082+.052*hash(i,133),.11,.24+.20*hash(i,31)));
    }
  }
  meadow.count=grassCount;
  stones.count=stoneCount;
  meadow.receiveShadow=stones.receiveShadow=true;
  scene.add(meadow,stones);
}

function lagoonParticles(scene) {
  const points = [];
  for(let i=0;i<360;i++){
    points.push(-25+hash(i,83)*52,8.0+hash(i,81)*5.,90+hash(i,79)*42);
  }
  const mesh = new THREE.BufferGeometry();
  mesh.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  const material = new THREE.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{time:{value:0}},
    vertexShader:`
      uniform float time;
      void main(){
        vec3 p=position;
        p.y += .12*sin(time*.8+position.x*.39+position.z*.21);
        p.z += cos(time*.25+position.x*.72)*.16;
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_PointSize=clamp(64./max(-view.z,1.),1.,6.);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      void main(){
        float fade=1.-smoothstep(.08,.50,length(gl_PointCoord-.5));
        gl_FragColor=vec4(.74,.94,.80,fade*.26);
      }`,
  });
  const particles = new THREE.Points(mesh,material);
  particles.visible=false;
  scene.add(particles);
  return { particles, time:material.uniforms.time };
}

function propellerWake(scene,flight) {
  const count=144;
  const geometry=new THREE.BufferGeometry();
  const coordinates=new THREE.BufferAttribute(new Float32Array(count*3),3);
  const bubbles=new THREE.BufferAttribute(new Float32Array(count*2),2);
  coordinates.setUsage(THREE.DynamicDrawUsage);
  bubbles.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position',coordinates);
  geometry.setAttribute('bubble',bubbles);
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec2 bubble;
      varying float opacity;
      void main(){
        opacity=bubble.x;
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_PointSize=clamp(bubble.y/max(-p.z,.5),1.,12.);
        gl_Position=projectionMatrix*p;
      }
    `,
    fragmentShader:`
      varying float opacity;
      void main(){
        vec2 d=gl_PointCoord*2.-1.;
        float r=length(d);
        float rim=smoothstep(.38,.71,r)*(1.-smoothstep(.79,1.,r));
        float glint=pow(max(0.,dot(normalize(vec3(d,.25)),normalize(vec3(-.45,.55,1.)))),6.);
        gl_FragColor=vec4(mix(vec3(.39,.70,.61),vec3(.88,.97,.90),glint),opacity*(rim*.77+glint*.32)*(1.-smoothstep(.90,1.,r)));
      }
    `,
  });
  const trail=new THREE.Points(geometry,material);
  trail.name='Submerged propeller bubbles';
  trail.frustumCulled=false;
  trail.visible=false;
  scene.add(trail);
  const camera=new THREE.PerspectiveCamera(), craft=new THREE.Group(), spawn=new THREE.Vector3();
  const puffs=Array.from({length:12},(_,i)=>{
    const age=.035+i*.102;
    return {age,craft:new THREE.Vector3(),rotation:new THREE.Quaternion()};
  });
  return (time,wetness)=>{
    trail.visible=wetness>.02;
    if(!trail.visible)return;
    for(const puff of puffs){
      flight.follow(time-puff.age,camera,craft);
      puff.craft.copy(craft.position);
      puff.rotation.copy(craft.quaternion);
    }
    let active=0;
    for(let i=0;i<count;i++){
      const puff=puffs[i%puffs.length];
      const age=puff.age;
      const side=Math.floor(i/puffs.length)%2===0?-1:1;
      const spin=6.283*hash(i,422)+age*3.5*side+time*.78;
      const spread=.073+(.11+hash(i,843)*.23)*age;
      spawn.set(-7.11-age*1.51,.38+Math.sin(spin)*spread,side*2.58+Math.cos(spin)*spread);
      spawn.applyQuaternion(puff.rotation).add(puff.craft);
      spawn.y+=age*(.31+.33*hash(i,603));
      const below=smooth(lagoon.y-spawn.y,.05,.75);
      const dissolve=1-smooth(age,.39,1.23);
      if(below*dissolve<.025)continue;
      coordinates.setXYZ(active,spawn.x,spawn.y,spawn.z);
      bubbles.setXY(active,wetness*below*dissolve*(.13+.22*hash(i,200)),18+54*hash(i,91));
      active++;
    }
    geometry.setDrawRange(0,active);
    coordinates.needsUpdate=true;
    bubbles.needsUpdate=true;
  };
}

const path = points => new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
const film = shots.map(shot => ({...shot,camera:path(shot.camera), ship:path(shot.ship), aim:path(shot.aim)}));
function titles(ctx, width, height, time, shot, start) {
  const phase = time - start;
  const endFade = 1-smooth(time,shot.end-.75,shot.end);
  const appear = smooth(phase,0,.45) * endFade;
  const title = shot === film[0] || shot === film.at(-1);
  const footer = ctx.createLinearGradient(0,height*.63,0,height);
  footer.addColorStop(0,'#071a1800');footer.addColorStop(1,'#071614c9');
  ctx.fillStyle=footer;ctx.fillRect(0,height*.63,width,height*.37);
  ctx.save();
  ctx.globalAlpha = appear;
  ctx.fillStyle = '#e8bb7b';
  ctx.font = '600 '+Math.round(width*.012)+'px sans-serif';
  const margin = width*.061;
  ctx.fillText(shot.label,margin,height*.80);
  ctx.fillStyle = '#fff5db';
  ctx.font = Math.round(width*(title?.046:.040))+'px Georgia, serif';
  ctx.fillText(shot.title,margin,height*.875);
  ctx.fillStyle = '#e0e5ce';
  ctx.font = '500 '+Math.round(width*.012)+'px sans-serif';
  ctx.fillText(shot.sub,margin,height*.925);
  ctx.restore();
  const fade = Math.max(1-smooth(time,0,.7),smooth(time,duration-1.05,duration));
  if(fade>0) {ctx.fillStyle='rgba(8,20,17,'+fade+')';ctx.fillRect(0,0,width,height);}
}

export async function createReel(width, height, { samples = 1, shutterSeconds = 1 / 48, continuous = false, contactShadows = continuous, interactive = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias:true, preserveDrawingBuffer:!interactive });
  renderer.setSize(width,height,!interactive);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const output = document.createElement('canvas');
  output.width=width;output.height=height;
  const ctx = output.getContext('2d',{alpha:false});
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#adcac9',.00123);
  const optional=promise=>interactive?promise.catch(error=>{
    console.warn('Optional tour scenery could not load:',error);
    return null;
  }):promise;
  const [daylight,photographs]=continuous&&!interactive?
    await Promise.all([photographicDaylight(false),terrainPhotographs(false)]):[null,null];
  const removeFallbackSky=daylight?null:skyEnvironment(scene);
  if(daylight)setPhotographicDaylight(scene,daylight);
  const skyFill=new THREE.HemisphereLight('#d6e5ff','#8a7957',continuous?.65:1.52);
  scene.add(skyFill);
  const sun = new THREE.DirectionalLight(continuous?'#fff0da':'#ffe0ae',continuous?3.1:2.15);
  sun.position.set(-320,500,270);
  sun.castShadow=true;
  const footprintScale = continuous ? islandFootprintScale : 1;
  const shadowSize=continuous&&!interactive?4096:2048;
  sun.shadow.mapSize.set(shadowSize,shadowSize);
  Object.assign(sun.shadow.camera,{left:-510*footprintScale,right:510*footprintScale,bottom:-550*footprintScale,top:520*footprintScale,near:10,far:1100});
  sun.shadow.normalBias=.32;
  sun.shadow.bias=-.00015;
  scene.add(sun);
  const sunOffset=daylight?daylight.direction.clone().multiplyScalar(495):new THREE.Vector3(-290,320,230);
  const lightAnchor=new THREE.Vector3();
  // Concentrate the live shadow map around the chase camera and its visible
  // animals. The offline reel retains the wider, higher-resolution map.
  const sunCameraExtent=interactive?165:235;
  const sunHorizontal=new THREE.Vector3().crossVectors(THREE.Object3D.DEFAULT_UP,sunOffset).normalize();
  const sunVertical=new THREE.Vector3().crossVectors(sunOffset,sunHorizontal).normalize();
  const shadowTexel=2*sunCameraExtent/sun.shadow.mapSize.x;
  if(continuous){
    scene.add(sun.target);
    Object.assign(sun.shadow.camera,{left:-sunCameraExtent,right:sunCameraExtent,
      bottom:-sunCameraExtent,top:sunCameraExtent,near:40,far:900});
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias=interactive?.078:.125;
    sun.shadow.bias=-.00013;
    sun.shadow.radius=2;
  }
  const lagoonClock={value:0};
  const canopyShade=continuous?createCanopyShade(footprintScale):null;
  const flight = continuous ? createFlight(scene,lagoonClock,canopyShade) : null;
  const shower=flight?makeMarshShower(scene):null;
  const island = new THREE.Group();
  island.scale.set(footprintScale,1,footprintScale);
  scene.add(island);
  const terrain=makeTerrain(island,photographs,continuous?lagoonClock:null,footprintScale,shower?.strength,canopyShade);
  if(flight&&photographs)volcanoDebris(island,flight,footprintScale,photographs);
  const waves = water(island,terrain.texture,footprintScale,continuous,daylight,shower?.strength,photographs?.lagoonSand);
  const gate=flight?buildFrontGate(scene,footprintScale,surface):null;
  let twig;
  if(flight&&!window.NautilusGL){
    const tree=feedingTree(footprintScale);
    twig=feedingBranch();
    tree.add(twig);
    scene.add(tree);
  }
  const forestGaps=flight?[...flight.gaps,[browseSite.x/footprintScale,browseSite.z/footprintScale,17,15],[frontGateSite.x+8,frontGateSite.z,38,17]]:[];
  const animateForest = buildReelForest(island,surface,forestGaps,interactive,shower?.strength,canopyShade);
  buildParkStructures(island,surface);
  groundCover(island);
  let updateMeadow;
  if(continuous){
    updateMeadow=meadowGrass(island,flight.gaps,lagoonClock,canopyShade,interactive);
    lagoonHabitat(island,lagoonClock,footprintScale);
    if(!interactive)await buildReelUndergrowth(island,lagoonClock,shower.strength);
  }
  const clouds = daylight||interactive?[]:cloudField(scene);
  const animateSummit=summitVapour(island,continuous);
  const fleet=createNautilus({reelDetail:continuous?fitSaucerReelDetail:null});
  fleet.setPaint('sand-beige');
  if(continuous){
    finishNautilus(fleet.ship);
    const prepared=new Set();
    fleet.ship.traverse(node=>{
      if(!node.isMesh)return;
      for(const material of [node.material].flat()){
        if(prepared.has(material))continue;
        addLagoonLight(material,lagoonClock,footprintScale,lagoon);
        prepared.add(material);
      }
    });
  }
  fleet.setUnderway(true);
  fleet.updateLandingGear(false);
  fleet.updatePropellers(false,0);
  fleet.ship.scale.setScalar(2.05);
  fleet.ship.traverse(node=>{
    if(node.isMesh && !node.userData.exposureSurface){
      node.castShadow=true;
      node.receiveShadow=true;
    }
  });
  scene.add(fleet.ship);
  const [animals, swim] = flight ? [[], () => {}] : await Promise.all([dinosaurs(scene), lagoonSwimmers(scene)]);
  const suspended = lagoonParticles(island);
  const animateWake=flight?propellerWake(scene,flight):null;
  const airFog = scene.fog;
  if(continuous&&interactive){
    // Let the first frame paint before installing the high-detail scenery.
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      const installDaylight=photographicDaylight(true).then(photo=>{
        if(!photo)return;
        setPhotographicDaylight(scene,photo,airFog);
        removeFallbackSky();
        waves.setDaylight(photo);
        sunOffset.copy(photo.direction).multiplyScalar(495);
        sunHorizontal.crossVectors(THREE.Object3D.DEFAULT_UP,sunOffset).normalize();
        sunVertical.crossVectors(sunOffset,sunHorizontal).normalize();
      });
      const installTerrain=terrainPhotographs(true).then(textures=>{
        if(!textures)return;
        terrain.setPhotographs(textures);
        waves.setSand(textures.lagoonSand.value);
        volcanoDebris(island,flight,footprintScale,textures);
      });
      optional(Promise.all([optional(installDaylight),optional(installTerrain)]).then(()=>
        buildReelUndergrowth(island,lagoonClock,shower.strength)));
    }));
  }
  const waterFog = new THREE.FogExp2(continuous?'#2a6a60':'#3a7973',continuous?.029:.048);
  const lensFog=airFog.clone();
  const rainFog=new THREE.Color('#7e9197');
  const clearSun=new THREE.Color('#fff0da');
  const rainSun=new THREE.Color('#d5dff0');
  const camera = new THREE.PerspectiveCamera(46,width/height,1,5600);
  const landing=flight?makeGateLanding(gate,flight.follow,flightDuration,footprintScale):null;
  const reelDuration=flightDuration+landingDuration;
  const target = new THREE.Vector3();
  const expose = samples > 1 ? makeExposure(renderer,width,height,samples,shutterSeconds,
    contactShadows&&continuous,continuous?lagoon.y:null) : null;
  function renderPose(time, shot, start) {
    const phase = clamp((time-start)/(shot.end-start),0,1);
    const ship = shot.ship.getPoint(phase);
    const tangent = shot.ship.getTangent(phase);
    fleet.ship.position.copy(ship);
    fleet.ship.rotation.set(.035*Math.sin(time*1.7),Math.atan2(-tangent.z,tangent.x),-.10-.10*Math.sin(phase*Math.PI),'YXZ');
    shot.camera.getPoint(phase,camera.position);
    camera.position.y = Math.max(camera.position.y,landscape(camera.position.x,camera.position.z)+(shot.submerged ? .45 : 5));
    shot.aim.getPoint(phase,target);
    camera.lookAt(target);
    waves.time.value=time;
    waves.submerged.value = shot.submerged ? 1 : 0;
    if (waves.lagoonMaterial.transparent !== Boolean(shot.submerged)) {
      waves.lagoonMaterial.transparent = Boolean(shot.submerged);
      waves.lagoonMaterial.depthWrite = !shot.submerged;
      waves.lagoonMaterial.needsUpdate = true;
    }
    scene.fog = shot.submerged ? waterFog : airFog;
    suspended.particles.visible = Boolean(shot.submerged);
    suspended.time.value = time;
    swim(time,Boolean(shot.submerged));
    animateSummit(time);
    animateForest(time,camera);
    for(const {sprite,x} of clouds) sprite.position.x=x+time*2.1;
    for (const pose of animals) pose(time);
    renderer.render(scene,camera);
  }
  const chapters = [...flightChapters(),{id:'gate',name:'Saurian Safari front gate',start:flightDuration}];
  const sensorSamples=[[-.28,.19],[0,-.32],[.28,.13]];
  function renderFlightPose(time,index,focus,pilot,wildlifeTime=time,drawLiveFrame) {
    const approachingGate=time>=flightDuration;
    fleet.ship.visible=!pilot?.watch;
    let submerged;
    if(pilot){
      fleet.ship.position.copy(pilot.position);
      fleet.ship.rotation.set(0,pilot.heading,pilot.bank,'YXZ');
      camera.position.copy(pilot.eye);
      camera.lookAt(pilot.target);
      submerged=camera.position.y<lagoon.y&&ellipse(camera.position.x/footprintScale,
        camera.position.z/footprintScale,lagoon.x,lagoon.z,lagoon.rx,lagoon.rz)<1;
      deployLandingGear(fleet,pilot.gear);
      gate.pose(time,pilot.gateOpen?1:0);
    }else{
      submerged=!approachingGate&&flight.follow(time,camera,fleet.ship);
      deployLandingGear(fleet,approachingGate?landing(time,camera,fleet.ship):0);
    }
    if(drawLiveFrame && live?.cameraController){
      live.cameraController(time,pilot,submerged);
      camera.updateMatrixWorld();
    }
    lightAnchor.copy(fleet.ship.position).lerp(camera.position,.25);
    for(const axis of [sunHorizontal,sunVertical]){
      const projection=lightAnchor.dot(axis);
      lightAnchor.addScaledVector(axis,Math.round(projection/shadowTexel)*shadowTexel-projection);
    }
    sun.target.position.copy(lightAnchor);
    sun.position.copy(sun.target.position).add(sunOffset);
    const shoreline=ellipse(camera.position.x/footprintScale,camera.position.z/footprintScale,
      lagoon.x,lagoon.z,lagoon.rx,lagoon.rz);
    const wetLens=shoreline<1.12?1-smooth(camera.position.y,lagoon.y-.30,lagoon.y+.12):0;
    const rainfall=shower.pose(time);
    sun.intensity=THREE.MathUtils.lerp(3.1,1.90,wetLens)*(1-.87*rainfall);
    sun.color.copy(clearSun).lerp(rainSun,rainfall);
    skyFill.intensity=.65+.38*rainfall;
    scene.backgroundIntensity=1.14-.58*rainfall;
    scene.environmentIntensity=.74-.17*rainfall;
    waves.time.value=time;
    waves.submerged.value=wetLens;
    waves.lagoonMaterial.transparent=wetLens>0;
    waves.lagoonMaterial.depthWrite=wetLens===0;
    lensFog.color.copy(airFog.color).lerp(rainFog,rainfall).lerp(waterFog.color,wetLens);
    lensFog.density=THREE.MathUtils.lerp(airFog.density+.0046*rainfall,waterFog.density,wetLens);
    scene.fog=lensFog;
    suspended.particles.visible=submerged;
    suspended.time.value=time;
    animateForest(time,camera);
    animateSummit(time);
    for(const {sprite,x} of clouds) sprite.position.x=x+time*2.1;
    twig?.userData.pose(wildlifeTime*.12%1);
    flight.pose(wildlifeTime,camera);
    updateMeadow?.(camera);
    animateWake(time,wetLens);
    if(drawLiveFrame){
      drawLiveFrame(time,wetLens);
      return;
    }
    if(expose&&samples===sensorSamples.length){
      const [x,y]=sensorSamples[index];
      const projection=camera.projectionMatrix;
      projection.elements[8]+=x*2/width;
      projection.elements[9]+=y*2/height;
      camera.projectionMatrixInverse.copy(projection).invert();
      try{focus?.(camera,wetLens);renderer.render(scene,camera);}
      finally{
        projection.elements[8]-=x*2/width;
        projection.elements[9]-=y*2/height;
        camera.projectionMatrixInverse.copy(projection).invert();
      }
    }else{focus?.(camera,wetLens);renderer.render(scene,camera);}
  }
  function renderFlight(time) {
    if(expose)expose(time,0,reelDuration,renderFlightPose);
    else renderFlightPose(time,0);
    ctx.drawImage(renderer.domElement,0,0);
    const chapter=chapters.findLast(item=>item.start<=time);
    const opacity=1-smooth(time-chapter.start,3.1,4.1);
    if(opacity>0){
      ctx.save();
      ctx.globalAlpha=opacity;
      const shade=ctx.createLinearGradient(0,height*.74,0,height);
      shade.addColorStop(0,'transparent');
      shade.addColorStop(1,'#071614d9');
      ctx.fillStyle=shade;
      ctx.fillRect(0,height*.74,width,height*.26);
      ctx.fillStyle='#efbd71';
      ctx.font='600 '+Math.round(width*.015)+'px sans-serif';
      ctx.fillText('ISLA NUBLAR  /  NAUTILUS',width*.06,height*.84);
      ctx.fillStyle='#fff5db';
      ctx.font=Math.round(width*.034)+'px Georgia';
      ctx.fillText(chapter.name,width*.06,height*.915);
      ctx.restore();
    }
    return output;
  }
  function render(time) {
    if(flight) return renderFlight(time);
    let index = film.findIndex(shot => time < shot.end);
    if(index < 0) index = film.length-1;
    const shot = film[index];
    const start = index ? film[index-1].end : 0;
    const shoot = subframe => renderPose(subframe,shot,start);
    if (expose) expose(time,start,shot.end,shoot);
    else shoot(time);
    ctx.drawImage(renderer.domElement,0,0);
    titles(ctx,width,height,time,shot,start);
    return output;
  }
  const raycaster=new THREE.Raycaster();
  const liveExposure=interactive&&flight&&renderer.extensions.has('EXT_color_buffer_float')
    ?makeExposure(renderer,width,height,1,shutterSeconds,contactShadows,lagoon.y):null;
  let liveEffects=true;
  let shadowTime=-Infinity;
  const shadowAnchor=new THREE.Vector3();
  if(interactive)renderer.shadowMap.autoUpdate=false;
  function drawLiveFrame(time,wetLens){
    if(renderer.shadowMap.enabled){
      const now=performance.now();
      if(now-shadowTime>=110||lightAnchor.distanceToSquared(shadowAnchor)>100){
        renderer.shadowMap.needsUpdate=true;
        shadowTime=now;
        shadowAnchor.copy(lightAnchor);
      }
    }
    // Only the submerged view needs the depth-based water scattering pass.
    // On land the shared canopy and contact shadows stay in the scene.
    if(liveExposure&&liveEffects&&wetLens>.001){
      liveExposure(time,0,Infinity,(_time,_index,focus)=>{
        focus(camera,wetLens);
        renderer.render(scene,camera);
      });
    }else renderer.render(scene,camera);
  }
  const live=interactive&&flight?{
    canvas:renderer.domElement,
    scene,camera,ship:fleet.ship,
    draw(time,pilot,wildlifeTime){
      renderFlightPose(time,0,undefined,pilot,wildlifeTime,drawLiveFrame);
    },
    setEffects(enabled){
      liveEffects=enabled;
      renderer.shadowMap.enabled=enabled;
      if(enabled)shadowTime=-Infinity;
    },
    nearby:()=>flight.nearby(camera.position),
    gate,
    pose:()=>({position:fleet.ship.position.clone(),eye:camera.position.clone(),heading:fleet.ship.rotation.y}),
    resize(w,h){
      renderer.setSize(w,h,false);
      liveExposure?.resize(w,h);
      camera.aspect=w/h;
      camera.updateProjectionMatrix();
    },
    pick(x,y){
      raycaster.setFromCamera(new THREE.Vector2(x,y),camera);
      const animal=flight.pick(raycaster);
      if(!animal)return null;
      const ground=raycaster.intersectObject(island.children.find(child=>child.name==='Island terrain'))[0];
      return !ground||animal.distance<ground.distance?animal.name:null;
    },
  }:undefined;
  return { render, live, prepare:flight?(time,position)=>flight.prepare(time,landing.position,position,interactive):undefined,
    residentCount: flight?.residentCount, flierCount: flight?.flierCount,
    chapters:flight?chapters:undefined, duration:flight?reelDuration:duration };
}
