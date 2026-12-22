import {pigmentWeight} from './painted-projection.js?v=continuity1';
import * as THREE from './vendor/three.module.js';

const {clamp,lerp,smoothstep}=THREE.MathUtils;
// Retain the original grid and normals for collision and shading. Each patch
// shares the vertex buffers and indexes the same triangles as the full DEM.
function partitionOxbow(scene,surface,forest,n){
  const {geometry,material}=surface;
  const stride=n-1, cells=6, size=stride/cells;
  const parts=[], stands=[];
  const source=geometry.index.array;
  for(let z=0;z<stride;z+=size)for(let x=0;x<stride;x+=size){
    const patch=new THREE.BufferGeometry();
    for(const [name,attr] of Object.entries(geometry.attributes))patch.setAttribute(name,attr);
    const indices=new Uint32Array(size*size*6);
    // Keep neighboring rows in the vertex cache on tile-based GPUs.
    let cursor=0;
    for(let col=0;col<size;col+=8)for(let row=0;row<size;row++){
      const start=((z+row)*stride+x+col)*6;
      indices.set(source.subarray(start,start+48),cursor);
      cursor+=48;
    }
    patch.setIndex(new THREE.BufferAttribute(indices,1));
    // BufferGeometry.computeBoundingSphere would include all shared vertices.
    const box=new THREE.Box3(),v=new THREE.Vector3();
    for(let j=z;j<=z+size;j++)for(let i=x;i<=x+size;i++){
      box.expandByPoint(v.fromBufferAttribute(geometry.attributes.position,j*n+i));
    }
    patch.boundingSphere=box.getBoundingSphere(new THREE.Sphere());
    parts.push(patch);
    scene.add(new THREE.Mesh(patch,material));
  }
  scene.remove(forest);
  const buckets=new Map(),matrix=new THREE.Matrix4(),color=new THREE.Color();
  for(let i=0;i<forest.count;i++){
    forest.getMatrixAt(i,matrix);
    const key=Math.floor((matrix.elements[12]+16)/6)+8*Math.floor((matrix.elements[14]+16)/6);
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push(i);
  }
  for(const ids of buckets.values()){
    const stand=new THREE.InstancedMesh(forest.geometry,forest.material,ids.length);
    ids.forEach((id,i)=>{
      forest.getMatrixAt(id,matrix);stand.setMatrixAt(i,matrix);
      forest.getColorAt(id,color);stand.setColorAt(i,color);
    });
    stands.push(stand);
    scene.add(stand);
  }
  return ()=>{for(const part of parts)part.dispose();for(const stand of stands)stand.dispose();};
}

// Grid side, elevation datum, vertical range, rendered height, opening lens
// offset, sky crop, and samples of lowland, hillside and summit brushwork.
// Coordinates for samples use the original reproduction, top to bottom.
const ranges={
  6:[513,60,3690,6.3,.51,.29,[.09,.84,.37,.94],[.59,.57,.89,.74],[.74,.32,.797,.43]],
  8:[385,2657,3604,5.4,-.61,.12,[.25,.58,.47,.7],[.38,.28,.62,.45],[.125,.228,.21,.27]],
  1:[385,8,1130,4,.45,.14,[.35,.69,.66,.88],[.52,.4,.69,.62],[.21,.21,.39,.29]],
  7:[769,30.6,258,258*32/6800,.18,.41,[.58,.67,.75,.75],[.3,.62,.4,.77],[.58,.56,.81,.62]],
  12:[385,4,134,1.75,.04,.28,[.14,.54,.51,.68],[.37,.74,.72,.87],[.02,.38,.27,.46]]
};
// Measured western terrain. Each entry contains the elevation datum, range,
// scene height and three pigment samples from the corresponding print.
const west={
  16:[2519,1680,2.240,[.08,.78,.32,.95],[.57,.33,.76,.52],[.37,.16,.56,.28]],
  17:[108,1005,3.573,[.18,.75,.40,.94],[.62,.60,.87,.78],[.34,.28,.69,.43]],
  18:[87,1339,3.061,[.12,.66,.34,.81],[.56,.18,.78,.33],[.04,.29,.22,.41]],
  24:[1208,1817,5.814,[.04,.84,.28,.98],[.22,.64,.43,.79],[.65,.12,.84,.29]],
  25:[1041,1974,3.158,[.57,.72,.86,.94],[.05,.31,.25,.62],[.34,.23,.57,.41]],
  26:[1041,1974,3.158,[.07,.75,.36,.96],[.64,.34,.88,.60],[.07,.09,.29,.30]],
  27:[1520,1964,3.142,[.62,.74,.89,.94],[.04,.23,.29,.49],[.28,.13,.53,.30]],
  28:[2018,1103,1.961,[.06,.75,.32,.94],[.63,.35,.90,.63],[.24,.17,.47,.37]],
  29:[2473,1788,3.179,[.07,.79,.35,.96],[.63,.48,.89,.64],[.39,.18,.60,.32]],
  30:[2473,1788,3.179,[.09,.80,.34,.94],[.64,.46,.84,.67],[.35,.19,.61,.34]],
  31:[2824,1516,1.733,[.04,.73,.28,.95],[.42,.43,.71,.61],[.20,.31,.42,.45]],
  32:[2682,1662,2.955,[.05,.69,.27,.94],[.54,.36,.77,.57],[.25,.12,.47,.31]],
  33:[2824,1516,1.733,[.05,.68,.29,.92],[.66,.40,.93,.62],[.23,.17,.47,.37]]
};
for(const [id,[datum,range,height,low,rock,high]] of Object.entries(west))
  ranges[id]=[385,datum,range,height,0,.22,low,rock,high];
