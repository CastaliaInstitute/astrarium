import * as T from './vendor/three.module.js'
import {stoneWetness} from './models/landmarks/atlas-masonry.js'

// Cloud cover, inverse visibility in metres, rainfall, crosswind in m/s.
const skies={
  clear:[0,0,0,0], mist:[.78,1/125,0,1],
  rain:[.91,1/390,.48,2], squall:[1,1/155,1,7]
}
const cycle=['clear','mist','rain','squall','rain','clear']

export function islandWeather(scene,control){
  let elapsed=0, previous=null, drops
  const state=[0,0,0,0], air={}
  control.addEventListener('change',()=>control.blur())

  function shower(dt,eye){
    if(!drops){
      const geometry=new T.BufferGeometry()
      geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(2400*6),3).setUsage(T.DynamicDrawUsage))
      drops=new T.LineSegments(geometry,new T.LineBasicMaterial({
        color:0xc6e4f6,transparent:true,depthWrite:false
      }))
      drops.frustumCulled=false
      scene.add(drops)
      drops.visible=false
    }
    const pos=drops.geometry.attributes.position
    const a=pos.array, wind=state[3]+.65*Math.sin(elapsed*1.7)
    const count=Math.round(2400*state[2])
    const old=drops.visible?drops.geometry.drawRange.count/2:0
    const dx=drops.position.x-eye.x+wind*dt
    const dy=drops.position.y-eye.y-14*dt
    const dz=drops.position.z-eye.z-1.3*dt
    // Wrap camera-relative coordinates so walking through rain leaves it in place.
    for(let i=0;i<count;i++){
      const j=i*6
      const x=i<old?T.MathUtils.euclideanModulo(a[j]+dx+14,28)-14:Math.random()*28-14
      const y=i<old?T.MathUtils.euclideanModulo(a[j+1]+dy+5,19)-5:Math.random()*19-5
      const z=i<old?T.MathUtils.euclideanModulo(a[j+2]+dz+14,28)-14:Math.random()*28-14
      a[j]=x; a[j+1]=y; a[j+2]=z
      a[j+3]=x-wind*.021; a[j+4]=y+.294; a[j+5]=z+.027
    }
    pos.needsUpdate=true
    drops.position.copy(eye)
    drops.geometry.setDrawRange(0,count*2)
    drops.material.opacity=.23+.15*state[2]
    drops.visible=true
  }

  return function update(dt,eye,active,daylight,nearGround=true){
    const mode=active?control.value:null
    const changed=mode!==previous
    if(changed)daylight.refresh()
    previous=mode
    if(!mode){
      if(drops)drops.visible=false
      stoneWetness.value=0
      return null
    }
    elapsed+=dt
    const target=skies[mode] || skies[cycle[Math.floor(elapsed/45)%cycle.length]]
    for(let i=0;i<4;i++){
      state[i]+= (target[i]-state[i])*(changed?1:1-Math.exp(-dt*.28))
    }
    air.cover=state[0]
    air.visibility=1/state[1]
    stoneWetness.value=Math.min(1,state[2]*1.6)
    if(nearGround && state[2]>.01)shower(dt,eye)
    else if(drops)drops.visible=false
    return air
  }
}
