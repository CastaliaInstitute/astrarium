import * as T from '../vendor/three.module.js'

// Loaded on the first site visit. Reuse the same maps across both scenes.
const maps=new Map()
function texture(name){
  if(!maps.has(name)){
    const tex=new T.TextureLoader().load(new URL(name+'.jpg',import.meta.url).href)
    tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping
    tex.colorSpace=T.SRGBColorSpace
    tex.anisotropy=4
    maps.set(name,tex)
  }
  return maps.get(name)
}
const clock={value:0}
const still=matchMedia('(prefers-reduced-motion: reduce)').matches
function projected(material,kind,uniforms,body,output=false){
  for(const [key,item] of Object.entries(uniforms))if(item!==clock)uniforms[key]={value:item}
  material.customProgramCacheKey=()=>kind
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader='varying vec3 siteP; varying vec3 worldP;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',`
      vec4 localPoint=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        localPoint=instanceMatrix*localPoint;
      #endif
      siteP=localPoint.xyz;
      worldP=(modelMatrix*localPoint).xyz;
      #include <project_vertex>`)
    const declarations=Object.entries(uniforms).map(([k,u])=>'uniform '+(u.value.isTexture?'sampler2D':u.value.isVector3?'vec3':'float')+' '+k+';').join('\n')
    const chunk=output?'#include <opaque_fragment>':'#include <color_fragment>'
    shader.fragmentShader='varying vec3 siteP; varying vec3 worldP;\n'+declarations+'\n'+shader.fragmentShader.replace(chunk,output?body+'\n'+chunk:chunk+'\n'+body)
  }
  return material
}

// Project across the actual 3D crowns, suppressing hard polygon boundaries.
export function canopy(outer=false){
  const m=new T.MeshBasicMaterial()
  return projected(m,'canopy'+outer,{leaves:texture('canopy'),cliff:texture('rock_face_03')},`
    vec2 uv=siteP.xz+vec2(.36,-.24)*siteP.y;
    vec3 a=texture2D(leaves,uv/58.).rgb;
    vec3 b=texture2D(leaves,mat2(.8,-.6,.6,.8)*uv/34.+.42).rgb;
    vec3 w=abs(normalize(cross(dFdx(siteP),dFdy(siteP))));
    vec3 sides=texture2D(leaves,vec2(siteP.x+siteP.z*.72,siteP.y)/47.).rgb;
    vec3 foliage=mix(sides,mix(a,b,.32+.26*sin(dot(uv,vec2(.18,.23)))),smoothstep(.04,.44,w.y));
    float sun=smoothstep(1.,14.,siteP.y);
    diffuseColor.rgb=foliage*vec3(.88,1.18,1.06)*(.31+sun*.96)+vec3(.004,.012,.012);
    ${outer?'if(siteP.y<2.1) diffuseColor.rgb=mix(texture2D(cliff,uv*.43).rgb, diffuseColor.rgb,smoothstep(1.,2.1,siteP.y));':''}
  `)
}

export function stoneMaterial(kind='rock',tint=0xffffff){
  const m=new T.MeshStandardMaterial({color:tint,roughness:.84,flatShading:true,side:T.DoubleSide})
  const block=kind==='block', dark=kind==='basalt'
  return projected(m,'rock-'+kind,{stoneTex:texture(block?'mossy_sandstone':'rock_face_03')},`
    vec3 p=worldP*${block?'.27':'.31'};
    vec3 w=abs(normalize(cross(dFdx(p),dFdy(p))));
    w=pow(w,vec3(5.)); w/=max(.001,w.x+w.y+w.z);
    vec3 stone=texture2D(stoneTex,p.zy).rgb*w.x+texture2D(stoneTex,p.xz).rgb*w.y+texture2D(stoneTex,p.xy).rgb*w.z;
    vec3 fine=texture2D(stoneTex,(p.xy+p.z*vec2(.6,.83))*3.1).rgb;
    diffuseColor.rgb*=stone*(.78+fine*1.4)*${dark?'vec3(.38,.51,.58)':block?'vec3(2.2,2.35,2.55)':'vec3(1.55,1.73,1.83)'};
  `)
}

