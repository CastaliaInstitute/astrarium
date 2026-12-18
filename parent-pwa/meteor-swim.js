import * as T from './vendor/three.module.js'

// The ship remains at the surface. Positions are metres in its local Earth frame.
export function createSwim(scene,floor,sea,exit){
  const panel=document.querySelector('#swimPanel')
  const readout=document.querySelector('#swimDepth')
  const held=new Map(), origin=new T.Vector3(), eye=new T.Vector3()
  const velocity=new T.Vector3(), forward=new T.Vector3(), right=new T.Vector3()
  const group=new T.Group()
  group.visible=false
  scene.add(group)
  let detail, particles, lamp, lastX,lastZ
  const codes={KeyW:'forward',KeyS:'back',KeyA:'left',KeyD:'right',
    ArrowUp:'forward',ArrowDown:'back',ArrowLeft:'left',ArrowRight:'right',
    KeyQ:'down',KeyE:'up',ShiftLeft:'fast',ShiftRight:'fast'}
  function key(event){
    if(!group.visible)return
    if(event.code==='Escape'){event.preventDefault();exit();return}
    const move=codes[event.code]
    if(!move)return
    event.preventDefault()
    event.stopImmediatePropagation()
    if(event.type==='keydown')held.set(event.code,move)
    else held.delete(event.code)
  }
  window.addEventListener('keydown',key,true)
  window.addEventListener('keyup',key,true)
  window.addEventListener('blur',()=>held.clear())
  for(const b of panel.querySelectorAll('[data-swim]')){
    b.onpointerdown=e=>{
      b.setPointerCapture(e.pointerId)
      held.set(e.pointerId,b.dataset.swim)
    }
    b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>held.delete(e.pointerId)
  }
  function reset(){
    held.clear()
    velocity.setScalar(0)
    eye.copy(origin)
    eye.z+=11
    eye.y=floor(eye.x,eye.z)+4.5
    lastX=lastZ=Infinity
  }
  // Decorative detail below the bathymetric grid's resolution.
  function prepare(){
    lamp=new T.SpotLight(0xc0f6ff,550,42,.72,.7,1.6)
    group.add(lamp,lamp.target)
    detail=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({roughness:1}),900)
    detail.frustumCulled=false
    group.add(detail)
    const points=new T.BufferGeometry()
    points.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:6000},()=>Math.random()*32-16),3))
    particles=new T.Points(points,new T.PointsMaterial({size:.026,color:0xb2dfe6,transparent:true,opacity:.45,depthWrite:false}))
    group.add(particles)
  }
  function rocks(){
    const x=Math.round(eye.x/4),z=Math.round(eye.z/4)
    if(x===lastX && z===lastZ)return
    lastX=x;lastZ=z
    const transform=new T.Object3D(),color=new T.Color()
    for(let i=0;i<detail.count;i++){
      const a=x+i%30-15,b=z+Math.floor(i/30)-15
      let seed=Math.imul(a,73856093)^Math.imul(b,19349663)
      const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
      const px=4*(a+random()),pz=4*(b+random()),r=.08+random()**3*1.1
      transform.position.set(px,floor(px,pz)-.07,pz)
      transform.scale.set(r,.64*r,r*(.6+random()))
      transform.rotation.set(random()*.4,random()*6,random()*.35)
      transform.updateMatrix()
      detail.setMatrixAt(i,transform.matrix)
      detail.setColorAt(i,color.setHSL(.48+random()*.12,.2,.16+random()*.22))
    }
    detail.instanceMatrix.needsUpdate=detail.instanceColor.needsUpdate=true
  }
  return {
    get active(){return group.visible},
    start(point){
      if(!detail)prepare()
      origin.copy(point)
      reset()
      group.visible=true
      panel.hidden=false
    },
    stop(){
      group.visible=false
      panel.hidden=true
      held.clear()
    },
    reset,
    update(dt,camera,yaw,pitch){
      const pressed=new Set(held.values())
      const axis=(a,b)=>Number(pressed.has(a))-Number(pressed.has(b))
      forward.set(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))
      right.set(Math.cos(yaw),0,-Math.sin(yaw))
      const move=forward.clone().multiplyScalar(axis('forward','back')).addScaledVector(right,axis('right','left'))
      move.y+=axis('up','down')
      move.normalize().multiplyScalar(pressed.has('fast')?12:2.8)
      velocity.lerp(move,1-Math.exp(-5*dt))
      eye.addScaledVector(velocity,dt)
      eye.x=T.MathUtils.clamp(eye.x,origin.x-26000,origin.x+26000)
      eye.z=T.MathUtils.clamp(eye.z,origin.z-45000,origin.z+45000)
      const bed=floor(eye.x,eye.z), surface=sea(eye.x,eye.z)
      eye.y=T.MathUtils.clamp(eye.y,bed+1.6,surface-1)
      camera.position.copy(eye)
      camera.lookAt(lamp.target.position.copy(eye).addScaledVector(forward,12))
      lamp.position.copy(eye)
      particles.position.set(Math.round(eye.x/8)*8,Math.round(eye.y/8)*8,Math.round(eye.z/8)*8)
      rocks()
      readout.textContent='Depth '+(surface-eye.y).toFixed(1)+' m · Above floor '+(eye.y-bed).toFixed(1)+' m'
    }
  }
}
