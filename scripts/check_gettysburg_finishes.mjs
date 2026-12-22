import assert from 'node:assert/strict'
import * as T from '../parent-pwa/vendor/three.module.js'
import {slungArm,rifleSling,fieldCoat,shoulderArm,carryFit} from '../parent-pwa/battles/people.js'

// Material coordinates must be continuous in both carry poses and the
// studio. No triangle should interpolate between leather, wood and metal.
const held=slungArm(true,true),slung=slungArm(true,false)
assert.equal(held.userData.slingStart,slung.userData.slingStart)
const v=new T.Vector3(),w=new T.Vector3()
for(const model of [held,slung]){
  const {position,armPoint,normal}=model.attributes
  assert.equal(armPoint.count,position.count)
  assert(normal.array.every(Number.isFinite))
  const surfaces=new Set()
  for(let i=0;i<model.index.count;i+=3){
    const ids=model.index.array.subarray(i,i+3)
    const kind=armPoint.getW(ids[0])
    assert(ids.every(j=>armPoint.getW(j)===kind))
    surfaces.add(kind)
  }
  assert.deepEqual(surfaces,new Set([1,2,3]))
  for(let i=0;i<model.userData.slingStart;i++){
    v.fromBufferAttribute(position,i)
    if(model===slung)v.set(v.z+.183+.121*(v.y-1.4),v.y-1.2,.235-v.x)
    assert(v.distanceTo(w.fromBufferAttribute(held.attributes.armPoint,i))<1e-6)
    assert(v.distanceTo(w.fromBufferAttribute(armPoint,i))<1e-6)
  }
}
for(const carried of [true,false]){
  const {position,normal}=rifleSling(true,carried).attributes
  for(let i=0;i<position.count;i+=9){
    for(const a of [normal,position])
      assert(v.fromBufferAttribute(a,i).distanceTo(w.fromBufferAttribute(a,i+8))<1e-6)
    const diameter=j=>v.fromBufferAttribute(position,i+j).distanceTo(w.fromBufferAttribute(position,i+j+4))
    assert(Math.abs(diameter(0)-.028)<1e-6 && Math.abs(diameter(2)-.006)<1e-6)
    for(let j=0;j<8;j++){
      v.fromBufferAttribute(position,i+j).sub(w.fromBufferAttribute(position,i+(j+4)%8))
      assert(v.dot(w.fromBufferAttribute(normal,i+j))>0,'Inverted leather surface')
    }
  }
}
console.log('Surface boundaries, finish alignment and outward sling normals passed')

// The metal edge should be visible end-on, with a darker recessed center.
const display=new T.Mesh(held,new T.MeshBasicMaterial())
const front=new T.Raycaster(new T.Vector3(0,1,0),new T.Vector3(0,-1,0))
function surfaceAt(offset){
  front.ray.origin.set(-.02,1,offset)
  const hit=front.intersectObject(display)[0]
  assert(hit)
  return {height:hit.point.y,tone:held.attributes.color.getX(hit.face.a)}
}
const center=surfaceAt(.002)
for(const side of [-1,1]){
  const rim=surfaceAt(side*.01)
  assert(rim.height>center.height+.005 && rim.tone>center.tone*5)
}
console.log('Recess and rim visible from the front')

// Fit the leather to the coat without moving its ends on the stock.
// Reconstruct the instanced vertex blend at intermediate carry angles.
const fitted=shoulderArm(fieldCoat())
const start=fitted.userData.slingStart
const base=fitted.attributes.position
const shapes=fitted.morphAttributes.position
const supported=new Map()
let drift=0
for(let a=0;a<=10;a++)for(let b=0;b<=10;b++){
  const {rotation,offset,weights}=carryFit(a/10,b/10)
  for(let i=start;i<base.count;i++){
    v.set(0,0,0)
    shapes.forEach((shape,k)=>v.addScaledVector(w.fromBufferAttribute(shape,i),weights[k]))
    if(i<start+9 || i>=base.count-9)assert(v.distanceTo(w.fromBufferAttribute(base,i))<1e-6)
    if(base.getZ(i)<0)continue
    v.applyEuler(rotation).add(offset)
    if(!supported.has(i))supported.set(i,v.clone())
    drift=Math.max(drift,v.distanceTo(supported.get(i)))
  }
}
assert(supported.size>90 && drift<.003,'Shoulder drift '+drift)
console.log('121 carry angles, maximum supported leather drift',drift,'m')
