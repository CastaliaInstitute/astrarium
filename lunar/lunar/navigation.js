import * as T from '../vendor/three.module.js'

// Mean Earth / polar axis frame, east positive. All distances are metres.
// LROC coordinates: https://lroc.im-ldi.com/data/support/downloads/2016_LROC_Coordinates_of_Human_Features.pdf
export const R=1737400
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

// Illustrative powered flight, not an orbital solution. A real-time trapezoidal
// speed profile integrates to the full arc. Short legs are ground traverses.
export function planTrip(length,initial=false,airborne=0) {
  const end=Math.max(0,length-parking)
  const fly=initial || length>2500 || airborne>0
  const flightDistance=fly?Math.max(0,end-55):0
  const walk=end-flightDistance
  const speed=Math.min(1500,Math.sqrt(3*flightDistance))
  const ramp=speed/3
  const cruise=speed?Math.max(0,flightDistance/speed-ramp):0
  const duration=fly?Math.max(18,2*ramp+cruise):0
  const driveTime=walk/driveSpeed
  const peak=Math.max(airborne,initial?38:Math.min(80000,Math.max(25,flightDistance*.13)))
  function sample(t) {
    if(t>=duration) return {distance:Math.min(end,flightDistance+(t-duration)*driveSpeed),flight:null}
    const left=duration-t
    const speedTime=Math.max(0,2*ramp+cruise)
    const u=speedTime*t/duration
    const distance=u<ramp ? 1.5*u*u : u<ramp+cruise ?
      speed*(u-ramp/2) : flightDistance-1.5*(speedTime-u)**2
    const up=T.MathUtils.smoothstep(t,0,duration*.33)
    const down=T.MathUtils.smoothstep(left,0,initial ? duration : duration*.33)
    const height=(initial?peak:T.MathUtils.lerp(airborne,peak,up))*down
    const takingOff=!initial && t<ramp
    const braking=left<=ramp
    const gear=initial ? 0 : 1-T.MathUtils.smoothstep(t,1,5)
    return {distance,flight:{
      t,height,extension:Math.max(gear,1-T.MathUtils.smoothstep(left,2,6)),
      pitch:(braking?.12:takingOff?-.08:0)*Math.min(1,left/5,t/5),
      roll:0,vector:braking?.46*Math.min(1,left/5):-1.33*Math.min(1,t/6),
      lift:Math.max(1-up,1-down),power:.9*Math.min(1,left/.45),
      phase:left<6?'Landing':braking?'Braking burn':takingOff?'Ascent':'Powered transfer'
    }}
  }
  return {end,flightDistance,duration,total:duration+driveTime,sample}
}
