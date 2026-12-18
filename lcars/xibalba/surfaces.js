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

// Leave relief shading on the crown geometry. The image itself comes from the site.
export function canopy(outer=false){
  return projected(new T.MeshBasicMaterial(),'canopy'+outer,{cliff:texture('rock_face_03')},`
    diffuseColor.rgb=vec3(.014,.038,.015)*smoothstep(0.,15.,siteP.y);
    ${outer?'if(siteP.y<2.1) diffuseColor.rgb=texture2D(cliff,siteP.xz*.45).rgb;':''}
  `)
}

// Photographic PBR masonry. The maps are CC0 Poly Haven Sandstone Blocks 05. World-space projection keeps courses continuous across
// the many separate meshes of the archaeological site.
function masonryMap(name,linear=false){
  const map=texture(name)
  map.wrapS=map.wrapT=T.RepeatWrapping
  if(linear)map.colorSpace=T.NoColorSpace
  return map
}
function masonry(tint){
  const maps={
    wallColor:masonryMap('maya-ashlar-diffuse'),
    wallHeight:masonryMap('maya-ashlar-displacement',true),
    wallRough:masonryMap('maya-ashlar-rough',true)
  }
  const mat=projected(new T.MeshStandardMaterial({
    color:new T.Color(tint).lerp(new T.Color(0xffffff),.65),roughness:.9,metalness:0,side:T.DoubleSide
  }),'chichen-pbr-masonry-1',maps,`
    vec3 n=normalize(cross(dFdx(worldP),dFdy(worldP)));
    vec3 weights=pow(abs(n),vec3(8.));
    weights/=max(.0001,weights.x+weights.y+weights.z);
    vec3 p=worldP/3.15;
    vec2 ux=p.zy, uz=p.xy, uy=worldP.xz/3.15;
    vec3 wall=texture2D(wallColor,ux).rgb*weights.x+texture2D(wallColor,uz).rgb*weights.z;
    float wh=texture2D(wallHeight,ux).r*weights.x+texture2D(wallHeight,uz).r*weights.z;
    float wr=texture2D(wallRough,ux).r*weights.x+texture2D(wallRough,uz).r*weights.z;
    vec3 paving=texture2D(wallColor,uy).rgb;
    float ph=texture2D(wallHeight,uy).r;
    float pr=texture2D(wallRough,uy).r;
    float horizontal=weights.y;
    vec3 albedo=mix(wall,paving,horizontal);
    // Broad patches of bleaching and damp at the foot of each structure.
    float macro=texture2D(wallColor,worldP.xz*.027+worldP.y*.013).g;
    float damp=(1.-smoothstep(.05,1.7,worldP.y))*(.45+.55*macro);
    albedo*=mix(vec3(1.22,1.17,1.07),vec3(.72,.83,.68),damp*.55);
    albedo*=.9+macro*.5;
    diffuseColor.rgb*=albedo;
    float masonryHeight=mix(wh,ph,horizontal)*.048;
    float masonryRough=mix(wr,pr,horizontal);
  `)
  const compile=mat.onBeforeCompile
  mat.onBeforeCompile=shader=>{
    compile(shader)
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(masonryRough,.62,1.);
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition);
        vec3 r1=cross(sy,normal), r2=cross(normal,sx);
        float det=dot(sx,r1);
        vec3 gradient=sign(det)*(dFdx(masonryHeight)*r1+dFdy(masonryHeight)*r2);
        normal=normalize(abs(det)*normal-gradient);
      `)
  }
  return mat
}

export function stoneMaterial(kind='rock',tint=0xffffff){
  if(kind==='block')return masonry(tint)
  const m=new T.MeshStandardMaterial({color:tint,roughness:.84,flatShading:true,side:T.DoubleSide})
  const block=kind==='block', dark=kind==='basalt'
  const material=projected(m,'rock-'+kind,{stoneTex:texture(block?'mossy_sandstone':'rock_face_03')},`
    vec3 p=worldP* ${block?'.27':'.31'};
    vec3 geomN=normalize(cross(dFdx(worldP),dFdy(worldP)));
    vec3 w=pow(abs(geomN),vec3(5.)); w/=max(.001,w.x+w.y+w.z);
    vec3 stone=texture2D(stoneTex,p.zy).rgb*w.x+texture2D(stoneTex,p.xz).rgb*w.y+texture2D(stoneTex,p.xy).rgb*w.z;
    vec3 fine=texture2D(stoneTex,(p.xy+p.z*vec2(.6,.83))*3.1).rgb;
    float relief=dot(stone,vec3(.333))*.045+dot(fine,vec3(.333))*.012;
    diffuseColor.rgb*=stone*(.78+fine*1.4)*${dark?'vec3(.38,.51,.58)':block?'vec3(2.2,2.35,2.55)':'vec3(1.55,1.73,1.83)'};
    ${block?`
      // Limestone courses follow the wall; horizontal surfaces use paving.
      bool top=abs(geomN.y)>.72;
      vec2 uv=top?worldP.xz:(abs(geomN.x)>abs(geomN.z)?worldP.zy:worldP.xy);
      float row=floor(uv.y/.43);
      float rowHash=fract(sin(row*17.73+3.1)*4375.13);
      vec2 cell=vec2(uv.x/(.91+rowHash*.27)+rowHash*.8,uv.y/.43);
      vec2 f=fract(cell);
      vec2 edge=min(f,1.-f)*vec2(1.,.43);
      float distanceToJoint=min(edge.x,edge.y);
      float aa=max(.008,fwidth(distanceToJoint));
      float joint=1.-smoothstep(.012-aa,.035+aa,distanceToJoint);
      float visibleDetail=1.-smoothstep(.06,.22,max(fwidth(uv.x),fwidth(uv.y)));
      joint*=visibleDetail;
      float blockTone=fract(sin(dot(floor(cell),vec2(23.17,71.31)))*4375.13);
      diffuseColor.rgb*=mix(1.,.83+.31*blockTone,visibleDetail);
      diffuseColor.rgb*=1.-joint*.46;
      relief-=joint*.021;
    `:''}
  `)
  const compile=material.onBeforeCompile
  material.onBeforeCompile=shader=>{
    compile(shader)
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition);
      vec3 r1=cross(sy,normal), r2=cross(normal,sx);
      float det=dot(sx,r1);
      vec3 gradient=sign(det)*(dFdx(relief)*r1+dFdy(relief)*r2);
      normal=normalize(abs(det)*normal-gradient);
    `)
  }
  return material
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
export function outlyingTerrain(){
  return projected(new T.MeshBasicMaterial(),'outer',{},'')
}

