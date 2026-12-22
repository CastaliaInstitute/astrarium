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
// South-facing reference and existing aerial, in local east / south metres.
export const roofs = [
  {x:-14.7,z:17.6,w:15.4,d:12.5,angle:0,h:6.38},
  {x:-23.4,z:6.1,w:7.1,d:12.9,angle:0,h:3.43},
  {x:4.1,z:-17.3,w:7.2,d:13.4,angle:.025,h:3.18}
];
const lane=[[-12,6],[-6,4],[0,1],[8,.6],[14,.4],[18,-1],[22,-4],[25,-8],[27,-14],[28.5,-23],[28.6,-37],[28,-56.78]];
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
  if(Math.abs(z+57.06-.00504*x)<5 && Math.abs(x)<105)return true;
  if(x>26&&x<43&&Math.abs(z)<6)return true;
  if(x>-28 && x<0 && z>10 && z<34)return true;
  if(x< -34||x>37||z< -64||z>32)return false;
  if(x>-21 && x<3 && z>-7 && z<16)return true;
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
        vec2 q=abs(p-vec2(-9.5,3.3))-vec2(9.1,5.65);
        float court=length(max(q,0.))+min(max(q.x,q.y),0.)-2.1;
        float neck=segment(p,vec2(-2.,1.),vec2(9.,.7))-3.6;
        float flare=length((p-vec2(-1.,-1.))*vec2(.82,1.))-4.6;
        return 1.-smoothstep(-.24,.32,min(court,min(neck,flare))+noiseAt(p*2.)*.19);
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
      float street=1.-smoothstep(3.2,3.9,abs(groundMetres.y+57.06-.00504*groundMetres.x));
      street*=1.-smoothstep(44.,59.,abs(groundMetres.x));
      wear=max(wear,street);
      float groundFootprint=max(length(dFdx(groundMetres)),length(dFdy(groundMetres)));
      float chip=mix(packedGravel(groundMetres),.5,smoothstep(.017,.15,groundFootprint));
      float gravelPatch=noiseAt(groundMetres*.39);
      vec3 aggregate=mix(vec3(.37,.217,.177),vec3(.515,.35,.274),gravelPatch);
      aggregate*=.65+.66*chip;
      float wheel=1.-smoothstep(.08,.46,abs(laneDistance-.92));
      aggregate*=1.-.115*wheel;
      aggregate=mix(aggregate,vec3(.19,.172,.149)*(.76+.4*chip),street);
      vec3 woodland=mix(vec3(.032,.078,.028),vec3(.17,.224,.073),gravelPatch);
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
  const pine=new THREE.Color(0x657858);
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
  ctx.fillStyle='rgba(0,0,0,.38)';
  for(const r of roofs){
    ctx.fillRect(r.x-r.w/2-1.6,r.z-r.d/2-1.1,r.w+2.1,r.d+1.5);
  }
  for(const [x,,z,h] of trees){
    if(Math.abs(x)<66&&Math.abs(z)<66){
      ctx.save();ctx.translate(x-h*.14,z-h*.1);ctx.rotate(.62);
      ctx.beginPath();ctx.ellipse(0,0,h*.34,h*.19,0,0,Math.PI*2);
      ctx.fillStyle='rgba(0,0,0,.24)';ctx.fill();ctx.restore();
    }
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
  const board=0xe8d9b8,metal=0x777b75;
  let transform=new THREE.Matrix4();
  function piece(geometry,color,x,y,z,rx=0,ry=0,rz=0){
    geometry.deleteAttribute("uv");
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
  const cream=0xf4f0df,slate=0x516155,stone=0x799985,wall=0xa2bf9f,pane=0x203e40;
  // Hip roof with a ridge along the longer axis. Individual faces have flat normals.
  function hip(x,z,w,d,h,rise,colour=slate){
    const a=w/2,b=d/2,rx=Math.max(0,a-b),rz=Math.max(0,b-a);
    const corners=[[-a,0,-b],[a,0,-b],[a,0,b],[-a,0,b]];
    const ridge=[[-rx,rise,-rz],[rx,rise,-rz],[rx,rise,rz],[-rx,rise,rz]];
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      const geom=new THREE.BufferGeometry();
      geom.setAttribute('position',new THREE.Float32BufferAttribute([...corners[i],...ridge[i],...ridge[j],...corners[j]],3));
      geom.setIndex(rx+rz===0 || (i%2===0?rx:rz)===0?[0,1,3]:[0,1,2,0,2,3]);
      geom.computeVertexNormals();
      piece(geom,colour,x,h,z);
      const u=corners[i],v=ridge[i];
      const line=new THREE.Vector3(v[0]-u[0],rise,v[2]-u[2]);
      const cap=new THREE.CylinderGeometry(.068,.068,line.length(),6);
      cap.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),line.normalize()));
      piece(cap,0xb4b6bb,x+(u[0]+v[0])/2,h+rise/2,z+(u[2]+v[2])/2);
    }
    box(x,h-.12,z,w,.23,d,cream);
    if(rx||rz)box(x,h+rise,z,2*rx+.16,.14,2*rz+.16,0xb3b5b8);
  }
  function sash(x,y,z,yaw=0,w=1.25,h=1.62){
    const outer=transform.clone();
    transform.multiply(new THREE.Matrix4().makeRotationY(yaw).setPosition(x,y,z));
    box(0,0,0,w+.21,h+.21,.13,cream);
    box(0,0,-.08,w,h,.065,pane);
    box(0,.06,-.13,w,.065,.06,cream);
    box(0,0,-.13,.055,h,.07,cream);
    box(0,-h/2-.09,-.06,w+.32,.12,.3,cream);
    transform=outer;
  }
  function shell(w,d,h,paint){
    box(0,-.88,0,w+.05,2.24,d+.05,0x85837d);
    box(0,h/2,0,w,h,d,paint);
    for(const side of [-1,1]){
      for(let y=.36;y<h-.26;y+=.24){
        box(0,y,side*d/2,w,.018,.027,stone);
        box(side*w/2,y,0,.027,.018,d,stone);
      }
      for(const end of [-1,1])box(side*w/2,h/2,end*d/2,.18,h,.18,cream);
    }
  }

  // Paired wall and eave stations keep the deck, fascias and rails aligned
  // through the clipped corners and the projecting garden bay.
  function gardenPorch(w,d){
    const a=w/2,b=d/2;
    const stations=[
      [-a,-b,-a-2.17,-b-2.16],[-a,b,-a-2.17,b+.8],
      [-a,b,-a-.8,b+2.17],[-3.25,b,-3.25,b+2.17],
      [-1.9,b,-1.9,b+3.08],[1.9,b,1.9,b+3.08],
      [3.25,b,3.25,b+2.17],[a,b,a+.8,b+2.17],
      [a,b,a+2.17,b+.8],[a,-b,a+2.17,-b-2.16]
    ];
    function panel(i,inner,outer,color){
      const [x,z,u,v]=stations[i],[X,Z,U,V]=stations[i+1];
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute([
        x,inner,z,u,outer,v,U,outer,V,X,inner,Z],3));
      g.setIndex(x===X&&z===Z?[0,1,2]:[0,1,2,0,2,3]);
      g.computeVertexNormals();
      if(g.attributes.normal.getY(0)<0){
        g.setIndex(x===X&&z===Z?[0,2,1]:[0,2,1,0,3,2]);
        g.computeVertexNormals();
      }
      piece(g,color,0,0,0);
    }
    function post(x,z){
      box(x,1.82,z,.16,2.52,.16,cream);
      box(x,.85,z,.26,.67,.26,0xe5dfd0);
      box(x,1.2,z,.29,.08,.29,cream);
      box(x,2.94,z,.3,.22,.3,cream);
      box(x,-.29,z,.25,1.82,.25,0x6c6158);
    }
    const base=transform.clone();
    for(let i=0;i<stations.length-1;i++){
      const [,,x,z]=stations[i],[,,u,v]=stations[i+1];
      const len=Math.hypot(u-x,v-z),yaw=-Math.atan2(v-z,u-x);
      panel(i,.59,.59,0x705746);
      panel(i,3.91,3.16,0x536859);
      transform.multiply(new THREE.Matrix4().makeRotationY(yaw).setPosition(x,0,z));
      box(len/2,.47,0,len+.04,.24,.16,cream);
      box(len/2,.07,0,len,.61,.09,0x64584e);
      box(len/2,3.075,0,len+.09,.21,.22,cream);
      box(len/2,3.19,0,len+.12,.07,.26,0x37675a);
      // Recessed boards in the covered areas, with a lighter outer edge.
      if(i===0||i===2||i===4||i===6||i===8){
        const depth=i===4?3.08:2.17;
        for(let j=0;j<Math.floor(depth/.165);j++)
          box(len/2,.595,-.09-j*.165,len,.012,.155,j<2 ? 0x957354 : j%2 ? 0x6d5142 : 0x765847);
      }
      const count=i===4 ? 1 : Math.ceil(len/2.75);
      for(let j=0;j<count;j++)post(j*len/count,0);
      if(i===stations.length-2)post(len,0);
      const rail=(start,end)=>{
        for(const y of [.74,1.5])box((start+end)/2,y,0,end-start,.09,.105,cream);
        const bars=Math.ceil((end-start)/.195);
        for(let j=1;j<bars;j++)box(start+(end-start)*j/bars,1.12,0,.048,.72,.048,0xe7e3da);
      };
      if(i===4){
        rail(0,.88);rail(len-.88,len);
        post(.88,0);post(len-.88,0);
        for(let j=0;j<4;j++)box(len/2,.49-j*.15,.19+j*.34,2.04,.16,.37,0xb29b81);
      }else rail(0,len);
      transform=base.clone();
    }
    // Garden door and shallow pediment above the steps.
    box(0,1.7,b+.09,1.66,2.27,.18,cream);
    box(0,1.67,b+.21,1.44,2.12,.1,0x55594f);
    box(0,1.96,b+.28,1.19,1.23,.06,pane);
    hip(0,b+1.79,4.13,3.31,3.3,.99,0x516155);
  }
  // Local -Z faces the driveway. Positive X is left in a front elevation.
  function victorianHome(width,depth,h){
    const front=-depth/2, green=0x347469, roof=0x516155, rose=0x9c5d51;
    shell(width,depth,h,wall);
    gardenPorch(width,depth);
    hip(0,0,width+.86,depth+.92,h,3.28,roof);
    for(const sign of [-1,1])for(const y of [1.87,4.93]){
      for(const z of [-5.35,-2.52,.16,2.92,5.35])
        sash(sign*(width/2+.04),y,z,-sign*Math.PI/2);
      for(const x of [1.65,4.74])sash(sign*x,y,depth/2+.04,Math.PI);
    }
    function triangle(x,y,z,a,rise,color){
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute([-a,0,0,0,rise,0,a,0,0],3));
      g.setIndex([0,1,2]);g.computeVertexNormals();piece(g,color,x,y,z);
    }
    function gable(x,z,y,a,rise,run,color){
      triangle(x,y,z,a,rise,color);
      const angle=Math.atan2(rise,a),length=Math.hypot(a,rise);
      for(const side of [-1,1]){
        const cx=x+side*a/2,cy=y+rise/2,tilt=-side*angle;
        box(cx,cy,z+run/2,length+.18,.135,run,roof,0,0,tilt);
        box(cx,cy,z-.045,length+.19,.15,.12,cream,0,0,tilt);
        box(cx,cy,z-.12,length+.18,.069,.045,green,0,0,tilt);
      }
      box(x,y,z,a*2,.12,.15,cream);
    }
    for(const side of [-1,1]){
      const x=side*4.48;
      gable(x,front-.47,h,2.13,1.99,4.4,green);
      for(let j=1;j<10;j++)box(x,h+j*.18,front-.485,4.11-j*.38,.026,.03,0x265a54);
      // Arched fanlights and paired upper sashes under the cross gables.
      piece(new THREE.CircleGeometry(.7,20,0,Math.PI),pane,x,h+.015,front-.54,0,Math.PI);
      piece(new THREE.TorusGeometry(.73,.077,5,22,Math.PI),cream,x,h,front-.56,0,Math.PI);
      for(let j=1;j<6;j++){
        const t=j*Math.PI/6;
        box(x+.34*Math.cos(t),h+.34*Math.sin(t),front-.57,.68,.027,.028,cream,0,0,t);
      }
      for(const dx of [-.61,.61])sash(x+dx,5.2,front-.06,0,1,1.84);
      for(const dx of [-.68,.68])sash(x+dx,1.97,front-.06,0,.96,1.89);
      sash(side*2.67,5.18,front-.05,0,.86,1.56);
    }
    // Faceted tower. Each band overlaps the one below like a course of shingles.
    const bx=.06,bz=front-.63,oct=Math.PI/8;
    function octagon(top,bottom,height,y,color){
      piece(new THREE.CylinderGeometry(top,bottom,height,8),color,bx,y,bz,0,oct);
    }
    octagon(1.89,1.89,h+1.43,(h-.57)/2,wall);
    for(let i=0;i<32;i++)octagon(1.895,1.912,.028,.12+i*.207,stone);
    for(let j=0;j<8;j++){
      const t=oct+j*Math.PI/4;
      box(bx-1.888*Math.sin(t),3.39,bz-1.888*Math.cos(t),.135,6.78,.14,cream,0,t);
    }
    for(let j=-2;j<=2;j++){
      const t=j*Math.PI/4;
      for(const y of [1.96,5.07]){
        const x=bx-1.76*Math.sin(t),z=bz-1.76*Math.cos(t);
        sash(x,y,z,t,.97,1.86);
        const save=transform.clone();
        transform.multiply(new THREE.Matrix4().makeRotationY(t).setPosition(x,y,z));
        for(const dy of [.36,.66])box(0,dy,-.132,.97,.032,.04,cream);
        if(y>4){
          box(0,1.22,0,1.17,.48,.13,cream);
          box(0,1.22,-.08,.98,.3,.06,0x638080);
        }
        transform=save;
      }
    }
    octagon(2.2,2.12,.17,6.82,cream);
    octagon(2.23,2.23,.075,6.94,green);
    for(let i=0;i<26;i++){
      const radius=2.27-i*.085;
      octagon(radius-.1,radius,.184,7.05+i*.17,i%2?0x465c50:roof);
    }
    piece(new THREE.CylinderGeometry(.015,.07,1,8),0x293c39,bx,11.56,bz);
    for(const y of [11.42,11.8])piece(new THREE.SphereGeometry(.085,8,5),metal,bx,y,bz);
    // The porch returns stop at the tower. The entry breaks the left railing.
    const lip=front-2.16,door=3.16;
    for(const side of [-1,1]){
      const x=side*5.14;
      box(x,.29,front-1.05,6.56,.58,2.23,green);
      box(x,.56,front-1.05,6.57,.12,2.27,cream);
      box(x,3.48,front-1,6.65,.15,2.69,roof,-.29);
      box(x,3.09,lip,6.61,.2,.2,cream);
      box(x,2.94,lip,6.6,.09,.15,green);
      const points=side===1?[2.01,4.31,6.3,8.42]:[-8.42,-6.3,-4.15,-2.01];
      for(const u of points){
        piece(new THREE.CylinderGeometry(.07,.09,2.48,8),cream,u,1.82,lip);
        for(const y of [.97,2.48,2.8,2.93])box(u,y,lip,.205,.099,.205,y===2.48?rose:cream);
        box(u,.87,lip,.22,.62,.22,cream);
      }
      for(let j=0;j<3;j++){
        const a=points[j],b=points[j+1];
        if(side===1&&j===0)continue;
        for(const y of [.72,1.48])box((a+b)/2,y,lip,b-a,.086,.11,cream);
        for(let u=a+.18;u<b-.09;u+=.18)box(u,1.09,lip,.049,.73,.05,cream);
      }
    }
    box(door,1.8,front-.17,1.49,2.48,.23,cream);
    box(door,1.78,front-.31,1.26,2.36,.12,0x493a30);
    for(const side of [-1,1]){
      box(door+side*1.22,.97,lip-.84,.09,.105,1.87,cream,-.37);
      for(let i=0;i<5;i++)box(door+side*1.22,.96-i*.13,lip-.21-i*.31,.075,.78,.075,cream);
    }
    box(door,2.12,front-.39,.94,1.32,.07,pane);
    for(let i=0;i<5;i++)box(door,.53-i*.13,lip-.21-i*.31,2.23,.16,.34,cream);
    gable(door,lip-.24,3.15,1.48,.9,2.4,rose);
    for(let i=-3;i<=3;i++){
      const angle=i*.31;
      box(door+.37*Math.sin(angle),3.15+.37*Math.cos(angle),lip-.27,.054,.74,.063,0x633934,0,0,-angle);
    }
    box(door,3.15,lip-.3,2.48,.21,.18,cream);
    box(-2.9,h+1.39,-3.65,.84,3.19,.9,0x955f46);
    box(-2.9,h+3,-3.65,.99,.19,1.05,0x744b3e);
    piece(new THREE.CylinderGeometry(.1,.13,.5,8),metal,-2.9,h+3.28,-3.65);
  }
  for(const [index,r] of roofs.entries()){
    const {x,z,w,d,h,angle}=r;
    const level=ground(x,z);
    if(!Number.isFinite(level))continue;
    transform.makeRotationY(angle).setPosition(x,level,z);
    if(index===0){
      transform.multiply(new THREE.Matrix4().makeRotationY(-Math.PI/2));
      victorianHome(d,w,h);
    }else if(index===1){
      shell(w,d,h,wall);
      hip(0,0,w+.85,d+.85,h,2.58,0x516155);
      // Door faces east onto the shared court.
      for(const a of [-3.55,0,3.55]){
        box(w/2+.06,1.47,a,.18,2.98,3.32,cream);
        for(let row=0;row<5;row++){
          box(w/2+.17,.45+row*.51,a,.06,.485,3.08,0xd2ccc2);
          for(const j of [-1,0,1])box(w/2+.209,.45+row*.51,a+j*.98,.035,.29,.85,row===4?pane:0xe2ded6);
        }
      }
      sash(0,1.8,-d/2-.045,0,1.6,1.25);
    }else{
      shell(w,d,h,0x838b81);
      const tilt=.43,run=w/2+.37;
      for(const side of [-1,1]){
        box(side*run/2,h+run*.5*Math.tan(tilt),0,run/Math.cos(tilt),.17,d+.76,0x676d75,0,0,-side*tilt);
        for(let a=-d/2;a<d/2;a+=.72)
          box(side*run/2,h+.1+run*.5*Math.tan(tilt),a,run/Math.cos(tilt),.04,.035,metal,0,0,-side*tilt);
        for(let j=0;j<20;j++)box(0,h+(j+.5)*.085,side*d/2,w*(1-j/20),.096,.11,0x86897e);
        for(const a of [-3,0,3])sash(side*(w/2+.04),1.77,a,-side*Math.PI/2,1.05,1.14);
      }
      box(0,h+run*Math.tan(tilt),0,.2,.18,d+.84,board);
      box(0,1.42,d/2+.05,3.9,2.77,.15,cream);
      for(let j=0;j<5;j++)box(0,.32+j*.52,d/2+.15,3.63,.49,.08,0x979c9a);
      piece(new THREE.CylinderGeometry(.25,.25,.95,12),metal,.56,h+1.83,-1.6);
    }
  }
  transform.identity();
  const random=seeded(912);
  // Low plantings at the edges of the lawn and around the foundation.
  for(const [x,z] of [[-4.4,14],[-4.4,23.9],[-10,10],[-25,-1.7],[-27,10],[-4,27],[1,24],[4,23],[6,25]]){
    for(let j=0;j<6;j++){
      const a=x+random()*2-1,b=z+random()*2-1;
      piece(new THREE.SphereGeometry(.52+random()*.54,7,5).scale(1,.78,1),
        j%2?0x4e6b38:0x627d47,a,ground(a,b)+.35,b);
    }
  }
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