// Bake a small, directional occlusion mask in survey metres. Only built once.
export function groundShade(scene){
  const side=1024,mask=new Uint8Array(side*side)
  scene.traverse(m=>{
    if(!m.isMesh||/ground|Clearing|Paths|water|trunk/i.test(m.name))return
    const p=m.geometry.attributes.position
    // Fill projected triangles for large roof and wall shadows between sparse vertices.
    if(!/forest|canopy|understory|scrub/i.test(m.name)){
      const indices=m.geometry.index
      const at=i=>indices?indices.getX(i):i
      const sx=i=>(p.getX(i)+p.getY(i)*.65+800)*side/1600
      const sz=i=>(p.getZ(i)+p.getY(i)*.4+960)*side/1600
      for(let t=0;t<(indices?.count??p.count);t+=3){
        const a=at(t),b=at(t+1),c=at(t+2)
        if(Math.max(p.getY(a),p.getY(b),p.getY(c))<1)continue
        const ax=sx(a),az=sz(a),bx=sx(b),bz=sz(b),cx=sx(c),cz=sz(c)
        const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz)
        if(Math.abs(det)<.2)continue
        for(let z=Math.floor(Math.min(az,bz,cz));z<=Math.max(az,bz,cz);z++){
          for(let x=Math.floor(Math.min(ax,bx,cx));x<=Math.max(ax,bx,cx);x++){
            const u=((bz-cz)*(x-cx)+(cx-bx)*(z-cz))/det
            const v=((cz-az)*(x-cx)+(ax-cx)*(z-cz))/det
            if(u>=0&&v>=0&&u+v<=1)mask[z*side+x]=235
          }
        }
      }
    }
    for(let i=0;i<p.count;i++){
      const y=p.getY(i)
      if(y<1)continue
      const x=Math.floor((p.getX(i)+y*.38+800)*side/1600)
      const z=Math.floor((p.getZ(i)+y*.28+960)*side/1600)
      if(x<0||x>=side||z<0||z>=side)continue
      const id=z*side+x
      mask[id]=Math.max(mask[id],Math.min(238,y*24))
    }
  })
  for(const axis of [1,side]){
    const prev=mask.slice()
    for(let i=3*side;i<mask.length-3*side;i++){
      let sum=0
      for(let k=-3;k<=3;k++) sum+=prev[i+k*axis]*(4-Math.abs(k))
      mask[i]=sum/16
    }
  }
  const shade=new T.DataTexture(mask,side,side,T.RedFormat)
  shade.minFilter=shade.magFilter=T.LinearFilter
  shade.needsUpdate=true
  return shade
}
export function soil(shade,path=false){
  return projected(new T.MeshBasicMaterial(),'grass'+path,{grass:texture('aerial_grass_rock'),shade},`
    vec2 q=siteP.xz;
    float occlusion=texture2D(shade,(q+vec2(800.,960.))/1600.).r;
    float terrace=max(abs(q.x-9.),abs(q.y+21.));
    occlusion=max(occlusion,.62*(1.-smoothstep(28.,31.,terrace)));
    vec3 ground=texture2D(grass,q/54.).rgb;
    vec3 detail=texture2D(grass,q/11.+.5).rgb;
    ground=mix(ground,detail,.32)*vec3(.91,1.32,1.05)+vec3(.027,.044,.011);
    diffuseColor.rgb=${path?'vec3(.53,.42,.29)*(.74+detail.r*1.45)':'ground'}*(1.-occlusion*.92);
  `)
}
export function outlyingTerrain(map){
  return projected(new T.MeshBasicMaterial({map}),'outer',{leaves:texture('canopy')},`
    vec2 q=siteP.xy;
    vec3 forest=texture2D(leaves,q/60.).rgb;
    float green=smoothstep(-.015,.035,diffuseColor.g-diffuseColor.r);
    float near=1.-smoothstep(180.,680.,length(cameraPosition-worldP));
    diffuseColor.rgb=mix(diffuseColor.rgb,forest*vec3(.82,1.06,.95),near*(.47+.46*green));
  `)
}

// View-dependent reflection and absorption above an irregular limestone shelf.
export function poolSurface(x,z,r,mode='open'){
  const m=new T.MeshBasicMaterial({side:T.DoubleSide})
  m.onBeforeRender=()=>{if(!still)clock.value=performance.now()*.001}
  const cave=mode==='cave',story=mode==='story',under=cave||story
  return projected(m,'pool-'+mode,{noiseMap:texture('rock_face_03'),leaves:texture('canopy'),seconds:clock,basin:new T.Vector3(x,z,r)},`
    vec2 p=${under?'siteP.xy':'siteP.xz'};
    vec2 q=(p-basin.xy)/basin.z;
    float t=seconds;
    vec2 uv=p*.073;
    vec3 waveA=texture2D(noiseMap,uv+vec2(.018,-.011)*t).rgb;
    vec3 waveB=texture2D(noiseMap,uv.yx*1.63+vec2(.009,.021)*t).rgb;
    vec2 slope=(vec2(waveA.r-waveB.g,waveB.r-waveA.g)-.045)*.34;
    slope+=.014*vec2(sin(p.y*6.+t),cos(p.x*4.-t));
    vec3 N=normalize(vec3(slope.x,1.,slope.y));
    vec3 V=normalize(cameraPosition-worldP);
    vec3 R=reflect(-V,N);
    float fresnel=.035+.82*pow(1.-clamp(dot(N,V),0.,1.),3.);
    float edge=length(q)+waveA.g*.22+.07*sin(q.x*5.+q.y*4.+basin.x)*cos(q.y*7.);
    ${mode==='shaft'?'edge=max(abs(q.x),abs(q.y)*1.5)+waveA.g*.15;':''}
    float depth=1.-smoothstep(.34,1.03,edge);
    vec3 floorColor=mix(vec3(.055,.31,.235),vec3(.003,.059,.069),depth);
    ${mode==='east'?'floorColor*=vec3(.76,1.38,.88);':''}
    ${mode==='south'?'floorColor*=vec3(1.1,.83,.63);':''}
    vec3 scatter=texture2D(noiseMap,p*.041+slope*.2).rgb;
    floorColor*=.71+scatter.g*2.1;
    vec3 sky=vec3(.48,.7,.87);
    vec3 trees=texture2D(leaves,q*.36+R.xz*.57+slope).rgb;
    vec3 reflection=mix(sky,trees, smoothstep(.14,.93,edge+R.x*.5+R.z*.4));
    ${under?`
      reflection=texture2D(noiseMap,R.xz*.4+uv*.27+slope).rgb*vec3(.9,1.15,1.21);
      float shaft=exp(-.032*dot(p+vec2(2.,1.),p+vec2(2.,1.)));
      float caustic=pow(max(0.,1.-abs(waveA.r-waveB.r)*6.),5.);
      floorColor=mix(vec3(.001,.021,.029),vec3(.006,.24,.23),shaft)*(.64+caustic*.55+scatter.g);
      fresnel+=.19;
    `:''}
    vec3 shine=normalize(vec3(-.25,.91,.29));
    float glint=pow(max(dot(R,shine),0.),155.);
    float shadow=1.-.83*smoothstep(.48,1.07,edge+q.x*.23+waveB.r*.25);
    ${story?`
      float posts=exp(-5.*abs(abs(p.x+slope.x*5.)-1.93));
      vec3 lantern=vec3(.86,.49,.16)*posts*(.35+waveA.r*3.)*(.4+.6*cos(p.y*3.14));
      floorColor+=lantern;
    `:''}
    outgoingLight=(mix(floorColor,reflection,fresnel)+glint*vec3(1.,.94,.72))*shadow*${story?'.39':mode==='shaft'?'.47':'1.'};
  `,true)
}