// View-dependent reflection and absorption above an irregular limestone shelf.
export function poolSurface(x,z,r,mode='open'){
  const m=new T.MeshBasicMaterial({side:T.DoubleSide})
  m.onBeforeRender=()=>{if(!still)clock.value=performance.now()*.001}
  const cave=mode==='cave',story=mode==='story',under=cave||story
  return projected(m,'pool-'+mode,{noiseMap:texture('rock_face_03'),seconds:clock,basin:new T.Vector3(x,z,r)},`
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
    vec3 trees=vec3(.02,.09,.046)*(.66+waveA.g*2.);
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
    projected(m,'castillo-weather',{grain:texture('mossy_sandstone')},`
      vec3 p=siteP;
      vec3 n=abs(normalize(cross(dFdx(p),dFdy(p))));
      vec2 uv=p.xz*n.y+p.xy*n.z+p.zy*n.x;
      float broad=texture2D(grain,uv*.064).r;
      float patina=texture2D(grain,uv*.42).g;
      float pits=texture2D(grain,uv*2.3).r;
      vec2 course=n.y>.72?p.xz:(n.x>n.z?p.zy:p.xy);
      float row=floor(course.y/.43);
      float h=fract(sin(row*17.73+3.1)*4375.13);
      vec2 cell=vec2(course.x/(.91+h*.27)+h*.8,course.y/.43);
      vec2 e=min(fract(cell),1.-fract(cell))*vec2(1.,.43);
      float detail=1.-smoothstep(.06,.22,max(fwidth(course.x),fwidth(course.y)));
      float joint=(1.-smoothstep(.008,.045+fwidth(e.y),min(e.x,e.y)))*detail;
      diffuseColor.rgb*=1.-joint*.38;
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
