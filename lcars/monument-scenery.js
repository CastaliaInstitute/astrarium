import * as THREE from './vendor/three.module.js';
import { mergeGeometries } from './vendor/utils/BufferGeometryUtils.js';

const { lerp } = THREE.MathUtils;

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export const drivewayDetail = { x: 60, z: 68 };
// Approximate roof extents in metres from the bundled aerial, east and south.
export const roofs = [
  {x:-18.3,z:6.1,w:15.7,d:6.6,angle:-.045,h:3.55},
  {x:-18.4,z:19.7,w:16.2,d:9.4,angle:.04,h:3.8},
  {x:3.4,z:-14.1,w:9.9,d:6.3,angle:.04,h:3.1}
];
const lane=[[-12,6],[-6,4],[0,1],[8,.6],[14,.4],[18,-1],[22,-4],[25,-8],[27,-14],[28.5,-23],[28.6,-37],[28,-55]];
function clearance(x,z){
  let dist=Infinity;
  for(let i=1;i<lane.length;i++){
    const [a,b]=lane[i-1],[c,d]=lane[i],u=c-a,v=d-b;
    const t=THREE.MathUtils.clamp(((x-a)*u+(z-b)*v)/(u*u+v*v),0,1);
    dist=Math.min(dist,Math.hypot(x-a-u*t,z-b-v*t));
  }
  return dist;
}
export function insideDriveway(x,z){
  if(Math.abs(z+56)<5 && Math.abs(x)<105)return true;
  if(x>26&&x<43&&Math.abs(z)<6)return true;
  if(x< -34||x>37||z< -64||z>32)return false;
  if(x>-5 && x<32 && z>-9 && z<10)return true;
  return clearance(x,z)<4.6 || (x>-13&&x<9&&z>-13&&z<14) ||
    roofs.some(r=>Math.abs(x-r.x)<r.w/2+3&&Math.abs(z-r.z)<r.d/2+3);
}
const laneShader=lane.slice(1).map(([x,z],i)=>
  'dist=min(dist,segment(p,vec2('+lane[i].map(n=>n.toFixed(2))+'),vec2('+x.toFixed(2)+','+z.toFixed(2)+')));').join('\n');


