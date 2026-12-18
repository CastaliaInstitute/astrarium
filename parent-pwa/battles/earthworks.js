import * as T from '../vendor/three.module.js'

// Local positions shared by the first rank and the visitor camera.
export const hillRank=[-2.66,-1.45,-.24,1.08,2.33,3.69,4.86]
export const hillGaps=[-5,-3.7,...hillRank.slice(1).map((x,i)=>(x+hillRank[i])/2)]

// Local metres along and across the Culp’s Hill line.
export function earthProfile(x,z){
  const rim=T.MathUtils.smoothstep(6.6-Math.abs(x),0,1)*T.MathUtils.smoothstep(2.2-Math.abs(z),0,.55)
  const bend=.082*Math.sin(x*1.94)+.046*Math.cos(4.83*x)
  const edge=.048*Math.sin(6.4*x+z)+.026*Math.cos(13*x-2*z)
  const breadth=.756+.064*Math.cos(2.5*x)+edge
  const hollow=(.46+.034*Math.sin(3*x))*Math.exp(-(((z-.45+bend)/breadth)**4))
  const bankHeight=.44+.056*Math.sin(4*x)+.034*Math.cos(x*7.3)
  const build=bankHeight*Math.exp(-((z+1.24+bend*.6)**2)*4)
  const grain=.64*Math.sin(x*24+z*15+2.3*Math.sin(x*17-z*12))*
    Math.cos(z*28-x*8+Math.cos(z*45))+.36*Math.cos(x*41-z*37+Math.sin(x*32))
  const clods=.022*Math.sin(11*x+7*z)*Math.cos(16*z-3*x)+.011*grain
  const wear=1-T.MathUtils.smoothstep(z+bend,1.29,1.62)
  // Repeated foot traffic compacts the central tread. Retain the
  // displaced clods at the shoulders and finer detail in the albedo.
  const loose=T.MathUtils.smoothstep(Math.abs(z-.45+bend),.48,.78)
  const tread=-.46-.017*Math.sin(2*x)+.0018*grain
  const offset=rim*wear*T.MathUtils.lerp(tread,build-hollow+clods,loose)
  return {rim,wear,grain,hollow,build,offset}
}

// Isolate the profile on an illustrative east-facing grade. The field
// itself uses surveyed heights, including the uneven slope along the line.
export const sectionGrade=(x,z)=>z*.09
export const sectionHeight=(x,z)=>sectionGrade(x,z)+earthProfile(x,z).offset

// Use the same physical coordinates on the battlefield and in the model.
// The wear is illustrative and independent of the moving figures.
export const soilGLSL=`
      float crumb(vec3 q){
        q=fract(q*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float soilNoise(vec3 p){
        vec3 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        vec3 a=vec3(1.,0.,0.),b=a.yxz,c=a.yzx;
        return mix(mix(mix(crumb(i),crumb(i+a),f.x),mix(crumb(i+b),crumb(i+a+b),f.x),f.y),
          mix(mix(crumb(i+c),crumb(i+c+a),f.x),mix(crumb(i+b+c),crumb(i+a+b+c),f.x),f.y),f.z);
      }

  float bootWear(vec2 p){
    float cell=floor(p.x/.49);
    float seed=crumb(vec3(cell,7.,4.));
    float alternate=mod(cell,2.)*2.-1.;
    float angle=(seed-.5)*.74+.12*alternate;
    vec2 q=p-vec2(.49*(cell+.35+.29*seed),.45+.112*alternate+.21*(crumb(vec3(cell,3.,1.))-.5));
    q=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*q;
    vec2 heel=(q-vec2(-.094,0.))/vec2(.049,.05);
    vec2 toe=(q-vec2(.062,0.))/vec2(.088,.064);
    float d=min(length(heel),length(toe));
    return (1.-smoothstep(.68,1.14,d+.59*(soilNoise(vec3(p*61.,3.))-.5)))*smoothstep(.07,.71,seed);
  }
  // x = mottled soil, y = grain relief in metres, z = crushed earth
  vec3 soilFinish(vec3 p){
    float footprint=length(fwidth(p));
    float fine=1.-smoothstep(.004,.019,footprint);
    float lumps=soilNoise(p*12.);
    float gravel=soilNoise(p*47.+2.4*lumps);
    float sand=mix(.5,soilNoise(p*172.),fine);
    float wear=bootWear(p.xz)*(1.-smoothstep(-.42,-.28,p.y))*
      (1.-smoothstep(.02,.075,footprint));
    float gain=.49+.46*lumps+.36*gravel+.2*sand;
    float relief=(.009*lumps+.004*gravel+.0014*sand)*(1.-.26*wear)-.003*wear;
    return vec3(gain,relief,wear);
  }
`
export const dirtNormalGLSL=`
  vec3 soilU=dFdx(-vViewPosition),soilV=dFdy(-vViewPosition);
  vec3 acrossCut=cross(soilV,normal),alongCut=cross(normal,soilU);
  float areaCut=dot(soilU,acrossCut);
  vec3 reliefGrad=acrossCut*dFdx(soilRelief)+alongCut*dFdy(soilRelief);
  normal=normalize(normal-sign(areaCut)*reliefGrad/max(abs(areaCut),1.e-10));
`