// These landscapes have a source-aligned depth study in addition to
// their elevation grid. The two river descents use their own paths.
const hasStudy=id=>Object.hasOwn(west,id)||id===1||id===6||id===12;
export const hasMountain=id=>Object.hasOwn(ranges,id);

export async function loadMountain(id,loadImage){
  const [response,sky]=await Promise.all([
    fetch('./landscapes/terrain/'+({7:'oxbow',26:25,30:29,33:31}[id]??id)+'.i16'),
    id===6||id===1?loadImage('./landscapes/horizons/'+id+'.webp').catch(()=>null):null,
  ]);
  if(!response.ok)throw Error('Elevation unavailable');
  const samples=new Int16Array(await response.arrayBuffer());
  if(samples.length!==ranges[id][0]**2)throw Error('Incomplete elevation grid');
  return {samples,sky};
}

export function createMountain(art,id,{samples,sky}) {
  const [n,datum,range,height,offset,skyCrop,...patches]=ranges[id];
  const peak=[6,8,16,18,27,29,30,32].includes(id);
  const ratio=art.width/art.height;
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x080a11);
  const geometry=new THREE.PlaneGeometry(32,32,n-1,n-1);
  geometry.rotateX(-Math.PI/2);
  const {position}=geometry.attributes;
  for(let i=0;i<samples.length;i++){
    // Reject below-sea-level voids in inland river data.
    const meters=Math.max(datum,samples[i]/(id===7?100:1));
    position.setY(i,(meters-datum)/range*height);
  }
  geometry.computeVertexNormals();
  // The camera and the ship query the same two triangles as the GPU.
  function ground(x,z){
    const u=clamp((x/32+.5)*(n-1),0,n-1.00001);
    const v=clamp((z/32+.5)*(n-1),0,n-1.00001);
    const a=Math.floor(u), b=Math.floor(v), k=b*n+a, f=u-a, g=v-b;
    const left=position.getY(k+n), right=position.getY(k+1);
    return f+g<1 ? position.getY(k)*(1-f-g)+right*f+left*g :
      position.getY(k+n+1)*(f+g-1)+left*(1-f)+right*(1-g);
  }
  // 3DEP has three distinct flat water surfaces in this reach. A single
  // elevation threshold flooded the farm fields inside the meander.
  let woodland;
  if(id===7){
    scene.userData.levelEntry=true;
    scene.userData.chaseLift=.19;
    const wet=new Float32Array(n*n);
    for(let k=0;k<wet.length;k++){
      const heightCm=samples[k];
      if(heightCm!==3060&&heightCm!==3090&&heightCm!==3087)continue;
      let flat=0;
      for(const offset of [-1,1,-n,n])if(samples[k+offset]===heightCm)flat++;
      if(flat>=2)wet[k]=1;
    }
    geometry.setAttribute('waterMask',new THREE.BufferAttribute(wet,1));
    // Scatter irregular stands on dry banks and on the wooded Holyoke
    // slopes. All trees share one crown geometry in spatial batches.
    const crowns=new THREE.IcosahedronGeometry(1,1);
    const vertices=crowns.attributes.position;
    for(let i=0;i<vertices.count;i++){
      const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i);
      const scale=1+.18*Math.sin(7*x+11*y-9*z);
      vertices.setXYZ(i,x*scale,y*scale,z*scale);
    }
    crowns.computeVertexNormals();
    const leaves=new THREE.MeshLambertMaterial({toneMapped:false});
    woodland=new THREE.InstancedMesh(crowns,leaves,7800);
    const tree=new THREE.Object3D(),shade=new THREE.Color();
    let seed=1836,count=0;
    function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
    for(let k=0;k<n*n&&count<woodland.instanceMatrix.count;k++){
      if(wet[k]||Math.abs(position.getZ(k))>11||Math.abs(position.getX(k))>13)continue;
      const x=position.getX(k),z=position.getZ(k),y=position.getY(k);
      const bank=wet[k-4]||wet[k+4]||wet[k-4*n]||wet[k+4*n];
      const grove=Math.sin(x*3.9+Math.cos(z*5.2))+Math.cos(z*3.2+x);
      if(rand()>(bank?.29:y>.16&&grove>-.4?.055:grove>1.52?.13:.001))continue;
      const r=.021+.033*rand();
      tree.position.set(x,y+.58*r,z);
      tree.scale.set(r,r*(.9+.75*rand()),r*.93);
      tree.rotation.y=rand()*6.28;
      tree.updateMatrix();
      woodland.setMatrixAt(count,tree.matrix);
      shade.setRGB(.045,.059,.014).multiplyScalar(.45+rand()*.95);
      woodland.setColorAt(count++,shade);
    }
    woodland.count=count;
    scene.add(woodland,new THREE.HemisphereLight(0xfff2ce,0x59482e,2.2));
    const light=new THREE.DirectionalLight(0xffe4a1,1.55);
    light.position.set(-4,5,-1);
    scene.add(light);
  }
  // Group conifers on gentle slopes below the tree line. Use one
  // instance buffer for the whole stand, excluding flat lake surfaces.
  if(Object.hasOwn(west,id)){
    const crowns=new THREE.ConeGeometry(.35,1,7,3)
    const tree=new THREE.Object3D(), shade=new THREE.Color()
    woodland=new THREE.InstancedMesh(crowns,new THREE.MeshLambertMaterial({toneMapped:false}),12500)
    let seed=id*137,count=0
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    for(let j=0;j<44000&&count<12500;j++){
      const x=rand()*26-13,z=rand()*25-12,y=ground(x,z)
      const slope=Math.hypot(ground(x+.08,z)-y,ground(x,z+.08)-y)
      const level=y/height
      if(slope<.0006||slope>.047||level>.75||level<.028)continue
      if(Math.sin(x*2.25+Math.cos(z*4))+Math.cos(z*3.7)-rand()*.7<-.34)continue
      const h=(.047+.15*rand())*(1-.45*level)
      tree.position.set(x,y+h*.41,z)
      tree.scale.setScalar(h)
      tree.rotation.y=rand()*6.28
      tree.updateMatrix()
      woodland.setMatrixAt(count,tree.matrix)
      shade.setHex(id===18?0x18594f:id===28?0x52422a:0x2e4237).multiplyScalar(.48+rand()*.71)
      woodland.setColorAt(count++,shade)
    }
    woodland.count=count
    scene.add(woodland,new THREE.HemisphereLight(0xffedce,0x58452d,1.8))
  }
  const texture=image=>{
    const map=new THREE.Texture(image);
    map.colorSpace=THREE.SRGBColorSpace;
    map.needsUpdate=true;
    return map;
  };
  const source=texture(art), horizon=sky?texture(sky):source;
  const falls=id===8?andesCascade(scene,position,source):null;
  if(falls){
    geometry.computeVertexNormals();
    scene.userData.levelEntry=true;
    scene.userData.chaseLift=.18;
  }
  const measured=hasStudy(id);
  if(measured){
    scene.userData.levelEntry=true;
    scene.userData.chaseLift=.17;
    // Offset the chase rig to keep the cataract beside the hull.
    if(id===29||id===30||id===24)scene.userData.chaseSide=-.12;
  }
  const start=new THREE.Vector3(0,measured?Math.max(height*.70,ground(0,13)+.55):peak?height*.43:height*1.25,13);
  // Reserve clearance under the hull as well as the opening camera.
  // On steep approaches the launch point can be higher than the eye.
  if(measured){
    for(let z=13;z>=10;z-=.2)start.y=Math.max(start.y,ground(0,z)+.76);
  }
  const focus=new THREE.Vector3(0,measured?height*.90:peak?height*.58:height*.23,measured?-3:0);
  const original=new THREE.PerspectiveCamera(48,ratio,.025,160);
  original.position.copy(start);
  // Match Fuji’s off-centre summit before the chase camera takes over.
  original.lookAt(id===6?new THREE.Vector3(-4.95,1.85,-3):focus);
  original.updateMatrixWorld();
  original.projectionMatrix.elements[8]=measured?0:-offset;
  const projection=new THREE.Matrix4().multiplyMatrices(original.projectionMatrix,original.matrixWorldInverse);
  const paintEye=start.clone();
  const waterClock={value:0},waterStart=performance.now();
  const reducedWater=matchMedia('(prefers-reduced-motion: reduce)');
  const uniforms={
    source:{value:source},horizon:{value:horizon},opening:{value:projection},
    printRange:{value:Object.hasOwn(west,id)?5.2:id===6?4.6:id===7?1.6:9.8},paintEye:{value:paintEye},maxHeight:{value:height},skyCrop:{value:sky?1:skyCrop},
    samples:{value:patches.map(rect=>new THREE.Vector4(...rect))},waterClock
  };
  if(woodland){
    // Let the canopy receive the same registered brushwork as the banks.
    // The viewing ray must include each instance's local transform.
    woodland.material.onBeforeCompile=shader=>{
      for(const key of ['source','opening','paintEye','printRange'])shader.uniforms[key]=uniforms[key];
      shader.vertexShader='varying vec3 canopyPoint;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n canopyPoint=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;');
      shader.fragmentShader=`
        varying vec3 canopyPoint;
        uniform sampler2D source;
        uniform mat4 opening;
        uniform vec3 paintEye;
        ${pigmentWeight}
      `+shader.fragmentShader.replace('#include <colorspace_fragment>',`
        vec4 clip=opening*vec4(canopyPoint,1.);
        vec2 uv0=.5+.5*clip.xy/max(.001,clip.w);
        float ink=pigmentWeight(canopyPoint,paintEye,clip,uv0);
        vec2 brush=canopyPoint.xz*vec2(.55,1.1)+canopyPoint.y*.76;
        vec2 leaf=mix(vec2(.035,.16),vec2(.28,.42),abs(fract(brush)*2.-1.));
        vec3 flecks=texture2D(source,leaf).rgb;
        vec3 col=gl_FragColor.rgb*.58+flecks*.72;
        float haze=smoothstep(4.,19.,length(cameraPosition-canopyPoint));
        col=mix(col,vec3(.59,.49,.29),haze*.45);
        gl_FragColor.rgb=mix(col,texture2D(source,uv0).rgb,ink);
        #include <colorspace_fragment>
      `);
    };
  }
  const vertexShader=`
    #include <common>
    #include <logdepthbuf_pars_vertex>
    varying vec3 world;
    varying vec3 slope;
    attribute float waterMask;
    varying float riverCover;
    void main(){
      world=(modelMatrix*vec4(position,1.)).xyz;
      slope=normal;
      riverCover=waterMask;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      #include <logdepthbuf_vertex>
    }`;
  const fragmentShader=`
    #include <common>
    #include <logdepthbuf_pars_fragment>
    uniform sampler2D source,horizon;
    uniform mat4 opening;
    uniform float maxHeight,skyCrop,waterClock;
    uniform vec3 paintEye;
    ${pigmentWeight}
    uniform vec4 samples[3];
    varying vec3 world,slope;
    varying float riverCover;
    float hash(vec2 v) {
      vec3 p=fract(vec3(v.xyx)*.1031);
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float noise(vec2 p) {
      vec2 i=floor(p),f=smoothstep(vec2(0.),vec2(1.),fract(p));
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                 mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    vec3 swatch(vec4 rect,vec2 p){
      vec2 uv=mix(rect.xy,rect.zw,abs(fract(p*.5)*2.-1.));
      return texture2D(source,vec2(uv.x,1.-uv.y)).rgb;
    }
    vec3 skyColor(vec3 ray) {
      #ifdef WEST
        float elevation=clamp(ray.y,0.,1.);
        vec3 skyTint=textureLod(source,vec2(.48,.90),4.).rgb;
        vec3 tint=mix(vec3(.70,.65,.53),skyTint,.32);
        vec2 stSky=vec2(.5+.34*ray.x,.84+.115*elevation);
        vec3 clouds=textureLod(source,stSky,2.).rgb;
        float cloud=noise(ray.xy*vec2(6.,21.))*.5+noise(ray.xy*vec2(15.,46.))*.22;
        return mix(tint,mix(vec3(.16,.35,.50),clouds,.26+.48*cloud),smoothstep(-.08,.56,ray.y));
      #endif
      float a=asin(clamp(ray.y,-1.,1.));
      float u=.06+.94*fract(.5+atan(ray.x,-ray.z)/6.2831853);
      float v=clamp(.12+a*1.18,.055,.998);
      vec2 st=vec2(u,1.-skyCrop*(1.-v));
      #if WORK == 7
        st.x=.55+.43*st.x;
      #endif
      vec2 dx=dFdx(st),dy=dFdy(st);
      dx.x=clamp(dx.x,-.01,.01);
      dy.x=clamp(dy.x,-.01,.01);
      vec3 col=textureGrad(horizon,st,dx,dy).rgb;
      vec2 wrap=st-vec2(.94,0.);
      #if WORK == 7
        wrap.x=.55+.43*(u-.94);
      #endif
      col=mix(col,textureGrad(horizon,wrap,dx,dy).rgb,smoothstep(.94,1.,u));
      vec3 cap=texture2D(horizon,vec2(.65,.999-skyCrop*.17)+ray.xz*vec2(.13,.16*skyCrop)).rgb;
      vec3 haze=textureLod(horizon,vec2(.71,1.-skyCrop*.81),5.).rgb;
      #if WORK == 6
        haze=vec3(.86,.72,.51);
      #elif WORK == 1
        haze=vec3(.77,.65,.44);
      #endif
      return mix(haze,mix(col,cap,smoothstep(.72,1.,v)),smoothstep(-.055,.12,a));
    }
    vec3 terrainColor(){
      vec2 p=world.xz;
      vec3 n=normalize(slope);
      float level=world.y/maxHeight;
      float facing=dot(n,normalize(vec3(-.72,.76,.45)));
      float paper=hash(floor(p*155.))-.5;
      float grain=noise(p*17.)-.5;
      float band=level+grain*.022+(noise(p*2.)-.5)*.048;
      vec2 brush=p*.37+vec2(noise(p*2.7),noise(p*3.9))*.029+grain*.04;
      vec3 grass=swatch(samples[0],brush);
      vec3 rock=swatch(samples[1],brush*.73);
      vec3 summit=swatch(samples[2],brush*.55);
      #ifdef WEST
        // Modulate the local mineral and foliage colours with actual
        // brushwork, preserving ridges where the image sample is pale.
        #if WORK == 24
          // Follow the stepped Merced channel over the DEM, with narrower
          // whitewater on the descent and a quieter pool above the lip.
          float centre=.62-.27*p.x+.09*sin(7.*p.x);
          float wet=1.-smoothstep(.054,.101,abs(p.y-centre)+.012*grain);
          if(p.x> -2.6&&p.x<2.8&&wet>.0){
            float foam=noise(vec2(11.*p.x+waterClock*5.,39.*p.y));
            return mix(rock, mix(vec3(.08,.22,.23),vec3(.9,.91,.85),
              clamp(.64*foam+2.7*(1.-n.y),0.,1.)),wet);
          }
        #endif
        vec3 base=vec3(.065,.105,.056), stone=vec3(.157,.125,.092);
        #if WORK == 18
          base=vec3(.026,.15,.115);stone=vec3(.22,.27,.11);
          if(abs(world.y-1.447)<.006&&n.y>.999)return vec3(.018,.12,.23)+grain*.029;
        #elif WORK == 28
          base=vec3(.12,.092,.036);stone=vec3(.49,.237,.079);
        #elif WORK == 27
          // Lake Louise is the broad 1766 m plateau in this grid.
          if(abs(world.y-.39355)<.003&&abs(world.x)<4.&&world.z>.4&&world.z<3.&&n.y>.996)
            return vec3(.023,.215,.245)+grain*.054;
        #elif WORK == 25 || WORK == 26
          if(abs(world.y-.26556)<.004&&n.y>.996)
            return vec3(.032,.156,.145)+grain*.054;
        #elif WORK == 31 || WORK == 33
          base=vec3(.145,.11,.072);stone=vec3(.36,.25,.17);
        #endif
        grass=mix(base,grass,.27);
        rock=mix(stone,rock,.32);
        summit=mix(rock,mix(vec3(.72,.72,.68),summit,.34),smoothstep(.76,.94,level));
      #endif
      #if WORK == 6
        // Bokashi bands, sparse cedar marks and snow following radial gullies.
        vec2 radial=p-vec2(.31,-.12);
        float r=length(radial);
        vec2 dir=radial/max(.001,r);
        float gullies=noise(dir*10.+r*.43)*.72+noise(dir*19.+r*.8)*.28;
        float fracture=noise(dir*16.+r*.43+grain*.12);
        float deposit=noise(dir*5.+vec2(.15*r,0.));
        float streak=.72*fracture+.28*deposit+.045*grain;
        float snow=smoothstep(.595,.672,streak+(.95-band)*-.34);
        snow*=smoothstep(.6,.98,band+.12*deposit);
        snow+=smoothstep(.967,.998,band+.038*(gullies-.45));
        float crater=1.-smoothstep(.27,.5,r);
        snow=clamp(snow,0.,1.)*(1.-crater);
        vec3 forest=mix(vec3(.024,.068,.086),grass,.46);
        forest*=.67+.46*floor(noise(p*vec2(39.,12.))*3.);
        vec3 red=mix(vec3(.57,.205,.124),rock,.51);
        red=mix(red,vec3(.17,.068,.043),smoothstep(.59,.99,band));
        float edge=smoothstep(.32,.53,band+noise(p*.9)*.06);
        vec3 col=mix(forest,red,edge);
        col*=.73+.46*facing+.12*grain+.12*paper;
        col*=1.-.51*crater;
        col*=1.-.16*smoothstep(.46,.79,band)*(1.-gullies);
        col*=.94+.09*noise(p*6.);
        col=mix(col,vec3(.97,.856,.64),snow);
        float rim=abs(dot(n,normalize(cameraPosition-world)));
        return col*mix(.51,1.,smoothstep(.0,.075,rim));
      #else
        float ledge=1.-n.y;
        vec3 col=mix(grass,rock,smoothstep(.14,.52,band+ledge*.43));
        #if WORK == 8
          col=mix(col,summit,smoothstep(.65,.87,band-ledge*.19));
        #else
          col=mix(col,summit,smoothstep(.55,.93,band));
        #endif
        col*=.58+.61*facing+.24*grain+.17*paper+.085*noise(p*76.);
        #if WORK == 1
          col=mix(col,vec3(.72,.59,.37),.16);
          col=mix(col,vec3(.51,.46,.32),1.-smoothstep(.007,.014,level));
        #elif WORK == 7
          // Break up the floodplain with ochre and olive reflected light.
          float ripple=noise(p*vec2(4.,81.))*.18+grain*.1;
          vec3 reflection=mix(vec3(.11,.15,.136),vec3(.55,.46,.32),.19+.34*noise(p*.74)+ripple);
          reflection+=.065*noise(p*vec2(19.,119.));
          float bank=1.-smoothstep(.28,.72,riverCover+.09*paper);
          vec3 mud=swatch(samples[1],brush*.39)*vec3(.58,.52,.32);
          float sun=pow(max(.0,dot(normalize(cameraPosition-world),normalize(vec3(.6,.15,.7)))),12.);
          reflection=mix(reflection,swatch(samples[0],brush*.5),.29)+sun*(.11+.08*grain);
          float fields=noise(floor(p*vec2(1.4,2.7)+.21*grain+.21*noise(p*14.)));
          vec3 crop=mix(vec3(.12,.125,.036),vec3(.30,.23,.065),fields);
          vec3 land=mix(mix(crop,mud,.24),col,smoothstep(.007,.06,level));
          col=mix(reflection,land*(.95+.11*grain+.06*paper),bank);
        #endif
        return col;
      #endif
    }
    void main() {
      #include <logdepthbuf_fragment>
      vec3 sky=skyColor(normalize(world-cameraPosition));
      #if WORK == 7
        vec3 bearing=normalize(world-cameraPosition);
        float azimuth=atan(-bearing.z,-bearing.x);
        vec2 cloudUV=vec2(.52+.39*sin(.46-azimuth),.54+.44*clamp(.28+bearing.y*2.2,0.,1.));
        sky=mix(vec3(.51,.43,.30),texture2D(source,cloudUV).rgb,smoothstep(-.09,.09,bearing.y));
      #endif
      vec3 color=sky;
      #ifndef SKY
        float border=max(abs(world.x),abs(world.z));
        float haze=smoothstep(5.,23.,distance(world,cameraPosition))*.39;
        color=mix(terrainColor(),sky,max(haze,smoothstep(12.6,15.9,border)));
      #endif
      // Use the actual terrain intersection. A second depth field would
      // move the brushwork independently of the surveyed relief.
      vec3 samplePoint=world;
      #ifdef SKY
        samplePoint=paintEye+(world-cameraPosition);
      #endif
      vec4 initial=opening*vec4(samplePoint,1.);
      vec2 uv=initial.xy/max(.001,initial.w)*.5+.5;
      vec2 pigmentUV=uv;
      #if WORK == 29
        vec2 q=vec2(uv.x,1.-uv.y);
        float fall=smoothstep(.635,.88,q.y);
        float mid=mix(.525,.86,fall),width=mix(.036,.15,fall);
        float cataract=(1.-smoothstep(width*.70,width,abs(q.x-mid)))
          *smoothstep(.625,.65,q.y)*(1.-smoothstep(.86,.925,q.y));
        float river=(1.-smoothstep(.11,.16,abs(q.x-.49)))
          *smoothstep(.598,.614,q.y)*(1.-smoothstep(.635,.655,q.y));
        float a=sin(85.*q.y-27.*waterClock+13.*sin(47.*(q.x-mid)));
        float b=sin(151.*q.y-39.*waterClock+24.*sin(77.*(q.x-mid)));
        pigmentUV+=step(.0001,waterClock)*(
          cataract*vec2(.0018*a,.0032*(.7*a+.3*b))+
          river*vec2(.001,.0018)*sin(175.*q.y+12.*q.x-9.*waterClock));
      #endif
      float ink=pigmentWeight(samplePoint,paintEye,initial,uv);
      #if WORK == 7
        // Let the surveyed banks take over before parallax separates them.
        ink*=1.-smoothstep(1.25,2.55,length(cameraPosition-paintEye));
      #endif
      #ifdef STUDY
        float base=length(cameraPosition-paintEye);
        float margin=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
        float openingCoverage=smoothstep(.0,.002+.23*smoothstep(.0,1.65,base),margin);
        ink*=openingCoverage;
        #ifdef SKY
          // The paper skyline may sit above the DEM. Only keep high
          // clouds on the sky dome as the ship crosses the first ridge.
          float clouds=smoothstep(.76,.97,uv.y);
          #if WORK == 6 || WORK == 24 || WORK == 18
            clouds=0.;
          #endif
          ink*=mix(1.,clouds,smoothstep(.03,2.95,base));
        #endif
      #endif
      vec3 wash=texture2D(source,pigmentUV).rgb;
      #if defined(STUDY) && !defined(SKY)
        // Carry local slope lighting through the pigment. Fade it in
        // after departure to preserve the opening reproduction.
        float reliefLight=dot(normalize(slope),normalize(vec3(-.7,.78,.46)));
        float lighting=clamp(.90+.20*reliefLight,.79,1.08);
        #if WORK == 6
          lighting=mix(1.,lighting,.36);
        #endif
        wash*=mix(1.,lighting,smoothstep(.1,3.,distance(cameraPosition,paintEye)));
      #endif
      #if WORK == 8
        // Keep the distant range on its original sightline as the eye
        // drops toward the stream. Only the near banks show strong parallax.
        vec3 sight=world-cameraPosition;
        vec4 distant=opening*vec4(paintEye+sight,1.);
        vec2 ref=.5+.5*distant.xy/max(.001,distant.w);
        float farView=smoothstep(5.,11.,length(sight))*step(.001,distant.w);
        float skyEdge=1.-smoothstep(.99,1.32,ref.y);
        vec2 safe=clamp(ref,vec2(.01),vec2(.99));
        safe.y-=max(.0,ref.y-.99)*.24;
        float horizonMask=smoothstep(0.,.17,min(ref.x,1.-ref.x))*smoothstep(.0,.10,ref.y)*skyEdge;
        wash=mix(wash,texture2D(source,safe).rgb,farView*horizonMask);
        ink=max(ink,farView*horizonMask);
      #endif
      color=mix(color,wash,ink);
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`;
  const makeMaterial=sky=>new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,
    defines:{WORK:id,...(measured?{STUDY:1}:{}),...(sky?{SKY:1}:{}),...(Object.hasOwn(west,id)?{WEST:1}:{})},toneMapped:false,side:THREE.DoubleSide});
  const surface=new THREE.Mesh(geometry,makeMaterial(false));
  const shell=new THREE.Mesh(new THREE.SphereGeometry(95,40,24),makeMaterial(true));
  const releasePatches=id===7?partitionOxbow(scene,surface,woodland,n):null;
  if(!releasePatches)scene.add(surface);
  scene.add(shell);
  const reach=falls?1.65:measured&&ratio<1?2.35:3.1;

  function constrain(pos,margin=.45) {
    const r=Math.hypot(pos.x,pos.z);
    if(r>13.2){pos.x*=13.2/r;pos.z*=13.2/r;}
    pos.y=clamp(pos.y,ground(pos.x,pos.z)+margin,13);
  }
  // Align the surveyed meander with Cole’s painted river at departure.
  // Both the guide and the chase camera turn downriver together.
  function aimOxbow(camera,t,drop){
    const remaining=1-smoothstep(t,.12,.8);
    camera.lookAt(-.65,3.73*remaining-drop,3.45+3.10*remaining);
  }
  function draw(camera,t,x,y,renderer){
    if(id===29||id===24)waterClock.value=reducedWater.matches?0:(performance.now()-waterStart)*.001;
    if(measured){
      const u=smoothstep(t,.08,1), arc=Math.sin(u*Math.PI);
      // Pass left of the sunlit tree and right of the Holy Cross falls.
      const lateral=({17:-.48,29:.56,24:-.30,6:.8,1:-.42,12:.36})[id]??0;
      // Travel from the painted overlook into the surveyed valley.
      const sign=(id%2?1:-1);
      const px=lateral*u+sign*(id===27?-1.32:2.65)*arc;
      const pz=13-(id===27?8.2:id===24?9.55:12.7)*u;
      const low=ground(px,pz)+.92;
      const ahead=ground(px,pz-1.8)+.86;
      camera.position.set(px,lerp(start.y,Math.max(low,ahead,height*.31),smoothstep(u,0,.52))+.42*arc,pz);
      constrain(camera.position,.55);
      if(id===27)camera.lookAt(-.6,.39,1);
      else camera.lookAt(focus);
      camera.far=160;camera.fov=58;camera.updateProjectionMatrix();
      return;
    }
    if(falls){
      falls.step();
      // Fly along the stream toward the lip at (0.88, 1.96, 9.38).
      const u=smoothstep(t,0,1);
      camera.position.set(-.36+.48*u,3.14-.46*u,13-.77*u);
      constrain(camera.position,.46);
      camera.lookAt(.24+.36*u,2.86-.89*u,9.38);
      camera.far=160;camera.fov=58;camera.updateProjectionMatrix();
      return;
    }
    if(id===7){
      // Keep the full bend in front of the hull, starting at the Holyoke
      // overlook. The DEM origin is north of the meander.
      const u=smoothstep(t,0,1);
      camera.position.set(9.6-4.8*u,3.8-.23*Math.sin(Math.PI*u),7.2-1.55*u);
      constrain(camera.position,.46);
      aimOxbow(camera,t,0);
      camera.far=160;camera.fov=58;camera.updateProjectionMatrix();
      return;
    }
  }
  const viewport=new THREE.Vector2();
  function beforeRender(camera,t,renderer,manual){
    if(manual)return;
    if(id===7){
      aimOxbow(camera,t,.56);
      camera.updateMatrixWorld(true);
      return;
    }
    if(falls){
      // Look down the channel as the ship clears the upper ledge.
      camera.rotateX(-.22*smoothstep(t,0,.72));
      camera.updateMatrixWorld(true);
      return;
    }
    if(!measured)return;
    const u=smoothstep(t,.07,.43);
    const reveal=smoothstep(t,.19,.62);
    camera.position.lerp(start,1-u);
    // A shallow turn retains the painted horizon and both river banks.
    camera.quaternion.slerp(original.quaternion,1-(id===6?smoothstep(t,.09,.45):reveal));
    camera.rotateX(-.105*reveal);
    // The waterline sits in the bottom quarter of these three views.
    if(id===25||id===27||id===16)camera.rotateX(-.073*reveal);
    const fit=Math.max(1,ratio/camera.aspect);
    const half=Math.tan(Math.PI*48/360)*lerp(fit,1.10,reveal);
    camera.fov=2*Math.atan(half)*180/Math.PI;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    renderer.getSize(viewport);
    const scale=Math.tan(Math.PI*48/360)/half;
    const w=lerp(Math.min(viewport.x,viewport.y*ratio*scale),viewport.x,reveal);
    const h=lerp(Math.min(viewport.y,viewport.y*scale),viewport.y,reveal);
    renderer.setScissorTest(false);
    renderer.setScissor((viewport.x-w)/2,(viewport.y-h)/2,w,h);
    renderer.setScissorTest(true);
  }
  function dispose(){
    releasePatches?.();
    for(const obj of [surface,shell]){obj.geometry.dispose();obj.material.dispose();}
    if(woodland){
      woodland.geometry.dispose();
      woodland.material.dispose();
      woodland.dispose();
    }
    falls?.dispose();
    source.dispose();
    if(sky)horizon.dispose();
  }
  return {scene,focus,reach,cascade:falls?-.16:0,draw,dispose,constrain,beforeRender,fixedPrint:measured,opening:projection,origin:paintEye};
}