// Soft additive billboards for bioluminescence and suspended embers.
export function halo(color){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=96
  const ctx=canvas.getContext('2d')
  const ramp=ctx.createRadialGradient(48,48,0,48,48,48)
  for(const [r,a] of [[0,1],[.07,1],[.14,.6],[.28,.21],[.55,.06],[1,0]]){
    ramp.addColorStop(r,'rgba(255,255,255,'+a+')')
  }
  ctx.fillStyle=ramp
  ctx.fillRect(0,0,96,96)
  return new T.SpriteMaterial({map:new T.CanvasTexture(canvas),color,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
}

// Rising turbulent sheets of flame, broken into tongues by two advected fields.
export function flameMaterial(){
  const mat=new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})
  mat.forceSinglePass=true
  return projected(mat,'flame',{noiseMap:texture('rock_face_03'),seconds:clock},`
    float h=siteP.y+.5;
    vec2 uv=siteP.xy*vec2(.87,.44)+worldP.xz*.43;
    float a=texture2D(noiseMap,uv-vec2(seconds*.02,seconds*.38)).g;
    float b=texture2D(noiseMap,uv*2.1-vec2(-seconds*.05,seconds*.68)).r;
    float x=abs(siteP.x+.11*h*sin(seconds*5.+worldP.z*8.+h*5.)+h*.3*(a-.13));
    float heat=(.46-x)*2.1-.89*h+.87*(a-.14)+.59*(b-.19);
    float f=smoothstep(.05,.47,heat)*(1.-smoothstep(.65,1.,h))*(1.-smoothstep(.34,.5,abs(siteP.x)));
    outgoingLight=mix(vec3(1.,.026,.001),vec3(1.,.75,.11),smoothstep(.25,.94,heat));
    diffuseColor.a=f*.86;
  `,true)
}

// Retain the registered Castillo mesh, baked artwork and UVs. Darken the
// foot of the terraces and blend the square apron into the grassy clearing.
export function weatherTemple(model){
  if(model.userData.weathered)return
  model.userData.weathered=true
  const materials=new Set()
  model.traverse(child=>{
    if(!child.isMesh||materials.has(child.material))return
    const m=child.material
    materials.add(m)
    projected(m,'castillo-weather',{grain:texture('rock_face_03')},`
      vec3 p=siteP;
      vec3 n=abs(normalize(cross(dFdx(p),dFdy(p))));
      vec2 uv=p.xz*n.y+p.xy*n.z+p.zy*n.x;
      float broad=texture2D(grain,uv*.064).r;
      float patina=texture2D(grain,uv*.42).g;
      float pits=texture2D(grain,uv*2.3).r;
      float damp=(1.-smoothstep(.1,3.,p.y))*(1.-smoothstep(.03,.32,patina));
      diffuseColor.rgb*=vec3(.79,.81,.84)*(.57+.91*broad+1.12*patina+.54*pits);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.46,.59,.48),damp*.7);
      if(abs(p.y)<.01&&n.y>.98){
        float foot=max(abs(p.x),abs(p.z));
        float wear=smoothstep(28.,35.7,foot+3.*(patina-.12));
        vec3 earth=mix(vec3(.36,.28,.17),vec3(.17,.18,.052),wear)*(.54+2.*patina+.5*pits);
        diffuseColor.rgb=earth*(.36+.64*smoothstep(26.,31.,foot));
      }
    `)
    m.needsUpdate=true
  })
}