export function soilSection(){
  const nx=84,nz=132,floor=-.83
  const top=new T.PlaneGeometry(2.8,4.4,nx,nz).rotateX(-Math.PI/2)
  const p=top.attributes.position
  const vertices=[],indices=Array.from(top.index.array)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)
    vertices.push(x,sectionHeight(x,z),z)
  }
  // Duplicate the perimeter so the normal break stays sharp at the cut.
  const rim=[]
  function side(start,step,count){
    for(let i=0;i<=count;i++){
      const j=3*(start+i*step),k=vertices.length/3
      const x=vertices[j],z=vertices[j+2]
      vertices.push(x,vertices[j+1],z,x,floor,z)
      if(i<count)rim.push(x,floor,z)
      if(i)indices.push(k-2,k,k-1,k-1,k,k+1)
    }
  }
  side(0,1,nx)
  side(nx,nx+1,nz)
  side(p.count-1,-1,nx)
  side(p.count-1-nx,-nx-1,nz)
  const k=vertices.length/3
  vertices.push(0,floor,0,...rim)
  const count=rim.length/3
  for(let i=0;i<count;i++)indices.push(k,k+1+i,k+1+(i+1)%count)
  top.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  top.deleteAttribute('normal')
  top.deleteAttribute('uv')
  top.setIndex(indices)
  top.computeVertexNormals()
  const material=new T.MeshStandardMaterial({roughness:1})
  material.onBeforeCompile=shader=>{
    const varying='varying vec3 soilPoint; varying float soilTop;\n'
    shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      soilPoint=position;
      soilTop=step(.01,normal.y);
    `)
    shader.fragmentShader=varying+`
      ${soilGLSL}
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      vec3 p=soilPoint;
      vec3 finishSoil=soilFinish(vec3(p.x,p.y-.09*p.z,p.z));
      float soilRelief=finishSoil.y;
      float patches=soilNoise(p*5.);
      float grit=soilNoise(p*74.);
      float height=p.y-.09*p.z+.064*(patches-.5)+.016*grit;
      vec3 dirt=mix(vec3(.19,.091,.045),vec3(.069,.034,.017),smoothstep(-.46,-.08,height));
      vec3 surface=mix(vec3(.12,.065,.031),vec3(.26,.14,.073),patches);
      surface*=.74+.26*smoothstep(-.45,.13,height);
      diffuseColor.rgb=mix(dirt,surface,soilTop)*finishSoil.x*(.72+.52*grit)*(1.-.27*finishSoil.z);
    `).replace('#include <normal_fragment_maps>',dirtNormalGLSL)
  }
  const soil=new T.Mesh(top,material)
  soil.name='Section through Culp’s Hill'
  soil.castShadow=soil.receiveShadow=true
  return soil
}

// Draw on the exposed face and bridge the missing ground over the tread.
export function gradeLine(){
  const geometry=new T.BufferGeometry().setFromPoints([-2.2,2.2].map(z=>
    new T.Vector3(1.414,sectionGrade(1.414,z),z)))
  const material=new T.LineDashedMaterial({color:0xffe1a5,dashSize:.115,gapSize:.053,depthTest:false})
  const line=new T.Line(geometry,material)
  line.computeLineDistances()
  line.renderOrder=10
  line.visible=false
  return line
}

// Trace small exposed roots down the banks of the cut. Adjacent branches
// share an exact point on the parent curve. Both ends disappear into soil.
export function bankRoots(height,section=false){
  let seed=7043
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  const points=[],colors=[],indices=[],flat=[]
  const along=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3(),p=new T.Vector3()
  const sides=7
  function tube(line,radius,tone){
    if(section && line.some(v=>Math.abs(v.x)>1.36))return false
    for(let i=0;i<line.length;i++){
      const t=i/(line.length-1)
      along.subVectors(line[Math.min(i+1,line.length-1)],line[Math.max(0,i-1)]).normalize()
      if(!i)right.set(1,0,0)
      up.crossVectors(along,right).normalize()
      right.crossVectors(up,along).normalize()
      const span=radius*(1-.83*t)*(.94+.10*Math.sin(i*2.79))
      for(let j=0;j<sides;j++){
        const angle=2*Math.PI*j/sides
        p.copy(line[i]).addScaledVector(right,span*Math.cos(angle)).addScaledVector(up,span*Math.sin(angle))
        const k=points.length/3
        points.push(p.x,p.y,p.z)
        const light=tone*(.9+.18*Math.sin(3*angle+i*.27))
        colors.push(.19*light,.093*light,.041*light)
        if(!section)flat.push(p.x,p.y-height(p.x,p.z)+height(p.x,p.z,0),p.z)
        if(i){
          const next=j===sides-1?k-sides+1:k+1
          indices.push(k-sides,next-sides,k,next-sides,next,k)
        }
      }
    }
    return true
  }
  for(const side of [-1,1]){
    // Several roots can emerge together, with longer stretches of
    // bare soil between the groups.
    for(let i=0;i<17;i++){
      const x=-4.92+Math.floor(i/2)*1.2+.56*(rand()-.5)+.25*(i%2),phase=rand()*6.28
      const drift=(rand()-.5)*.65
      const reach=.27+rand()*.21
      const radius=.008+.013*rand()
      const line=[]
      for(let j=0;j<=20;j++){
        const t=j/20,a=x+drift*t+.025*Math.sin(phase+8*t)
        const bend=.082*Math.sin(a*1.94)+.046*Math.cos(4.83*a)
        const z=.45-bend+side*(.91-reach*t+.026*Math.cos(phase+7*t))
        const y=height(a,z)+radius*(-2.4+3.7*Math.sin(t*Math.PI))+.006*Math.cos(13*t+phase)
        line.push(new T.Vector3(a,y,z))
      }
      const parentVisible=tube(line,radius,.67+rand()*.53)
      for(const sign of [-1,1]){
        const at=line[6+Math.floor(6*rand())],branch=[at]
        const span=.085+.13*rand(),angle=phase+sign
        const lift=at.y-height(at.x,at.z)
        for(let j=1;j<=10;j++){
          const t=j/10,a=at.x+sign*span*t+.016*t*Math.cos(9*t+angle)
          const z=at.z-side*(.12*t+.024*t*Math.sin(angle+5*t))
          branch.push(new T.Vector3(a,height(a,z)+lift*(1-t)+.009*Math.sin(t*4)-.018*t*t,z))
        }
        const tone=.9+rand()*.43
        if(parentVisible)tube(branch,radius*.52,tone)
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  if(!section)geometry.morphAttributes.position=[new T.Float32BufferAttribute(flat,3)]
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({roughness:.95,vertexColors:true}))
  mesh.name='Exposed bank roots'
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
}

// Illustrative proportions after Smithsonian NMAH DL.2574 (Model 1858).
// Build the two pressed halves, rolled rim, hollow neck and three keepers
// in metres. Local Y points toward the spout, Z out of the broad face.
export function canteenGeometry(){
  const vertices=[],normals=[],colors=[],indices=[]
  function add(g,tint){
    const base=vertices.length/3
    const {position:p,normal:n}=g.attributes
    const color=new T.Color(tint)
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const patina=.86+.09*Math.sin(47*x+28*y+Math.sin(92*z))+.05*Math.sin(113*y-93*x)
      vertices.push(x,y,z)
      normals.push(n.getX(i),n.getY(i),n.getZ(i))
      colors.push(color.r*patina,color.g*patina,color.b*patina)
    }
    for(const i of g.index.array)indices.push(base+i)
    g.dispose()
  }
  const lathe=(rows,n=80)=>new T.LatheGeometry(rows.map(([r,y])=>new T.Vector2(r,y)),n)
  const shell=Array.from({length:43},(_,i)=>{
    const t=i*Math.PI/42
    return [.092*Math.sin(t),-.043*Math.cos(t)]
  })
  add(lathe(shell).rotateX(Math.PI/2),0xbab4a6)
  add(new T.TorusGeometry(.092,.0022,10,96),0x867e70)
  for(const side of [-1,1])
    add(new T.TorusGeometry(.091,.0009,8,96).translate(0,0,side*.003),0xccc4af)
  add(lathe([[.021,.086],[.021,.091],[.017,.095],[.013,.096],[.012,.099],
    [.012,.125],[.0135,.126],[.0135,.129],[.012,.13],[.009,.13],[.009,.086]],48),0xbcb9b0)
  add(new T.CircleGeometry(.0093,48).rotateX(-Math.PI/2).translate(0,.097,0),0x201911)
  for(let i=0;i<3;i++){
    const a=Math.PI*(1+2*i)/3
    for(const side of [-1,1]){
      add(new T.BoxGeometry(.017,.014,.0016).translate(0,.095,side*.012).rotateZ(a),0x938c7e)
      add(new T.BoxGeometry(.021,.008,.0018).translate(0,.087,side*.013).rotateZ(a),0x787165)
    }
    add(new T.BoxGeometry(.017,.0018,.0256).translate(0,.102,0).rotateZ(a),0xbab29f)
  }
  const geometry=new T.BufferGeometry()
  for(const [key,data] of Object.entries({position:vertices,normal:normals,color:colors}))
    geometry.setAttribute(key,new T.Float32BufferAttribute(data,3))
  geometry.setIndex(indices)
  return geometry
}
export const canteenSpot=[-.91,.25]
