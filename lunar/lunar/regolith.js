import * as T from '../vendor/three.module.js'

export const gravity=1.62
const span=128, size=512, step=span/size
const wrap=x=>T.MathUtils.euclideanModulo(x+span/2,span)-span/2

// Metre-scale simulation over the regional LRO surface. Crater centres and
// dimensions are illustrative. The two off-centre large rims cross the route.
export function regolith() {
  const pixels=new Uint16Array(size*size)
  const heights=new Float32Array(size*size)
  const craters=[[20,4,9.5],[47,-8,6],[-43,-3,12],[-13,6,5],[5,-11,4],
    [32,-13,7],[39,7,4],[-61,10,7],[11,18,9],[55,-27,12],[-23,-14,6]]
  for(let j=0;j<size;j++) for(let i=0;i<size;i++) {
    const x=i*step,z=j*step,k=2*Math.PI/span
    let y=.72*Math.sin(k*(x*3+z))+.25*Math.sin(k*(x*5-z*4))+
      .18*Math.cos(k*(x*7+z*5))+.05*Math.sin(k*(x*13-z*9))
    for(const [cx,cz,r] of craters) {
      const dx=wrap(x-cx),dz=wrap(z-cz)
      if(Math.abs(dx)>1.7*r || Math.abs(dz)>1.7*r) continue
      const d=Math.hypot(dx,dz)/r
      y+=r*(.132*Math.exp(-((d-1)**2)/.047)-.215*Math.max(0,1-d*d)**1.5)
    }
    const n=i+j*size
    pixels[n]=T.DataUtils.toHalfFloat(y)
    heights[n]=T.DataUtils.fromHalfFloat(pixels[n])
  }
  const texture=new T.DataTexture(pixels,size,size,T.RedFormat,T.HalfFloatType)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.magFilter=texture.minFilter=T.LinearFilter
  texture.needsUpdate=true
  function sample(x,z) {
    const a=x/step,b=z/step
    const i=Math.floor(a),j=Math.floor(b)
    const row=(j&511)*size,next=((j+1)&511)*size,l=i&511,r=(i+1)&511
    return T.MathUtils.lerp(T.MathUtils.lerp(heights[row+l],heights[row+r],a-i),
      T.MathUtils.lerp(heights[next+l],heights[next+r],a-i),b-j)
  }
  // Shade the continuous height field rather than the triangles in the moving
  // camera mesh. The same wrapped texels are used for suspension and lighting.
  const pixelsRG=new Uint8Array(size*size*4)
  const mask=size-1
  const h=(i,j)=>heights[(i&mask)+size*(j&mask)]
  const encode=x=>Math.round(255*T.MathUtils.clamp(x,0,1))
  for(let j=0;j<size;j++) for(let i=0;i<size;i++) {
    const index=(i+j*size)*4
    const dx=(h(i+1,j)-h(i-1,j))/(2*step)
    const dz=(h(i,j+1)-h(i,j-1))/(2*step)
    const center=h(i,j)
    let occlusion=0,horizon=0
    for(let r=2;r<=64;r*=2) {
      const curvature=(h(i-r,j)+h(i+r,j)+h(i,j+r)+h(i,j-r)-4*center)/(r*step)
      occlusion+=Math.max(0,curvature)
      // Direction toward the scene's key light (-.45, .65, -.65).
      const upSun=h(i-Math.round(r*.45/.65),j-r)
      horizon=Math.max(horizon,(upSun-center)/(step*r))
    }
    pixelsRG[index]=encode(.5+dx*.25)
    pixelsRG[index+1]=encode(.5+dz*.25)
    pixelsRG[index+2]=encode(1-Math.min(.5,occlusion*.068))
    pixelsRG[index+3]=encode(1-T.MathUtils.smoothstep(horizon,.91,1.05))
  }
  const lighting=new T.DataTexture(pixelsRG,size,size)
  lighting.wrapS=lighting.wrapT=T.RepeatWrapping
  lighting.magFilter=T.LinearFilter
  lighting.minFilter=T.LinearMipmapLinearFilter
  lighting.generateMipmaps=true
  lighting.needsUpdate=true
  return {texture,sample,lighting}
}