export function drivewaySurface(surface, close = false) {
  surface.customProgramCacheKey = () => 'driveway-ground-' + (close ? 'detail' : 'surrounding');
  surface.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 groundMetres;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ngroundMetres = position.xz;');
    shader.uniforms.canopyShade={value:surface.userData.canopyShade??null};
    shader.fragmentShader = `varying vec2 groundMetres;
      uniform sampler2D canopyShade;
      float gravelCorner(vec2 p) {
        vec3 q=fract(vec3(p.xyx)*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noiseAt(vec2 p) {
        vec2 cell=floor(p), t=fract(p);
        t=t*t*(3.-2.*t);
        float a=gravelCorner(cell), b=gravelCorner(cell+vec2(1.,0.));
        float c=gravelCorner(cell+vec2(0.,1.)), d=gravelCorner(cell+vec2(1.,1.));
        return mix(mix(a,b,t.x),mix(c,d,t.x),t.y);
      }
      float packedGravel(vec2 p) {
        float gravel=noiseAt(p*29.);
        float dust=noiseAt(p*3.7);
        return mix(gravel,dust,.27);
      }
      float segment(vec2 p, vec2 a, vec2 b){
        vec2 v=b-a;
        return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.));
      }
      float driveway(vec2 p){
        float dist=100.;
        ${laneShader}
        return dist;
      }
      float apron(vec2 p) {
        vec2 q=vec2((p.x+.35*p.y+1.5)/14.,(p.y-1.6)/9.8);
        float clearing=1.-smoothstep(.64,1.18,length(q)+noiseAt(p*.44)*.16);
        float turnaround=1.-smoothstep(.70,1.22,length((p-vec2(-7.,6.))*vec2(.155,.11)));
        return max(clearing,turnaround);
      }
    ` + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      ${close ? '' : `if (abs(groundMetres.x) < ${drivewayDetail.x.toFixed(1)} &&
        abs(groundMetres.y) < ${drivewayDetail.z.toFixed(1)}) discard;`}
      float laneDistance=100.;
      float wear=0.;
      if(abs(groundMetres.x)<55. && abs(groundMetres.y)<65.){
        laneDistance=driveway(groundMetres);
        float edge=noiseAt(groundMetres*1.8)*.35;
        float width=2.3+1.5*smoothstep(48.,55.,-groundMetres.y);
        wear=max(apron(groundMetres),1.-smoothstep(width-.38,width+.32,laneDistance+edge));
        wear=max(wear,1.-smoothstep(3.8,4.9,segment(groundMetres,vec2(2.,0.),vec2(3.,-11.))+edge));
      }
      float street=1.-smoothstep(3.2,3.9,abs(groundMetres.y+56.0));
      street*=1.-smoothstep(44.,59.,abs(groundMetres.x));
      wear=max(wear,street);
      float groundFootprint=max(length(dFdx(groundMetres)),length(dFdy(groundMetres)));
      float chip=mix(packedGravel(groundMetres),.5,smoothstep(.017,.15,groundFootprint));
      float gravelPatch=noiseAt(groundMetres*.39);
      vec3 aggregate=mix(vec3(.235,.177,.126),vec3(.398,.322,.238),gravelPatch);
      aggregate*=.65+.66*chip;
      float wheel=1.-smoothstep(.08,.46,abs(laneDistance-.92));
      aggregate*=1.-.21*wheel;
      aggregate=mix(aggregate,vec3(.19,.172,.149)*(.76+.4*chip),street);
      vec3 woodland=mix(vec3(.048,.055,.021),vec3(.17,.145,.071),gravelPatch);
      float localMix=1.-smoothstep(36.,60.,length(groundMetres));
      float turf=noiseAt(groundMetres*4.);
      woodland*=.57+.61*turf+.23*noiseAt(groundMetres*1.3);
      diffuseColor.rgb=mix(diffuseColor.rgb,woodland*(.68+.56*chip),localMix*.73);
      diffuseColor.rgb=mix(diffuseColor.rgb,aggregate,wear*.98);
      float contact=100.;
      ${roofs.map(r=>'contact=min(contact,length(max(abs(groundMetres-vec2('+r.x+','+r.z+'))-vec2('+r.w/2+','+r.d/2+'),0.)));').join('\n')}
      diffuseColor.rgb*=.45+.55*smoothstep(0.,2.8,contact);
      diffuseColor.rgb*=1.-texture2D(canopyShade,groundMetres/160.+.5).a*
        (1.-smoothstep(68.,80.,max(abs(groundMetres.x),abs(groundMetres.y))));
    `).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 slope=dFdx(vViewPosition);
      vec3 crossSlope=dFdy(vViewPosition);
      vec3 u=cross(normal,crossSlope), v=cross(slope,normal);
      float denominator=dot(slope,u);
      float grain=(chip-.5)*wear*.005;
      normal=normalize(abs(denominator)*normal-sign(denominator)*(dFdx(grain)*u+dFdy(grain)*v));
    `);
  };
  return surface;
}

function branchCluster(seed, coarse) {
  const random = seeded(seed), parts = [];
  const count = coarse ? 9 : 56;
  const crown = new THREE.IcosahedronGeometry(1, 0);
  const transform = new THREE.Object3D();
  for (let j = 0; j < count; j++) {
    const tier = j / count;
    const azimuth = j * 2.39996 + random() * .37;
    const reach = (1 - tier) ** .92 * lerp(.07, .194, random());
    const length = (.059 + .13 * (1 - tier) ** .9) * lerp(.75, 1.2, random());
    transform.position.set(Math.cos(azimuth) * reach, lerp(.26, .98, tier) + .08 * (random() - .5),
      Math.sin(azimuth) * reach);
    transform.rotation.set(Math.sin(azimuth) * .24, -azimuth, -.11);
    transform.scale.set(length, lerp(.037, .077, random()) * (1 - tier * .48), length * .65);
    transform.updateMatrix();
    const branch = crown.clone().applyMatrix4(transform.matrix);
    const colors = new Float32Array(branch.attributes.position.count * 3);
    const color = new THREE.Color().setHSL(lerp(.18, .28, random()), lerp(.22, .46, random()),
      lerp(.22, .39, random()));
    for (let k = 0; k < colors.length; k += 3) color.toArray(colors, k);
    branch.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(branch);
  }
  // A tapered evergreen core connects the branch fans to the trunk at a distance.
  const core=new THREE.ConeGeometry(.235,.79,coarse?6:9,1).translate(0,.61,0).toNonIndexed();
  const rgb=new Float32Array(core.attributes.position.count*3);
  const pine=new THREE.Color(0x697c55);
  for(let i=0;i<rgb.length;i+=3)pine.toArray(rgb,i);
  core.setAttribute('color',new THREE.BufferAttribute(rgb,3));
  parts.push(core);
  const canopy = mergeGeometries(parts);
  crown.dispose();
  parts.forEach(part => part.dispose());
  return canopy;
}

