import {registerPaint} from './painted-projection.js?v=continuity1'
// Linear shallow-water continuity and momentum on a staggered 2D grid.
// One metre cells. The boundaries drive opposing swells toward the break.
export function swell(){
  const w=96,h=48,n=w*h,dt=1/60
  const level=new Float32Array(n),east=new Float32Array(n),south=new Float32Array(n)
  let time=0,remaining=0
  function step(){
    time+=dt
    for(let y=0;y<h;y++){
      const row=y*w
      level[row]=.75*Math.sin(2*time-y*.14)+.34*Math.sin(3.7*time+y*.23)
      level[row+w-1]=.52*Math.sin(2.6*time-y*.17)
      for(let x=0;x<w-1;x++){
        const k=row+x
        east[k]=.997*(east[k]-9.81*dt*(level[k+1]-level[k]))
        if(y<h-1)south[k]=.997*(south[k]-9.81*dt*(level[k+w]-level[k]))
      }
    }
    for(let y=0;y<h;y++)for(let x=1;x<w-1;x++){
      const k=y*w+x,div=east[k]-east[k-1]+south[k]-(y?south[k-w]:0)
      level[k]-=dt*(6-3*y/h)*div
    }
  }
  for(let i=0;i<420;i++)step()
  return {level,east,south,get time(){return time},advance(seconds){
    remaining+=Math.min(.2,seconds)
    while(remaining>=dt){step();remaining-=dt}
  }}
}

import * as T from './vendor/three.module.js'

