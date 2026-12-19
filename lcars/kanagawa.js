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
  scene.background=new T.Color(0xf4e7cb)
  const focus=new T.Vector3(0,0,-47),opening=new T.Matrix4()
  const nx=200,ny=144,geo=new T.PlaneGeometry(1,1,nx,ny)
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
      ray.set((2*u-1)*w*d*camera.aspect/camera.projectionMatrix.elements[5],
        (1-2*v)*h*d/camera.projectionMatrix.elements[5],-d).applyMatrix4(camera.matrixWorld)
      ray.toArray(base,k*3)
      uv.setXY(k,u,1-v)
      motion[k]=Math.max(front,face)*Math.min(1,14*u,14*(1-u),15*(1-v))
      cells[k]=Math.round(u*95)+96*Math.round(v*47)
    }
    ready=true
  }
  let last=performance.now()
  function draw(guide,t){
    const now=performance.now()
    if(!quiet.matches)water.advance((now-last)/1000)
    last=now
    const s=smoothstep(t,0,1)
    guide.position.set(-.7*s,6,18-13*s)
    guide.lookAt(guide.position.x-.85*s,guide.position.y,guide.position.z-20)
    guide.near=.035;guide.far=300;guide.updateProjectionMatrix()
  }
  function beforeRender(camera){
    if(!ready)align(camera)
    for(let k=0;k<pos.count;k++){
      const a=3*k,b=cells[k],m=motion[k]
      pos.setXYZ(k,base[a]+m*.065*water.east[b],base[a+1]+m*.41*water.level[b],base[a+2]+m*.13*water.south[b])
    }
    pos.needsUpdate=true
  }
  function dispose(){geo.dispose();skin.material.dispose();paper.dispose()}
  return {scene,focus,reach:6,draw,beforeRender,dispose,opening,reset(){ready=false}}
}