export function addDrivewayWoodland(group, trees) {
  // Bake soft contact shading into the ground below nearby pine crowns.
  const shade=document.createElement('canvas');
  shade.width=shade.height=512;
  const ctx=shade.getContext('2d');
  ctx.translate(256,256);ctx.scale(3.2,3.2);
  for(const [x,,z,h] of trees){
    if(Math.abs(x)>89||Math.abs(z)>89)continue;
    const g=ctx.createRadialGradient(x,z,0,x,z,h*.43);
    g.addColorStop(0,'rgba(0,0,0,.77)');g.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=g;ctx.fillRect(x-h*.5,z-h*.5,h,h);
  }
  const shadow=new THREE.CanvasTexture(shade);
  shadow.flipY=false;
  for(const ground of group.children.slice(0,2)){
    ground.material.userData.canopyShade=shadow;
    ground.material.addEventListener('dispose',()=>shadow.dispose());
  }
  const subsets = new Map();
  for (const [i, tree] of trees.entries()) {
    const near = Math.hypot(tree[0], tree[2]) < 75;
    const variant = i % 3 + (near ? 0 : 3);
    if (!subsets.has(variant)) subsets.set(variant, []);
    subsets.get(variant).push(tree);
  }
  const random = seeded(717);
  const transform = new THREE.Object3D(), tint = new THREE.Color();
  for (const [variant, locations] of subsets) {
    const coarse = variant >= 3;
    const needles = new THREE.InstancedMesh(branchCluster(100 + variant, coarse),
      new THREE.MeshStandardMaterial({ color: 0xa5afa0, vertexColors: true, roughness: .95 }), locations.length);
    const bark = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(.044, .14, 1, coarse ? 5 : 8),
      new THREE.MeshStandardMaterial({ color: 0x645241, roughness: .95 }), locations.length);
    needles.castShadow = bark.castShadow = !coarse;
    needles.receiveShadow = !coarse;
    for (const [index, [x, y, z, height]] of locations.entries()) {
      const width = height * lerp(.64, 1.1, random());
      const yaw = random() * Math.PI * 2;
      transform.position.set(x, y, z);
      transform.rotation.set((random() - .5) * .14, yaw, (random() - .5) * .13);
      transform.scale.set(width, height, width * lerp(.76, 1.12, random()));
      transform.updateMatrix();
      needles.setMatrixAt(index, transform.matrix);
      needles.setColorAt(index, tint.setHSL(.19 + .08 * random(), .19 + .11 * random(), .34 + .15 * random()));
      transform.position.y = y + height * .33;
      transform.scale.set(.6 + .3 * random(), height * .66, 1);
      transform.updateMatrix();
      bark.setMatrixAt(index, transform.matrix);
    }
    group.add(needles, bark);
  }
}

