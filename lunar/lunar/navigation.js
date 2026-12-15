import * as T from '../vendor/three.module.js'

// Mean Earth / polar axis frame, east positive. All distances are metres.
// LROC coordinates: https://lroc.im-ldi.com/data/support/downloads/2016_LROC_Coordinates_of_Human_Features.pdf
export const R=1737400
// Fit the apparent lunar radius inside both edges with room for the HUD.
export function arrivalAltitude(aspect){
  const halfAngle=Math.atan(Math.tan(Math.PI*48/360)*Math.min(.39,.73*aspect))
  return R/Math.sin(halfAngle)-R
}
export const parking=12
export const driveSpeed=5.5
export const direction=([,,lat,lon])=>new T.Vector3().setFromSphericalCoords(
  1,T.MathUtils.degToRad(90-lat),T.MathUtils.degToRad(lon))
export const separation=(a,b)=>R*Math.atan2(new T.Vector3().crossVectors(a,b).length(),a.dot(b))

export function routeGeometry(from,target){
  const end=direction(target)
  const east=new T.Vector3().crossVectors(new T.Vector3(0,1,0),end).normalize()
  const start=from??end.clone().applyAxisAngle(new T.Vector3().crossVectors(end,east),-240/R)
  const length=separation(start,end)
  const axis=new T.Vector3().crossVectors(start,end)
  if(axis.lengthSq()<1e-22) axis.crossVectors(end,east)
  axis.normalize()
  return {start,end,axis,length,point:metres=>start.clone().applyAxisAngle(axis,metres/R)}
}

// Local tangent coordinates of a mapped object relative to a route origin.
export function offset(point,origin,axis){
  const along=new T.Vector3().crossVectors(axis,origin)
  return [R*Math.atan2(point.dot(along),point.dot(origin)),
          -R*Math.asin(T.MathUtils.clamp(point.dot(axis),-1,1))]
}

// JPL DE440 lunar GM, m³/s². https://ssd.jpl.nasa.gov/sats/phys_par/
export const lunarGM=4.9028e12

// Guided planar flight. Integrate radial and along-track velocity in a
// non-rotating lunar frame. Navigation uses surface arc, not inertial speed.
export function planTrip(length,initial=false,airborne=0,elevation=()=>0) {
  const end=Math.max(0,length-parking)
  const fly=initial || length>2500 || airborne>0
  const flightDistance=fly?Math.max(0,end-55):0
  const walk=end-flightDistance
  const start=elevation(0)+(initial?Math.max(38,airborne):airborne)
  const finish=elevation(flightDistance)
  const top=Math.max(start,finish,initial?start:Math.max(elevation(0),finish)+Math.min(45000,flightDistance*.16))
  // Rest-to-rest vertical burns with a coast at the top. Limit downward
  // acceleration to keep the commanded thrust outward on short legs.
  const climb=2*Math.sqrt((top-start)/1.1)
  const descent=2*Math.sqrt((top-finish)/1.1)
  const speed=Math.min(1450,Math.sqrt(2.8*flightDistance))
  const burn=speed/2.8
  const transit=speed?flightDistance/speed+burn:0
  const lead=initial?0:4
  const duration=fly?Math.max(18,transit+lead+4,climb+descent):0
  const span=duration-lead-4
  const ramp=transit?burn*span/transit:0
  const accel=ramp?flightDistance/(ramp*(span-ramp)):0
  const rollTime=fly?Math.min(5,2*walk/driveSpeed):0
  const driveTime=walk/driveSpeed+rollTime/2
  const events=[lead,lead+ramp,lead+span-ramp,lead+span,climb/2,climb,
    duration-descent,duration-descent/2,duration].sort((a,b)=>a-b)
  let time,x,h,v,w
  function reset(){time=x=v=w=0;h=start}
  reset()
  function thrust(t,r,arcRate,radialRate){
    const a=t<lead || t>=lead+span?0:t<lead+ramp?accel:t<lead+span-ramp?0:-accel
    const b=t<climb/2?1.1:t<climb?-1.1:t<duration-descent?0:t<duration-descent/2?-1.1:1.1
    const omega=arcRate/R
    return {forward:r*a/R+2*radialRate*omega,up:b+lunarGM/(r*r)-r*omega*omega}
  }
  function sample(t) {
    if(t>=duration){
      const groundTime=t-duration
      const rolling=groundTime<rollTime?groundTime*groundTime/(2*rollTime):groundTime-rollTime/2
      return {distance:Math.min(end,flightDistance+rolling*driveSpeed),flight:null}
    }
    if(t<time) reset()
    while(time<t){
      const next=Math.min(t,time+1/30,events.find(e=>e>time)??t)
      const dt=next-time,r=R+h,omega=v/R
      const force=thrust(time,r,v,w)
      const dv=(force.forward-2*w*omega)*R/r*dt
      const dw=(force.up-lunarGM/(r*r)+r*omega*omega)*dt
      x+=(v+dv/2)*dt
      h+=(w+dw/2)*dt
      v+=dv
      w+=dw
      time=next
    }
    const distance=T.MathUtils.clamp(x,0,flightDistance)
    const height=Math.max(0,h-elevation(distance))
    const {forward,up}=thrust(t,R+h,v,w)
    const magnitude=Math.hypot(forward,up)
    const left=duration-t
    return {distance,flight:{
      t,height,elevation:h,velocity:v*(R+h)/R,verticalSpeed:w,forward,up,
      extension:Math.max(initial?0:1-T.MathUtils.smoothstep(t,1,5),1-T.MathUtils.smoothstep(left,1,4)),
      pitch:0,roll:0,vector:-Math.atan2(forward,up),
      lift:Math.max(0,up)/Math.max(.001,magnitude),power:Math.min(1,magnitude/4),
      phase:left<=1?'Landing':left<=4?'Deploying wheels':t>=lead+span-ramp?'Braking burn':w>.1?'Ascent':w<-.1?'Descent':'Powered transfer'
    }}
  }
  return {end,flightDistance,duration,total:duration+driveTime,sample}
}

// Change the playback clock only. A quintic ease keeps both ends at 1x
// with zero rate change at the handoff to the real-time wheel simulation.
export function fastFlight(plan){
  const seconds=plan.duration
  if(!seconds) return plan
  // Reserve the final four seconds for visible wheel deployment at 1x.
  const duration=Math.max(10,6+1.2*Math.log2(seconds/18))
  const cruise=duration-4
  const extra=seconds-duration
  function sample(t){
    if(t>=duration) return plan.sample(seconds+(t-duration))
    const u=Math.min(1,t/cruise)
    const progress=u**3*(10+u*(-15+6*u))
    const state=plan.sample(t+extra*progress)
    state.flight.rate=1+extra/cruise*30*u*u*(1-u)**2
    state.flight.landingView=1-T.MathUtils.smoothstep(duration-t,4,6)
    return state
  }
  return {...plan,duration,total:duration+(plan.total-seconds),sample}
}
