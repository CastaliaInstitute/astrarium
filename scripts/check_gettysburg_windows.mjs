import assert from 'node:assert/strict'
import * as T from '../parent-pwa/vendor/three.module.js'
import {splitInstances} from '../parent-pwa/battles/visibility.js'

const field=new T.Group(),shape=new T.BoxGeometry()
shape.setAttribute('pose',new T.InstancedBufferAttribute(new Float32Array(7*4),4))
const source=new T.InstancedMesh(shape,new T.MeshBasicMaterial(),7)
field.add(source)
source.count=0
const update=splitInstances(source,2,.32)
let peak=0
for(const count of [0,1,5,3,0,7,4,7,0]){
  source.count=count
  for(let i=0;i<count;i++){
    source.setMatrixAt(i,new T.Matrix4().makeTranslation(count*10+i,0,0))
    source.setColorAt(i,new T.Color(i/7,.4,.3))
    shape.attributes.pose.setXYZW(i,i,count,0,0)
  }
  source.instanceMatrix.needsUpdate=true
  if(source.instanceColor)source.instanceColor.needsUpdate=true
  shape.attributes.pose.needsUpdate=true
  update()
  peak=Math.max(peak,count)
  const sections=field.children.slice(1)
  assert.equal(sections.length,Math.ceil(peak/2))
  assert.equal(sections.reduce((n,m)=>n+m.count,0),count)
  for(const [j,m] of sections.entries())for(let i=0;i<m.count;i++){
    const k=2*j+i
    assert.equal(m.geometry.attributes.pose.getX(i),k)
    assert.equal(m.geometry.attributes.pose.getY(i),count)
    assert.equal(m.instanceColor.getX(i),source.instanceColor.getX(k))
    assert(m.boundingSphere.containsPoint(new T.Vector3(count*10+k,0,0)))
  }
}
console.log('Dynamic instance counts, reuse, pose and color alignment and bounds passed')