export function addDrivewayStructure(group, ground) {
  // Batch the siding, roof seams and window joinery in a single vertex-coloured mesh.
  const parts=[],cube=new THREE.BoxGeometry(),tint=new THREE.Color();
  const board=0xe8d9b8,glass=0x314d56,shadow=0x352e29,metal=0x777b75;
  let transform=new THREE.Matrix4();
  function piece(geometry,color,x,y,z,rx=0,ry=0,rz=0){
    geometry.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz))
      .setPosition(x,y,z)).applyMatrix4(transform);
    const rgb=new Float32Array(geometry.attributes.position.count*3);
    tint.setHex(color);
    for(let i=0;i<rgb.length;i+=3)tint.toArray(rgb,i);
    geometry.setAttribute('color',new THREE.BufferAttribute(rgb,3));
    parts.push(geometry);
  }
  function box(x,y,z,w,h,d,color,rx=0,ry=0,rz=0){
    piece(cube.clone().scale(w,h,d),color,x,y,z,rx,ry,rz);
  }
  for(const [index,r] of roofs.entries()){
    const {x,z,w,d,h,angle}=r;
    const level=ground(x,z);
    if(!Number.isFinite(level))continue;
    transform.makeRotationY(angle).setPosition(x,level,z);
    const siding=[0xb59b78,0x9f8060,0x899783][index],roof=[0x656b69,0x535a5d,0x45594f][index];
    const pitch=index===1 ? .43 : .34,run=d*.5+.51,tilt=Math.atan(pitch);
    box(0,-1,0,w+.05,2.34,d+.05,0x776d60);
    box(0,h/2,0,w,h,d,siding);
    for(const sign of [-1,1]){
      // Overlapping boards on both gable ends close the roof above the walls.
      const rise=d*.5*pitch;
      for(let n=0;n<16;n++){
        box(sign*(w/2-.06),h+(n+.5)*rise/16,0,.13,rise/16+.006,d*(1-n/16),siding);
      }
      box(0,h+(d*.5-run*.5)*pitch,sign*run*.5,w+1,.22,run/Math.cos(tilt),roof,sign*tilt);
      for(let a=-w*.5-.28;a<w*.5+.4;a+=.62)
        box(a,h+(d*.5-run*.5)*pitch+.12,sign*run*.5,.037,.05,run/Math.cos(tilt),metal,sign*tilt);
      box(0,h-.17,sign*run,w+1,.2,.12,board);
      for(const end of [-1,1]){
        box(end*(w*.5+.48),h+(d*.5-run*.5)*pitch,sign*run*.5,.12,.24,run/Math.cos(tilt),board,sign*tilt);
        box(end*(w*.5-.04),h*.5,sign*d*.5,.16,h,.17,board);
      }
      for(let y=.38;y<h-.25;y+=.235)box(0,y,sign*d*.5,w,.029,.037,0x806951);
      if(index===2&&sign===1)continue;
      for(let a=-w*.5+2;a<w*.5-1;a+=3.8){
        const wall=sign*d*.5;
        box(a,1.85,wall+sign*.053,1.7,1.6,.12,board);
        box(a,1.85,wall+sign*.12,1.48,1.37,.045,glass);
        box(a,1.85,wall+sign*.16,.065,1.42,.06,board);
        box(a,2.06,wall+sign*.16,1.5,.06,.05,board);
        box(a,1.03,wall+sign*.14,1.86,.1,.29,board);
      }
    }
    box(0,h+d*.5*pitch+.13,0,w+1.1,.15,.29,metal);
    if(index===2){
      for(const a of [-2.12,2.12]){
        box(a,1.27,d*.5+.04,3.72,2.62,.17,board);
        for(let j=0;j<5;j++)box(a,.31+j*.48,d*.5+.143,3.45,.455,.045,0xc3bdab);
        for(let j=-1;j<=1;j++)box(a+j*.97,2.22,d*.5+.181,.81,.26,.05,glass);
      }
    }else{
      box(w/2+.09,1.23,0,.2,2.55,1.47,board);
      box(w/2+.21,1.15,0,.08,2.3,1.18,0x70432d);
      box(w/2+.265,1.6,0,.05,.88,.78,glass);
      box(w/2+1.15,.07,0,2.4,.3,4.4,0x928673);
      box(w/2+1,2.9,0,2.8,.17,4.7,roof,0,0,-.13);
      for(const sign of [-1,1])box(w/2+1.98,1.43,sign*1.93,.18,2.68,.18,0x735337);
      box(-w*.29,h+d*.5*pitch,1.1,.9,2.25,.84,0x8e6752);
      box(-w*.29,h+d*.5*pitch+1.15,1.1,1.06,.18,1,shadow);
    }
  }
  transform.identity();
  const random=seeded(912);
  for(let i=0;i<220;i++){
    const x=random()*57-24,z=random()*70-49;
    const dist=clearance(x,z);
    if(dist<3.2||dist>7||insideDriveway(x,z))continue;
    const size=.16+random()*.46;
    piece(new THREE.SphereGeometry(size,5,3).scale(1,.63,.86),
      0x978571,x,ground(x,z),z,.28,random()*6,.22);
  }
  const mesh=new THREE.Mesh(mergeGeometries(parts),new THREE.MeshStandardMaterial({
    vertexColors:true,roughness:.82}));
  mesh.name='Monument · aerial footprint reconstruction';
  mesh.receiveShadow=mesh.castShadow=true;
  group.add(mesh);
  cube.dispose();parts.forEach(p=>p.dispose());
}
