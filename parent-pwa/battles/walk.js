import {copse} from './parcels.js'
import {depotObstacles} from './depot.js'
import {outcrops} from './summit.js'
import {mcHouse,mcBarn} from './mcclean.js'
import {brian,brianBarn,brianShed,yardTrees,groveTrees} from './brian.js'
import {streetPlan} from './town.js'
import {barn} from './leister.js'

// Exterior footprints in the same local metre frames as the building meshes.
export function buildings(stops,hillObstacles=[]){
  const boxes=[]
  function add(stop,x,z,w,d,yaw=0){
    boxes.push({x:stops[stop].x+x,z:stops[stop].z+z,w:w/2+.32,d:d/2+.32,yaw,c:Math.cos(yaw),s:Math.sin(yaw)})
  }
  for(const lot of [mcHouse,mcBarn])add(0,lot.x,lot.z,lot.w,lot.d,lot.yaw)
  add(3,0,0,7.57,4.78)
  add(3,0,3.23,7.57,1.85)
  add(3,barn.x,barn.z,barn.width,barn.length)
  for(const lot of [brian,brianBarn,brianShed])add(3,lot.x,lot.z,lot.width,lot.depth)
  for(const {x,z,w,d,side} of streetPlan()){
    const sideways=side==='east'||side==='west'
    add(4,x,z,sideways?d:w,sideways?w:d)
  }
  const platform=depotObstacles()
  const trunks=[...groveTrees,...yardTrees].map(t=>({x:stops[3].x+t.x,z:stops[3].z+t.z,r2:(t.w*.54+.32)**2}))
  const rocks=stops[6]?outcrops.map(([x,z,w,,d])=>({x:x+stops[6].x,z:z+stops[6].z,w:w*.5+.2,d:d*.5+.2})):[]
  for(const [north,east] of copse.trees)
    trunks.push({x:stops[2].x+east,z:stops[2].z-north,r2:.43**2})
  for(const [north,east,width,,depth,yaw] of copse.ledges){
    const c=Math.cos(yaw),s=Math.sin(yaw)
    rocks.push({x:stops[2].x+east,z:stops[2].z-north,
      w:.5*Math.hypot(depth*c,width*s)+.27,d:.5*Math.hypot(width*c,depth*s)+.27})
  }
  // Convert the east-facing local frame into map metres. Leave room
  // for a walking visitor beside the same rocks used by the animation.
  for(const [x,z,w,d] of hillObstacles)
    rocks.push({x:stops[1].x-z,z:stops[1].z+x,w:d-.18,d:w-.18})
  const blocked=(x,z)=>platform.some(p=>Math.abs(x-stops[4].x-p.x)<p.w/2+.29 && Math.abs(z-stops[4].z-p.z)<p.d/2+.29) ||
    rocks.some(r=>((x-r.x)/r.w)**2+((z-r.z)/r.d)**2<1) || trunks.some(t=>(t.x-x)**2+(t.z-z)**2<t.r2) ||
    boxes.some(b=>Math.abs((x-b.x)*b.c-(z-b.z)*b.s)<b.w &&
      Math.abs((x-b.x)*b.s+(z-b.z)*b.c)<b.d)
  return {boxes,blocked}
}

// The walk clock is independent of scene playback. A tap always moves a
// short distance. Holding a control continues at a frame-independent pace.
export function walkControls(canvas,active,advance){
  const pressed=new Map()
  let previous=0
  function press(id,key){
    if(pressed.has(id))return
    const now=performance.now()
    if(!pressed.size)previous=now
    pressed.set(id,{key,start:now})
  }
  function release(id){
    const state=pressed.get(id)
    if(state && active() && !state.moved){
      const k=state.key
      advance(Number(k==='w')-Number(k==='s'),Number(k==='d')-Number(k==='a'),.28)
    }
    pressed.delete(id)
  }
  const clear=()=>pressed.clear()
  canvas.addEventListener('keydown',e=>{
    const key=e.key.toLowerCase()
    if(!active() || !['w','a','s','d'].includes(key))return
    e.preventDefault()
    if(!e.repeat)press(key,key)
  })
  canvas.addEventListener('keyup',e=>release(e.key.toLowerCase()))
  // A pointer press on a travel button transfers focus from the canvas.
  // Release keyboard input without cancelling that new pointer.
  canvas.addEventListener('blur',()=>{
    for(const id of pressed.keys()) if(typeof id==='string') pressed.delete(id)
  })
  window.addEventListener('blur',clear)
  document.addEventListener('visibilitychange',clear)
  for(const [name,key] of [['forward','w'],['back','s']]){
    const button=document.getElementById(name)
    button.onpointerdown=e=>{
      if(!active() || e.button!==0)return
      button.setPointerCapture(e.pointerId)
      press(e.pointerId,key)
    }
    button.onpointerup=e=>release(e.pointerId)
    button.onlostpointercapture=button.onpointercancel=e=>pressed.delete(e.pointerId)
  }
  function tick(now){
    if(!pressed.size)return
    if(!active() || document.hidden || document.querySelector('dialog[open]'))return clear()
    let f=0,r=0
    for(const state of pressed.values()){
      if(now-state.start<120)continue
      state.moved=true
      f+=Number(state.key==='w')-Number(state.key==='s')
      r+=Number(state.key==='d')-Number(state.key==='a')
    }
    const dt=Math.min(.12,Math.max(0,(now-previous)/1000))
    previous=now
    if(f||r)advance(f,r,1.55*dt/Math.hypot(f,r))
  }
  return {tick,clear}
}

