import * as T from '../vendor/three.module.js'
import {grids} from './site-grids.js'

export const gravity=1.62
const radius=1737.4, width=1024, rows=384, spacing=.25, crossKm=.5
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
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d')
  ctx.drawImage(image,0,0)
  const rgba=ctx.getImageData(0,0,w,h).data
  const global=new Uint8Array((w+1)*h)
  for(let j=0;j<h;j++) {
    for(let i=0;i<w;i++) global[j*(w+1)+i]=rgba[(j*w+i)*4]
    global[j*(w+1)+w]=global[j*(w+1)]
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
  return {height,patches}
}

// Preserve a slow local traverse at each endpoint and compress the intervening
// distance in tour mode. The HUD and the sampled centreline use this same curve.
export function traverseFraction(u,km,span) {
  const edge=Math.min(.22,10/span)
  const linear=Math.min(1,span*crossKm/Math.max(.001,km))
  return mix(smooth(u,edge,1-edge),u,linear)
}

export function regolith(survey) {
  const count=width*rows
  const pixels=new Uint16Array(count)
  const heights=new Float32Array(count)
  const lightingData=new Uint8Array(count*4)
  const texture=new T.DataTexture(pixels,width,rows,T.RedFormat,T.HalfFloatType)
  const lighting=new T.DataTexture(lightingData,width,rows)
  const vectors=new Float32Array(width*4)
  const directionMap=new T.DataTexture(vectors,width,1,T.RGBAFormat,T.FloatType)
  for(const t of [texture,lighting]) {
    t.magFilter=T.LinearFilter
    t.minFilter=T.LinearFilter
  }
  lighting.minFilter=T.LinearMipmapLinearFilter
  lighting.generateMipmaps=true
  const origin=new T.Vector2(-64,-rows*spacing/2)
  function sample(x,z) {
    return bilinear(heights,width,clamp((x-origin.x)/spacing,0,width-1.0001),
      clamp((z-origin.y)/spacing,0,rows-1.0001))
  }
  function build(start,axis,angle,begin,end,approach,name) {
    if(!survey) throw Error('Lunar elevation data required')
    origin.x=begin-64
    const span=end-begin, km=approach ? 22 : angle*radius
    const center=new T.Vector3()
    const away=axis.clone().negate()
    const raw=new Float32Array(count)
    for(let i=0;i<width;i++) {
      const u=(i*spacing-64)/span
      const along=traverseFraction(u,km,span)
      const a=angle+(along-1)*km/radius
      center.copy(start).applyAxisAngle(axis,a)
      center.toArray(vectors,i*4)
      // Widen the cross-track view during long time-compressed transits.
      // Retain the common local scale inside each approach and parking area.
      const scale=crossKm+Math.max(0,km/span-crossKm)*smooth(Math.min(u,1-u),.16,.47)
      vectors[4*i+3]=scale
      // Limit the high-resolution search to nearby survey squares.
      const near=survey.patches.filter(p=>p.ca*(center.x*p.sb+center.z*p.cb)+p.sa*center.y>.99955)
      near.sort((a,b)=>Number(b.name===name)-Number(a.name===name))
      for(let j=0;j<rows;j++){
        const d=(j-rows/2)*spacing*scale/radius
        const r=1/Math.sqrt(1+d*d)
        const metres=survey.height((center.x+away.x*d)*r,(center.y+away.y*d)*r,(center.z+away.z*d)*r,near)
        raw[j*width+i]=metres/500
      }
    }
    // Anti-alias compressed stretches of the route before sampling the wheels.
    const filtered=new Float32Array(count)
    for(let i=0;i<width;i++) {
      const band=Math.min(9,Math.floor(vectors[4*i+3]*.35))
      for(let j=0;j<rows;j++){
        let total=0
        for(let k=-band;k<=band;k++) total+=(band+1-Math.abs(k))*raw[clamp(j+k,0,rows-1)*width+i]
        filtered[j*width+i]=total/((band+1)**2)
      }
    }
    const encode=x=>Math.round(255*clamp(x,0,1))
    const h=(i,j)=>heights[clamp(i,0,width-1)+width*clamp(j,0,rows-1)]
    for(let j=0;j<rows;j++) for(let i=0;i<width;i++){
      const index=i+j*width
      const u=(i*spacing-64)/span
      const compression=km*(traverseFraction(u+.01,km,span)-traverseFraction(u-.01,km,span))/(.02*span)
      const band=Math.min(16,Math.floor(compression*.8))
      let total=0,weights=0
      for(let k=-band;k<=band;k++){
        const weight=band+1-Math.abs(k)
        total+=weight*filtered[j*width+clamp(i+k,0,width-1)]
        weights+=weight
      }
      pixels[index]=T.DataUtils.toHalfFloat(total/weights)
      heights[index]=T.DataUtils.fromHalfFloat(pixels[index])
    }
    for(let j=0;j<rows;j++) for(let i=0;i<width;i++){
      const index=(i+j*width)*4
      const dx=(h(i+1,j)-h(i-1,j))/(2*spacing)
      const dz=(h(i,j+1)-h(i,j-1))/(2*spacing)
      const y=h(i,j)
      let occlusion=0,horizon=0
      for(let r=2;r<=64;r*=2){
        const curvature=(h(i-r,j)+h(i+r,j)+h(i,j+r)+h(i,j-r)-4*y)/(r*spacing)
        occlusion+=Math.max(0,curvature)
        horizon=Math.max(horizon,(h(i-Math.round(r*.45/.65),j-r)-y)/(spacing*r))
      }
      lightingData[index]=encode(.5+dx*.25)
      lightingData[index+1]=encode(.5+dz*.25)
      lightingData[index+2]=encode(1-Math.min(.5,occlusion*.068))
      lightingData[index+3]=encode(1-smooth(horizon,.91,1.05))
    }
    texture.needsUpdate=lighting.needsUpdate=directionMap.needsUpdate=true
  }
  return {texture,lighting,directionMap,origin,sample,build}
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
