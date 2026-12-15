import * as T from '../vendor/three.module.js'
import {R} from './navigation.js?v=416'
import {grids} from './site-grids.js?v=416'

export const gravity=1.62
const radius=R/1000
const clamp=T.MathUtils.clamp
const mix=T.MathUtils.lerp
const smooth=T.MathUtils.smoothstep

function bilinear(pixels,w,x,z,base=0) {
  const i=Math.floor(x),j=Math.floor(z)
  const a=base+j*w+i,b=a+w
  return mix(mix(pixels[a],pixels[a+1],x-i),mix(pixels[b],pixels[b+1],x-i),z-j)
}

// Global LRO grid plus local tangent planes sampled from LOLA and SLDEM2015.
// Coordinates use the lunar mean-Earth frame, east longitude positive.
export function elevationSource(image,samples) {
  const {width:w,height:h}=image
  const canvas=document.createElement('canvas')
  // Bound the temporary RGBA buffers even on phones with small canvas budgets.
  const rows=64
  canvas.width=w;canvas.height=rows
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  if(!ctx) throw Error('Elevation canvas unavailable')
  const global=new Uint8Array((w+1)*h)
  for(let y=0;y<h;y+=rows){
    const size=Math.min(rows,h-y)
    ctx.drawImage(image,0,y,w,size,0,0,w,size)
    const rgba=ctx.getImageData(0,0,w,size).data
    for(let j=0;j<size;j++){
      const row=(y+j)*(w+1)
      for(let i=0;i<w;i++) global[row+i]=rgba[(j*w+i)*4]
      global[row+w]=global[row]
    }
  }
  canvas.width=canvas.height=1
  return createSurvey(global,w,h,samples)
}

export function createSurvey(global,w,h,samples) {
  const patches=Object.entries(grids).map(([name,[lat,lon,base,n]])=>{
    const a=lat*Math.PI/180,b=lon*Math.PI/180
    return {name,base,n,sa:Math.sin(a),ca:Math.cos(a),sb:Math.sin(b),cb:Math.cos(b)}
  })
  function height(x,y,z,near) {
    let high=0,blend=0
    for(const p of near) {
      const meridian=x*p.sb+z*p.cb
      const forward=p.ca*meridian+p.sa*y
      if(forward<.99988) continue
      const east=(x*p.cb-z*p.sb)*radius/forward
      const south=(p.sa*meridian-p.ca*y)*radius/forward
      const edge=Math.max(Math.abs(east),Math.abs(south))
      if(edge>=15.5) continue
      high=bilinear(samples,p.n,p.n*(.5+east/32),p.n*(.5+south/32),p.base)
      blend=1-smooth(edge,10,15.5)
      if(blend===1) return high
      break
    }
    const u=(.5+Math.atan2(x,z)/(2*Math.PI))*w-.5
    const v=clamp((.5-Math.asin(clamp(y,-1,1))/Math.PI)*h-.5,0,h-1.00001)
    return mix(bilinear(global,w+1,u<0?u+w:u,v)*22000/255-11000,high,blend)
  }
  return {height,patches,samples,global,width:w,rows:h}
}

// Native landing grids, with identical east/south projection for the tyres and GPU.
// Heights and horizontal positions use metres. Subtract a local vertical datum for
// half-float precision without changing vertical relief.
export function regolith(survey) {
  const texture=new T.DataTexture(new Uint16Array(512*512),512,512,T.RedFormat,T.HalfFloatType)
  texture.magFilter=texture.minFilter=T.LinearFilter
  const shader={
    relief:{value:texture},datum:{value:0},nativeSize:{value:256},
    localEast:{value:new T.Vector3()},localSouth:{value:new T.Vector3()},localUp:{value:new T.Vector3()},
    gridCenter:{value:0},gridEnabled:{value:0}
  }
  const along=new T.Vector3(),across=new T.Vector3()
  let patch,origin
  function build(center,axis,name){
    patch=survey.patches.find(p=>p.name===name)
    origin=center
    along.crossVectors(axis,center)
    across.copy(axis).negate()
    const {sa,ca,sb,cb,n,base}=patch
    shader.localEast.value.set(cb,0,-sb)
    shader.localSouth.value.set(sa*sb,-ca,sa*cb)
    shader.localUp.value.set(ca*sb,sa,ca*cb)
    const datum=survey.samples[base+n*(n+1)/2]
    shader.datum.value=datum
    shader.nativeSize.value=n
    shader.gridEnabled.value=1
    for(let j=0;j<n;j++) for(let i=0;i<n;i++){
      texture.image.data[j*512+i]=T.DataUtils.toHalfFloat(survey.samples[base+j*n+i]-datum)
    }
    texture.needsUpdate=true
  }
  const point=new T.Vector3()
  function sample(x,z){
    if(!patch) return 0
    point.copy(origin).addScaledVector(along,x/R).addScaledVector(across,z/R)
    const {n,base}=patch
    const k=R/(32000*point.dot(shader.localUp.value))
    const u=clamp(n*(.5+k*point.dot(shader.localEast.value)),0,n-1.000001)
    const v=clamp(n*(.5+k*point.dot(shader.localSouth.value)),0,n-1.000001)
    return bilinear(survey.samples,n,u,v,base)-shader.datum.value
  }
  return {shader,sample,build}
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
        state.vy=clamp(slopeSpeed,-2.6,2.6)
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