// Coordinates are in the viewer's local metre grid. Keep the saved bearing
// independent of whole revolutions and reject incomplete or obstructed poses.
export function walkString(x,z,yaw,pitch){
  return [x.toFixed(5),z.toFixed(5),Math.atan2(Math.sin(yaw),Math.cos(yaw)).toFixed(7),pitch.toFixed(7)].join(',')
}
export function readWalk(value,blocked){
  if(!value || value.length>96)return null
  const parts=value.split(',')
  if(parts.length!==4 || parts.some(s=>!/^[-+]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(s)))return null
  const [x,z,yaw,pitch]=parts.map(Number)
  if(Math.abs(x)>2950 || Math.abs(z)>3850 || Math.abs(yaw)>3.141593 ||
     Math.abs(pitch)>1.43 || blocked(x,z))return null
  return {x,z,yaw,pitch}
}

// An orbit stores a target and camera distance. Targets can be inside
// a building, unlike the observer position used for a walking bookmark.
export function orbitString(x,z,yaw,pitch,radius,eyeHeight){
  return [walkString(x,z,yaw,pitch),radius.toFixed(5),eyeHeight.toFixed(5)].join(',')
}
export function readOrbit(value,minRadius=.86){
  if(!value || value.length>136)return null
  const fields=value.split(',')
  if(fields.length!==6 || fields.some(v=>!/^[-+]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(v)))return null
  const [x,z,yaw,pitch,radius,eyeHeight]=fields.map(Number)
  if(Math.abs(x)>2950 || Math.abs(z)>3850 || Math.abs(yaw)>3.141593 ||
     pitch<0 || pitch>1.570797 || radius<minRadius || radius>3000 || eyeHeight<0 || eyeHeight>100)return null
  return {x,z,yaw,pitch,radius,eyeHeight}
}

// A north-up target may be over a roof. Keep its map scale separate
// from walking coordinates and from free camera yaw and tilt.
export function readPin(value){
  if(!value || value.length>80)return null
  const fields=value.split(',')
  if(fields.length!==3 || fields.some(v=>!/^[-+]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(v)))return null
  const [x,z,radius]=fields.map(Number)
  if(Math.abs(x)>2950 || Math.abs(z)>3850 || radius<24 || radius>600)return null
  return {x,z,radius}
}

// Approach an occupied map target from the closest clear ground.
export function walkStart(x,z,blocked){
  if(!blocked(x,z))return {x,z,yaw:0}
  const clear=(a,b)=>Math.abs(a)<=2950 && Math.abs(b)<=3850 && !blocked(a,b)
  let fallback=null
  for(let r=.5;r<=22;r+=.5){
    const samples=Math.ceil(Math.PI*4*r)
    for(let i=0;i<samples;i++){
      const yaw=i*2*Math.PI/samples
      const dx=Math.sin(yaw),dz=Math.cos(yaw)
      const a=x+r*dx,b=z+r*dz
      if(!clear(a,b))continue
      fallback??={x:a,z:b,yaw}
      // Look back toward the pin with enough room to see the facade.
      // Avoid stepping across a second footprint in a narrow street.
      let distance=0
      while(distance<3.5 && clear(a+(distance+.5)*dx,b+(distance+.5)*dz))distance+=.5
      if(distance===3.5)return {x:a+dx*distance,z:b+dz*distance,yaw}
    }
    if(fallback)return fallback
  }
  return null
}
