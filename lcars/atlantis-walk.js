import * as T from './vendor/three.module.js'
import {streetHeight} from './models/landmarks/castalia-streets.js'
import {cityLevel} from './models/landmarks/great-meteor.js'
import {districts,installCouncil} from './castalia-polis.js'

export function cityWalk({go,leave}){
  const held=new Map(), position=new T.Vector3()
  const select=document.querySelector('#cityPlace')
  const keys={KeyW:'ahead',KeyS:'reverse',KeyA:'left',KeyD:'right',
    ArrowUp:'ahead',ArrowDown:'reverse',ArrowLeft:'left',ArrowRight:'right',ShiftLeft:'fast',ShiftRight:'fast'}
  let active=false
  districts.forEach(([name],i)=>select.add(new Option(name,''+i)))
  function visit(i){
    // Arrive on a pedestrian avenue facing in toward the spring.
    const a=i*Math.PI/3,r=[309,265,218,173,134,52][i]
    position.set(Math.sin(a)*r,0,Math.cos(a)*r)
    select.value=String(i)
    active=true
    go(a)
  }
  installCouncil(visit)
  select.onchange=()=>{
    if(Number(select.value)<0){
      active=false
      held.clear()
      leave(select.value)
    }else visit(Number(select.value))
  }
  function key(e){
    if(e.type==='keyup'){held.delete(e.code);return}
    if(!active || document.querySelector('dialog[open],.ship-display[open]'))return
    if(e.key==='Escape'){leave('-1');return}
    if(!keys[e.code]||e.target.matches('select,input,textarea'))return
    e.preventDefault()
    e.stopImmediatePropagation()
    held.set(e.code,keys[e.code])
  }
  window.addEventListener('keydown',key,true)
  window.addEventListener('keyup',e=>held.delete(e.code),true)
  window.addEventListener('blur',()=>held.clear())
  for(const button of document.querySelectorAll('[data-step]')){
    button.onpointerdown=e=>{
      button.setPointerCapture(e.pointerId)
      held.set(e.pointerId,button.dataset.step)
    }
    button.onlostpointercapture=button.onpointerup=button.onpointercancel=e=>held.delete(e.pointerId)
  }
  select.addEventListener('change',()=>select.blur())
  document.querySelector('#cityCouncil').onclick=()=>{
    held.clear()
    document.querySelector('#polis').showModal()
  }
  return {
    get active(){return active},
    visit,
    stop(){held.clear();active=false},
    update(camera,model,yaw,pitch,dt){
      const pressed=new Set(held.values())
      const input=(a,b)=>Number(pressed.has(a))-Number(pressed.has(b))
      const f=input('ahead','reverse'),s=input('right','left')
      const d=(pressed.has('fast')?10:4)*dt/Math.max(1,Math.hypot(f,s))
      const dx=(s*Math.cos(yaw)-f*Math.sin(yaw))*d,dz=(-f*Math.cos(yaw)-s*Math.sin(yaw))*d
      if(streetHeight(position.x+dx,position.z)!=null)position.x+=dx
      if(streetHeight(position.x,position.z+dz)!=null)position.z+=dz
      position.y=cityLevel+streetHeight(position.x,position.z)+1.68
      camera.position.copy(position).applyQuaternion(model.quaternion).add(model.position)
      camera.rotation.set(pitch,yaw,0,'YXZ')
    }
  }
}