// Church combined several landscapes. Fit a local channel to the painted
// foreground without treating the cascade as a measured Chimborazo feature.
function andesCascade(scene,position,source){
  const cx=.88,lip=9.38,top=1.96,base=1.31
  const center=z=>cx+.17*Math.sin((z-lip)*3.6)
  for(let k=0;k<position.count;k++){
    const x=position.getX(k),z=position.getZ(k)
    if(z<7.35||z>14)continue
    const width=.18+.16*smoothstep(z,lip-.36,lip)+.48*smoothstep(z,lip,lip+.8)
    const mask=(1-smoothstep(Math.abs(x-center(z)),width,width+.38))*smoothstep(z,7.35,7.86)*(1-smoothstep(z,13,14))
    const floor=z<lip-.12?top-.045+(lip-z)*.065:base-.09
    // Sculpt the banks into the terrain itself so no loose stones
    // can float above the channel as the eye crosses the brink.
    const bankDistance=Math.abs(x-center(z))
    const edge=.22+.16*smoothstep(z,lip-.10,lip+.34)
    const ledge=smoothstep(bankDistance,edge-.06,edge+.1)*
      (1-smoothstep(bankDistance,edge+.14,edge+.54))*smoothstep(z,7.84,8.72)*(1-smoothstep(z,10.34,12.6))
    const stone=.065*Math.sin(23*x+14*z)+.028*Math.cos(31*z-22*x)
    const bed=lerp(position.getY(k),floor,mask)
    const cliff=lerp(top,base,smoothstep(z,lip-.02,lip+.44))+.06+stone
    position.setY(k,lerp(bed,Math.max(bed,cliff),ledge))
  }
  const parts=[],time={value:0},motion=matchMedia('(prefers-reduced-motion: reduce)')
  function section(kind,point){
    const geo=new THREE.PlaneGeometry(1,1,54,48),p=geo.attributes.position
    for(let i=0;i<p.count;i++)p.setXYZ(i,...point(i%55/54,Math.floor(i/55)/48))
    const mat=new THREE.ShaderMaterial({
      transparent:true,side:THREE.DoubleSide,uniforms:{clock:time,painting:{value:source}},
      vertexShader:`
        #include <common>
        #include <logdepthbuf_pars_vertex>
        varying vec2 st;
        void main(){st=vec2(uv.x,1.-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader:`
        #include <common>
        #include <logdepthbuf_pars_fragment>
        uniform float clock;uniform sampler2D painting;varying vec2 st;
        void main(){
          #include <logdepthbuf_fragment>
          float u=st.x,v=st.y;
          float grain=fract(sin(floor((u+.018*sin(19.*v))*134.)*31.71)*4357.);
          float streak=sin(v*28.-clock*8.+grain*7.);
          float curl=sin(36.*u+v*76.-clock*3.)*.006;
          ${kind===1?`
            vec3 col=texture2D(painting,vec2(.575+u*.075,.24-.094*v*v+.002*streak)).rgb;
            float ribbons=.55+.24*sin(19.*u+v)+.14*sin(47.*u+2.*v)+.08*grain;
            float foam=.04+.10*grain+.04*streak+.18*smoothstep(.48,1.,v);
            col=mix(vec3(.092,.081,.042),col,.8*smoothstep(.11,.86,ribbons+.25*v));
            col=mix(col,vec3(.97,.96,.87),foam);
          `:`
            vec3 col=texture2D(painting,vec2(.55+.112*u,.134-.092*v+curl)).rgb;
            float froth=${kind===2?'1.-smoothstep(0.,.5,v+.045*streak)':'smoothstep(.62,1.,v)'};
            col=mix(vec3(.026,.056,.044),col,.10+.04*sin(49.*v+grain+clock*1.8));
            float surface=sin(93.*v+sin(23.*u+v*17.)+clock*2.);
            float glint=smoothstep(.62,.99,surface)*(.021+.053*grain);
            col=mix(col,vec3(.91,.94,.86),.18*froth+.027*grain+glint);
          `}
          float bank=min(u,1.-u)+curl*3.+.032*sin(24.*v+3.*u);
          float fade=smoothstep(.015,.24,bank);
          ${kind===1?'fade*=smoothstep(.0,.23,grain+.16*sin(u*31.)+.08*streak+.26*v);':''}
          ${kind===2?'fade*=1.-smoothstep(.14,.55,v);':''}
          ${kind===0?'fade*=smoothstep(.0,.49,v);':''}
          gl_FragColor=vec4(col,fade);
          #include <colorspace_fragment>
        }`
    })
    const piece=new THREE.Mesh(geo,mat)
    scene.add(piece);parts.push(piece)
  }
  const brink=u=>lip+.053*Math.sin(17*u)+.024*Math.sin(49*u);
  const rim=u=>top+.013*Math.cos(16*u)+.011*Math.sin(38*u);
  section(0,(u,v)=>{
    const z=lerp(7.88,brink(u),v)
    return [lerp(center(z),cx,smoothstep(v,.8,1))+(u-.5)*(.33+.20*smoothstep(v,.54,1)),rim(u)+(brink(u)-z)*.065,z]
  })
  section(1,(u,v)=>[cx+(u-.5)*(.53+.21*v),lerp(rim(u),base,v*v),brink(u)+.16*v])
  section(2,(u,v)=>{
    const z=lerp(lip+.12,13.95,v)
    return [center(z)+(u-.5)*(.76+.48*smoothstep(v,0,.18)),base,z]
  })
  const spray=new THREE.BufferGeometry(),p=new THREE.BufferAttribute(new Float32Array(420*3),3)
  spray.setAttribute('position',p)
  const mist=new THREE.Points(spray,new THREE.PointsMaterial({color:0xfff9df,size:.018,transparent:true,opacity:.48,depthWrite:false}))
  scene.add(mist);parts.push(mist)
  mist.frustumCulled=false
  let last=performance.now()
  function step(){
    const now=performance.now()
    if(!motion.matches)time.value+=Math.min(.12,(now-last)*.001)
    last=now
    for(let i=0;i<p.count;i++){
      const t=(i*.618+time.value*.91)%1
      p.setXYZ(i,cx+.37*Math.sin(i*58)+.08*t*Math.sin(i*127),
        base+.78*t*(1-t)*(.65+.35*Math.cos(i)),lip+.14+.26*t)
    }
    p.needsUpdate=true
  }
  return {step,dispose(){for(const o of parts){o.dispose?.();o.geometry.dispose();o.material.dispose()}}}
}
