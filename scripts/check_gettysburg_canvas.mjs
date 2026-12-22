import assert from 'node:assert/strict'
import {canvasCover,billow,wagonBow} from '../parent-pwa/battles/surfaces.js'

const canvas=canvasCover(),bow=wagonBow()
const {position,uv,normal}=canvas.attributes
const {rest}=canvas.userData
const rib=bow.attributes.position
// The hoop must fit inside the fixed ellipse, including its outer edge.
let clearance=Infinity
for(let i=0;i<rib.count;i++){
  const r=Math.hypot(rib.getX(i)/.802,rib.getY(i)/.96)
  clearance=Math.min(clearance,(1-r)*.802)
}
assert(clearance>.001 && clearance<.0025)
// The nearest point on each timber cross section must actually support
// the canvas, even at the shoulders where the ellipse bends most sharply.
for(let i=0;i<=72;i++){
  const a=i*Math.PI/72
  let gap=Infinity
  for(let j=0;j<=12;j++){
    const k=i*13+j
    gap=Math.min(gap,Math.hypot(rib.getX(k)-.802*Math.cos(a),
      rib.getY(k)-.96*Math.sin(a),rib.getZ(k)))
  }
  assert(Math.abs(gap-.002)<.0001,'Unsupported canvas at '+i+' gap '+gap)
}
const support=new Set()
let peak=0
billow(canvas,0)
const start=position.array.slice()
for(let frame=0;frame<=288;frame++){
  billow(canvas,frame/24)
  for(let i=0;i<position.count;i++){
    const k=i*3
    const delta=Math.hypot(position.getX(i)-rest[k],position.getY(i)-rest[k+1])
    if(Number.isInteger(uv.getY(i)*4)){
      support.add(uv.getY(i))
      assert(delta<1e-6)
    }
    peak=Math.max(peak,delta)
    assert(Math.abs(position.getX(i))<.812)
    assert(Math.abs(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))-1)<1e-5)
  }
}
assert.equal(support.size,5)
assert(peak>.01 && peak<.0121)
billow(canvas,0)
assert.deepEqual(start,position.array)
console.log('Five supports, normals, wheel clearance and rewind passed',{clearance,peak})
