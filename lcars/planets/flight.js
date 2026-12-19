import * as T from '../vendor/three.module.js'
import {solarPlanets,orbitalPosition,auMetres} from '../saucer-flight-scale.js?v=283'

export const order=['earth','mars','venus','mercury','jupiter','saturn','uranus','neptune']
export const titles=['Earth','The Bringer of War','The Bringer of Peace','The Winged Messenger','The Bringer of Jollity','The Bringer of Old Age','The Magician','The Mystic']
const V=(...a)=>new T.Vector3(...a),deg=Math.PI/180
const {lerp,clamp,smoothstep}=T.MathUtils
const geo=(lon,lat)=>V(Math.cos(lon*deg)*Math.cos(lat*deg),Math.sin(lat*deg),-Math.sin(lon*deg)*Math.cos(lat*deg))
const bodies=order.map(id=>solarPlanets.find(p=>p.id===id))
const centers=bodies.map(p=>orbitalPosition(p).multiplyScalar(auMetres/1000))
const haze=[[.37,.65,1,8],[.92,.51,.32,11],[1,.76,.42,24],[0,0,0,0],[.97,.76,.56,60],[.99,.83,.61,70],[.35,.89,.92,48],[.28,.5,1,48]]
const radius=i=>bodies[i].radius/1000
function arc(a,b,u){
  const angle=a.angleTo(b)
  if(angle<.00001)return a
  return a.clone().multiplyScalar(Math.sin((1-u)*angle)).addScaledVector(b,Math.sin(u*angle)).normalize()
}
function sample(path,f){
  const t=clamp(f,0,1)*(path.length-1),i=Math.min(path.length-2,Math.floor(t))
  return path[i].map((a,k)=>lerp(a,path[i+1][k],t-i))
}
function at(p,label,area){
  const [lon,lat,km]=p
  return {up:geo(lon,lat),km,label,area}
}
function join(a,b,u,lift,label){
  const f=smoothstep(u,0,1)
  return {up:arc(a.up,b.up,f),km:lerp(a.km,b.km,f)+lift*Math.sin(Math.PI*f),label,area:f<.5?a.area:b.area}
}
export function makeFlight(mars,suite){
  const cues=suite[0].bars
  function red(t){
    const canyon=f=>at(sample(mars.canyon.path,f),'Valles Marineris · Ius and Melas Chasmata','canyon')
    const volcano=f=>{
      const point=sample(mars.olympus.path,f)
      // Gain enough altitude to see the whole nested caldera in the coda.
      point[2]+=90*smoothstep(f,.805,1)
      return at(point,f<.45?'Olympus Mons · basal escarpment':f<.94?'Olympus Mons · ascending the shield':'Olympus Mons · summit caldera','olympus')
    }
    if(t<cues[25])return join(at([-65,-12,390],'Approach'),canyon(0),t/cues[25],0,'Descending to Valles Marineris')
    if(t<cues[90])return canyon((t-cues[25])/(cues[90]-cues[25]))
    if(t<cues[109])return join(canyon(1),volcano(0),(t-cues[90])/(cues[109]-cues[90]),365,'Tharsis · crossing the plateau')
    if(t<cues[150])return volcano(.45*(t-cues[109])/(cues[150]-cues[109]))
    if(t<cues[193])return volcano(.45+.55*(t-cues[150])/(cues[193]-cues[150]))
    return join(volcano(1),at([-139,21,240],'Departure'),(t-cues[193])/(cues[203]-cues[193]),0,'Olympus Mons · looking back')
  }
  // Follow the MIDI bar clock. Mars enters the canyon on bar 26, crosses
  // Tharsis on 91, starts the circuit on 110 and climbs from bar 151.
  function surface(i,u){
    if(i===1)return red(lerp(cues[15],cues[193],u))
    const gas=i>=4,lat0=[0,0,9,29,-22,12,-8,-27][i]
    const lat=lat0+(gas?17:27)*Math.sin(u*Math.PI*2)+(i===5?13:0)
    const lon=[0,0,65,75,-40,8,116,37][i]+(gas?300:240)*u
    const h=gas?radius(i)*(.004+.018*(1+Math.cos(4*Math.PI*u))):14+190*(1+Math.cos(4*Math.PI*u))
    return at([lon,lat,h],['','','Venus · radar-mapped surface','Mercury · cratered plains','Jupiter · cloud belts','Saturn · cloud tops and rings','Uranus · methane haze','Neptune · upper atmosphere'][i])
  }
  function location(i,t){
    const end=suite[i-1].bars.slice(-1)[0],f=t/end,r=radius(i)
    const start=i===1?cues[15]/end:.14,finish=i===1?cues[193]/end:.86
    if(f>=start&&f<=finish)return surface(i,(f-start)/(finish-start))
    const incoming=f<start,j=incoming?i-1:i+1
    const edge=surface(i,incoming?0:1)
    const p=incoming?1-f/start:(f-finish)/(1-finish)
    const direction=j<order.length?centers[j].clone().sub(centers[i]):V(1,.25,0)
    const far=j<order.length?direction.length()/2:r*3
    const up=arc(edge.up,direction.normalize(),smoothstep(p,0,.7))
    // Approach from the previous orbit along the same line used to leave
    // it. Exponential distance scaling preserves motion at planetary scale.
    let km=p<.70?lerp(edge.km,1.9*r,smoothstep(p,0,.70)):
      2.9*r*Math.pow(far/(2.9*r),smoothstep(p,.70,1))-r
    if(i===1&&incoming&&p<.75){
      const q=smoothstep(p,0,.75)
      km=lerp(edge.km,km,q)
    }
    return {up,km,label:incoming?'Approach · '+bodies[i].name:j===order.length?'Neptune · departure':'Outbound · '+bodies[j].name,area:edge.area}
  }
  return (index,seconds,aspect,lens,yaw=0,pitch=0)=>{
    const i=index+1,duration=suite[index].bars.slice(-1)[0],t=clamp(seconds,0,duration)
    const state=location(i,t),{up,km,area,label}=state,r=radius(i)
    // Hold the route bearing at either end of the pass. A radial approach
    // has no horizontal velocity to determine a heading from.
    const sampleTime=clamp(t,i===1?cues[16]:duration*.14+1,i===1?cues[193]-1:duration*.86-1)
    const windowSec=i===1 ? .9+6*(1-smoothstep(Math.min(Math.abs(t-cues[109]),Math.abs(t-cues[25])),4,16)) : .9
    const ahead=location(i,sampleTime+windowSec),behind=location(i,sampleTime-windowSec)
    const center=location(i,sampleTime).up
    const localEast=V(center.z,0,-center.x).normalize()
    const tangent=ahead.up.clone().sub(behind.up).projectOnPlane(center).normalize()
    const east=V(up.z,0,-up.x).normalize()
    const away=smoothstep(km/r,.29,1.8)
    const heading=east.clone().multiplyScalar(tangent.dot(localEast))
      .addScaledVector(V().crossVectors(up,east),tangent.dot(V().crossVectors(center,localEast))).normalize()
    if(i===1&&area==='olympus'){
      const toward=geo(-133.8,18.65).projectOnPlane(up).normalize()
      heading.lerp(toward,.48*smoothstep(t,cues[109],cues[117])*(1-smoothstep(t,cues[180],cues[192]))).normalize()
    }
    const side=V().crossVectors(heading,up).normalize()
    const summit=i===1?smoothstep(t,cues[173],cues[190])*(1-smoothstep(t,cues[193],cues[197])):0
    const tilt=Math.min(Math.PI/2,.19+Math.acos(1/(1+Math.max(0,km/r)))+.5*away+1.17*summit)
    const look=heading.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(up,-Math.sin(tilt))
    const above=V().crossVectors(side,look).normalize()
    const rotation=new T.Matrix4().makeBasis(side,above,look.clone().negate())
    if(lens==='free')rotation.multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,0,'YXZ')))
    const eye=up.clone().multiplyScalar(r+km)
    const axes=new T.Matrix3().setFromMatrix4(new T.Matrix4().makeBasis(east,V().crossVectors(up,east),up))
    const half=Math.tan(29*deg)
    const rays=new T.Matrix3().setFromMatrix4(rotation.clone().scale(V(half*aspect,half,-1)))
    const near=Math.max(.025,km*.0001)
    const clip=new T.Matrix4().makePerspective(-near*half*aspect,near*half*aspect,near*half,-near*half,near,eye.length()+4*r).multiply(rotation.transpose())
    const terrain=mars[area],bounds=terrain?.bounds||[0,0,1,1],range=terrain?.range||[0,0]
    const light=V().copy(up).multiplyScalar(.68).addScaledVector(east,-.65).add(V(0,.35,0)).normalize()
    const packet=[...clip.elements,...axes.elements,...rays.elements,...eye.toArray(),...light.toArray(),r,Math.min(Math.PI,Math.acos(Math.min(1,r/eye.length()))+.22),
      ...haze[i],bounds[0],bounds[1],bounds[2],-bounds[3],range[0],range[1]-range[0],t,i,area==='canyon'?1:area==='olympus'?2:0]
    return {packet,label,km,u:.5+Math.atan2(-up.z,up.x)/(2*Math.PI),v:.5-Math.asin(up.y)/Math.PI,body:bodies[i],duration,index,t}
  }
}