// Hokusai's perspective is deliberately non-photographic. Build the sea
// from sections traced in print coordinates (500 x 336), placing each
// section along the opening camera rays. UVs stay attached throughout.
export function kanagawa(art){
  const scene=new T.Scene(), water=swell(), quiet=matchMedia('(prefers-reduced-motion: reduce)')
  const {smoothstep,clamp,lerp}=T.MathUtils
  const paper=new T.Texture(art)
  paper.colorSpace=T.SRGBColorSpace
  paper.needsUpdate=true
  paper.anisotropy=4
  scene.userData.levelEntry=true
  scene.background=new T.Color(0x080a11)
  const focus=new T.Vector3(0,0,-47),opening=new T.Matrix4()
  const nx=336,ny=224,geo=new T.PlaneGeometry(1,1,nx,ny)
  const pos=geo.attributes.position,uv=geo.attributes.uv
  const base=new Float32Array(pos.array.length),motion=new Float32Array(pos.count)
  const cells=new Uint16Array(pos.count)
  const skin=new T.Mesh(geo,new T.MeshBasicMaterial({map:paper,side:T.DoubleSide,toneMapped:false}))
  skin.frustumCulled=false
  scene.add(skin)
  function trace(points,x){
    for(let i=1;i<points.length;i++){
      const [a,b]=points[i-1],[c,d]=points[i]
      if(x<=c)return lerp(b,d,clamp((x-a)/(c-a),0,1))
    }
    return points.at(-1)[1]
  }
  const lip=[[0,139],[40,118],[77,82],[125,48],[170,32],[195,30],[223,43],[249,65],[261,85],[283,86],[297,108]]
  const hollow=[[0,0],[195,119],[217,111],[241,132],[257,129],[278,148],[297,110]]
  const near=[[0,222],[40,251],[100,243],[140,219],[169,186],[193,196],[247,242],[285,257],[348,256],[402,231],[450,183],[481,146],[500,132]]
  const far=[[0,177],[203,195],[235,229],[259,246],[290,239],[317,215],[345,242],[390,228],[440,176],[500,165]]
  // The three boats follow separate curves through the troughs. The
  // central skiff crosses Fuji, the near one is carried by the breaker.
  const hulls=[
    [[19,176],[54,207],[85,225],[118,228]],
    [[275,232],[306,247],[340,249],[386,233],[423,211],[455,177]],
    [[205,257],[239,291],[273,305],[323,311],[366,305],[408,288]]
  ]
  function keel(x,y){
    let rise=0
    for(const line of hulls){
      const f=(x-line[0][0])/(line[line.length-1][0]-line[0][0])
      if(f<=0||f>=1)continue
      const taper=Math.sin(Math.PI*f)
      const radius=4+11*taper
      const edge=(y-trace(line,x))/radius
      rise=Math.max(rise,taper*Math.sqrt(Math.max(0,1-edge*edge)))
    }
    return rise
  }
  // A separate curling wave crosses the course. Each transverse section
  // doubles back above the trough so the hull can actually pass under it.
  const surf=new T.Group()
  scene.add(surf)
  const rows=84,cols=90,breaking=new T.PlaneGeometry(1,1,cols,rows)
  const xyz=breaking.attributes.position,tones=[],crest=[]
  const profile=new T.CatmullRomCurve3([
    [16,1],[8,1.9],[1,1.6],[-4,2.2],[-6.1,5],[-5.1,9.5],
    [-2.5,11.3],[.9,10.9],[2.4,9.9],[1.1,11.9],[-3.6,12.6],
    [-8.1,9.2],[-10,5],[-16,2]
  ].map(([x,y])=>new T.Vector3(x,y,0)))
  for(let j=0;j<=rows;j++){
    const v=j/rows,z=11-23*v
    const rise=Math.sin(Math.PI*v)**2
    for(let i=0;i<=cols;i++){
      const u=i/cols,k=j*(cols+1)+i,p=profile.getPoint(u)
      const foam=smoothstep(u,.455,.64)*(1-smoothstep(u,.69,.74))
      const ripple=.27*Math.sin(9*v+13*u)+.12*Math.sin(53*v+16*u)
      const x=lerp(16-32*u,p.x-1.45,rise)+ripple*foam
      const y=lerp(.35,1.5+(p.y-1.5)*rise,Math.min(1,8*v,8*(1-v)))+ripple
      xyz.setXYZ(k,x,y,z)
      const band=Math.sin(71*u+5*Math.sin(v*6+u*7)+1.67*Math.sin(v*16+u*9))
      const tint=new T.Color(band>.947?0x749297:band>.47?0x335e79:0x1c4363)
      tint.lerp(new T.Color(0xf9f0ce),smoothstep(.27,.81,foam+.17*band))
      tint.toArray(tones,3*k)
      if(i===55&&rise>.62)crest.push(new T.Vector3(x,y,z))
    }
  }
  breaking.setAttribute('color',new T.Float32BufferAttribute(tones,3))
  const waveMat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const sheet=new T.Mesh(breaking,waveMat)
  surf.add(sheet)
  const spray=new T.MeshBasicMaterial({color:0xf6ecd4})
  for(const [j,p] of crest.entries()){
    const tip=new T.CatmullRomCurve3([p,p.clone().add(new T.Vector3(.35,.19,.07)),
      p.clone().add(new T.Vector3(.65,.05,.16)),p.clone().add(new T.Vector3(.73,-.28-.18*Math.cos(j*2.3),.19))])
    surf.add(new T.Mesh(new T.TubeGeometry(tip,7,.083+.045*Math.sin(j),6),spray))
  }
  const hullMat=new T.MeshBasicMaterial({color:0xc58c56,side:T.DoubleSide})
  const trim=new T.MeshBasicMaterial({color:0x152941})
  for(const [x,z,angle] of [[5.7,3,-1.14],[-3.8,-5,.83],[6,-9,-1.03]]){
    const boat=new T.Group()
    boat.position.set(x,z===3?1.30:z===-5?1.02:.45,z);boat.rotation.y=angle;boat.rotation.x=.075
    surf.add(boat)
    const g=new T.PlaneGeometry(1,1,24,10)
    for(let j=0;j<=10;j++)for(let i=0;i<=24;i++){
      const a=i/12-1,b=j/5-1
      g.attributes.position.setXYZ(j*25+i,b*.56*(1-a*a),.45*b*b+.73*a*a,a*3.75)
    }
    boat.add(new T.Mesh(g,hullMat))
    for(let i=-3;i<=3;i++){
      const crew=new T.Mesh(new T.SphereGeometry(.2,9,7),trim)
      crew.position.set(0,.49+.018*i*i,.65*i)
      crew.scale.set(1.22,1.55,1)
      boat.add(crew)
    }
  }
  const registration=registerPaint(surf,paper,9)
  const rest=xyz.array.slice()
  let ready=false
  function align(camera){
    const ratio=art.naturalWidth/art.naturalHeight
    const w=Math.min(1.18,ratio/camera.aspect),h=w*camera.aspect/ratio
    opening.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    opening.premultiply(new T.Matrix4().makeScale(1/w,1/h,1))
    const ray=new T.Vector3()
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const k=j*(nx+1)+i,u=i/nx,v=j/ny,x=500*u,y=336*v
      const band=(edge,width)=>smoothstep(y,edge-width,edge+width)
      const face=band(trace(lip,x),20)*(1-smoothstep(x,267,308))*
        (1-smoothstep(x,185,235)*band(trace(hollow,x),18))
      const front=band(trace(near,x),26),sea=band(trace(far,x),6)
      // The curling lip projects ahead of its hollow. The foreground
      // breaker and longboat form a nearer ridge below the flight path.
      const curl=Math.exp(-((x-210)**2)/9100-((y-92)**2)/3800)
      let d=lerp(85,75,sea)
      d=lerp(d,62-9*curl+4*band(126,35),face)
      d=lerp(d,55-29*smoothstep(y,205,336),front)
      const boat=keel(x,y)
      // Carve the hollow behind the overhang, leaving the claw-like
      // fingers on the forward edge of the face.
      const lipDepth=Math.exp(-((x-217)**2)/4200-((y-92)**2)/1500)
      d+=face*(6*band(117,22)-4*lipDepth)
      d-=2.25*boat
      ray.set((2*u-1)*w*d*camera.aspect/camera.projectionMatrix.elements[5],
        (1-2*v)*h*d/camera.projectionMatrix.elements[5],-d).applyMatrix4(camera.matrixWorld)
      ray.toArray(base,k*3)
      uv.setXY(k,u,1-v)
      motion[k]=(1-.72*boat)*Math.max(front,face)*Math.min(1,14*u,14*(1-u),15*(1-v))
      cells[k]=Math.round(u*95)+96*Math.round(v*47)
    }
    registration.opening.copy(opening)
    registration.origin.copy(camera.position)
    ready=true
  }
  let last=performance.now()
  function draw(guide,t){
    const now=performance.now()
    if(!quiet.matches)water.advance((now-last)/1000)
    last=now
    const s=smoothstep(t,0,1)
    guide.position.set(-.48*s+.84*Math.sin(Math.PI*s),6,18-27*s)
    guide.lookAt(guide.position.x-.25*s,guide.position.y,guide.position.z-20)
    guide.near=.035;guide.far=300;guide.updateProjectionMatrix()
  }
  const frame=new T.Vector2()
  function beforeRender(camera,t,renderer,manual){
    if(!ready)align(camera)
    if(!manual){
      const ratio=art.naturalWidth/art.naturalHeight
      renderer.getSize(frame)
      const width=Math.min(frame.x,frame.y*ratio)
      renderer.setScissorTest(false)
      renderer.clear()
      renderer.setScissor((frame.x-width)/2,0,width,frame.y)
      renderer.setScissorTest(true)
    }
    for(let k=0;k<pos.count;k++){
      const a=3*k,b=cells[k],m=motion[k]
      pos.setXYZ(k,base[a]+m*.065*water.east[b],base[a+1]+m*.41*water.level[b],base[a+2]+m*.13*water.south[b])
    }
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const k=j*(cols+1)+i,b=(j%48)*96+i
      xyz.setY(k,rest[3*k+1]+.23*water.level[b])
    }
    xyz.needsUpdate=true
    pos.needsUpdate=true
  }
  function dispose(){surf.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});geo.dispose();skin.material.dispose();paper.dispose()}
  return {scene,focus,reach:6,draw,beforeRender,dispose,opening,reset(){ready=false}}
}