// Ballistic motion in the rover's local metre frame, independent of the
// accelerated geographic traverse. Terrain can push the chassis up, never pull it down.
export function suspension(sample) {
  const state={x:0,y:0,vy:0,pitch:0,roll:0,air:0,contact:true,impact:0}
  function support(x) {
    const a=sample(x+1.88,-1.42), b=sample(x+1.88,1.42)
    const c=sample(x-1.68,-1.42), d=sample(x-1.68,1.42)
    return {floor:(a+b+c+d)/4,pitch:Math.atan((a+b-c-d)/7.12),roll:Math.atan((a+c-b-d)/5.68)}
  }
  function reset(x) {
    const s=support(x)
    Object.assign(state,{x,y:s.floor,vy:0,pitch:s.pitch,roll:s.roll,contact:true,impact:0,air:0})
  }
  function jump() {
    if(!state.contact) return false
    state.vy=Math.max(0,state.vy)+2.4
    state.contact=false
    return true
  }
  function update(to,seconds) {
    if(seconds<=0) return
    const count=Math.ceil(seconds*120),dt=seconds/count,dx=(to-state.x)/count
    for(let i=0;i<count;i++) {
      const s=support(state.x+dx)
      const slopeSpeed=(s.floor-support(state.x).floor)/dt
      const y=state.y+state.vy*dt-.5*gravity*dt*dt
      state.x+=dx
      state.impact*=Math.exp(-dt*7)
      if(y<=s.floor+.00008) {
        if(!state.contact) state.impact=Math.min(1,Math.max(0,slopeSpeed-state.vy)/3)
        state.y=s.floor
        state.vy=slopeSpeed
        state.contact=true
      } else {
        state.y=y
        state.vy-=gravity*dt
        state.contact=false
      }
      state.air=Math.max(0,state.y-s.floor)
      const grounded=state.contact || state.air<.06
      state.pitch=T.MathUtils.damp(state.pitch,grounded?s.pitch:Math.atan2(state.vy,9),grounded?14:3,dt)
      state.roll=T.MathUtils.damp(state.roll,grounded?s.roll:0,grounded?14:2,dt)
    }
  }
  reset(0)
  return {state,reset,update,jump}
}

// Each grain follows a short vacuum trajectory, without atmospheric drag.
export function ejecta(sample) {
  const grains=[],positions=new T.BufferAttribute(new Float32Array(360*3),3)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',positions)
  geometry.setDrawRange(0,0)
  const points=new T.Points(geometry,new T.PointsMaterial({
    color:0xe2dbcf,size:.037,transparent:true,opacity:.68,depthWrite:false
  }))
  points.frustumCulled=false
  function update(state,speed,dt) {
    if(state.contact && dt>0) {
      const count=Math.min(70,Math.round(dt*(Math.abs(speed)*35+state.impact*640)))
      for(let i=0;i<count;i++) {
        const x=state.x+(Math.random()<.5?-1.68:1.88)
        const z=(Math.random()<.5?-1:1)*1.42
        grains.push({x,z,y:sample(x,z)+.08,t:0,vx:-speed*(.15+.4*Math.random()),
          vy:.42+1.22*Math.random(),vz:Math.sign(z)*Math.random()*1.2})
      }
    }
    if(grains.length>360) grains.splice(0,grains.length-360)
    for(let i=grains.length-1;i>=0;i--) {
      const g=grains[i],t=g.t+=dt
      const x=g.x+t*g.vx,z=g.z+t*g.vz,y=g.y+t*g.vy-.5*gravity*t*t
      if(y<sample(x,z)||t>2.2) grains.splice(i,1)
      else {g.px=x-state.x;g.py=y;g.pz=z}
    }
    grains.forEach((g,i)=>positions.setXYZ(i,g.px,g.py,g.pz))
    positions.needsUpdate=true
    geometry.setDrawRange(0,grains.length)
    return grains.length
  }
  return {points,update,clear:()=>{grains.length=0;geometry.setDrawRange(0,0)}}
}
