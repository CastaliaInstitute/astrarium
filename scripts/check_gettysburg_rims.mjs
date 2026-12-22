import assert from 'node:assert/strict'
import * as T from '../parent-pwa/vendor/three.module.js'
import {wagonRim,wheelRadius,roll} from '../parent-pwa/battles/draft.js'
for(const iron of [true,false]){
  const g=wagonRim(iron)
  const {position,normal}=g.attributes
  const corner=k=>new T.Vector3().fromBufferAttribute(position,g.index.getX(k))
  const triangle=new T.Triangle()
  for(let i=0;i<g.index.count;i+=3){
    triangle.set(corner(i),corner(i+1),corner(i+2))
    assert(triangle.getArea()>0)
    const n=triangle.getNormal(new T.Vector3())
    for(let j=i;j<i+3;j++)assert(n.dot(new T.Vector3().fromBufferAttribute(normal,g.index.getX(j)))>.99)
  }
  let radius=0
  for(let i=0;i<position.count;i++)radius=Math.max(radius,Math.hypot(position.getY(i),position.getZ(i)))
  assert(Math.abs(radius-wheelRadius+(iron?0:.014))<1e-6)
}
const slope=(x,z)=>160+.045*x-.07*z
const wheels=[]
for(const dx of [-.86,.86])for(const dz of [-1.03,1.03])wheels.push({dx,dz,parts:new T.Matrix4()})
const rig={x:3,z:4,chassis:new T.Matrix4(),wheels,axles:[new T.Matrix4(),new T.Matrix4()]}
for(const t of [0,6,12,0]){
  roll(rig,t,slope,(part,m)=>part.copy(m))
  const normal=new T.Vector3(0,1,0).transformDirection(rig.chassis)
  assert(normal.angleTo(new T.Vector3(-.045,1,.07))<.001)
  for(const w of wheels){
    const p=new T.Vector3().setFromMatrixPosition(w.parts)
    const axis=new T.Vector3().setFromMatrixColumn(w.parts,0)
    const beam=rig.axles[w.dz<0?0:1]
    assert(p.distanceTo(new T.Vector3(w.dx,0,0).applyMatrix4(beam))<1e-8)
    assert(Math.abs(p.y-wheelRadius*axis.x-slope(p.x+wheelRadius*axis.y,p.z))<1e-6)
  }
}
console.log('Rim faces, rolling radius, wheel contact and chassis grade passed')

// Cross a twisted road crown. The wheel planes must follow the changing
// axle inclination, including where the two ends bank in opposite directions.
const uneven=(x,z)=>156+.042*(x-3)*Math.sin((z-4)*1.2)
let differential=0
for(let frame=0;frame<=288;frame++){
  roll(rig,frame/24,uneven,(part,m)=>part.copy(m))
  differential=Math.max(differential,Math.abs(rig.axles[0].elements[1]-rig.axles[1].elements[1]))
  for(const w of wheels){
    const beam=rig.axles[w.dz<0?0:1]
    const offset=new T.Vector3(w.dx,0,0).applyMatrix4(beam)
    assert(offset.distanceTo(new T.Vector3().setFromMatrixPosition(w.parts))<1e-8)
    const bottom=new T.Vector3(w.dx,-wheelRadius,0).applyMatrix4(beam)
    assert(Math.abs(bottom.y-uneven(bottom.x,bottom.z))<1e-6)
  }
}
assert(differential>.07)
console.log('Independent front and rear axle tilt and rigid hub mounting passed')
