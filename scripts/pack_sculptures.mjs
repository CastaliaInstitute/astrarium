// Replace the legacy chamber studies, retaining their stone pedestals.
// Run after preparing terrain.bin or changing the shared sculpture models.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import * as T from '../parent-pwa/vendor/three.module.js'
globalThis.matchMedia=()=>({matches:true})
T.TextureLoader.prototype.load=()=>new T.Texture()
const {restoreSculptures}=await import('../parent-pwa/xibalba/sculptures.js')
const temple=new T.Group()
temple.rotation.y=156*Math.PI/180
for(const name of ['Red Jaguar','sculpture studies']){
  const node=new T.Group()
  node.name=name
  temple.add(node)
}
restoreSculptures(temple)
temple.updateMatrixWorld(true)
const file='player/projectorlauncher/src/main/assets/scene/terrain.bin'
const src=fs.readFileSync(file),parts=[]
let offset=4
const legacy=new Set([7680,12672,8448,1056])
for(let i=0;i<src.readUInt32LE();i++){
  const chunk=src.subarray(offset),kind=chunk.readUInt32LE(),v=chunk.readUInt32LE(4),n=chunk.readUInt32LE(8)
  const size=28+36*v+4*n
  offset+=size
  const study=kind===2 && legacy.has(v) && Math.abs(chunk.readFloatLE(16)-17.8)<.2 && chunk.readFloatLE(24)<1.3
  if(study)assert(legacy.delete(v))
  if(!study && kind!==13)parts.push(chunk.subarray(0,size))
}
assert.equal(offset,src.length)
assert(legacy.size===0 || (legacy.size===4 && parts.length===src.readUInt32LE()-2))
for(const node of temple.children){
  const vertices=[],indices=[],bounds=new T.Box3()
  node.traverse(m=>{
    if(!m.isMesh)return
    const g=m.geometry,normal=new T.Matrix3().getNormalMatrix(m.matrixWorld)
    const tint=m.material.color.clone().convertLinearToSRGB()
    const base=vertices.length/9
    for(let i=0;i<g.attributes.position.count;i++){
      const p=new T.Vector3().fromBufferAttribute(g.attributes.position,i).applyMatrix4(m.matrixWorld)
      const n=new T.Vector3().fromBufferAttribute(g.attributes.normal,i).applyNormalMatrix(normal)
      vertices.push(...p,...n,...tint)
      bounds.expandByPoint(p)
    }
    for(const i of g.index.array)indices.push(base+i)
  })
  assert(indices.length>0)
  const sphere=bounds.getBoundingSphere(new T.Sphere())
  const header=Buffer.alloc(28)
  header.writeUInt32LE(13)
  header.writeUInt32LE(vertices.length/9,4)
  header.writeUInt32LE(indices.length,8)
  ;[...sphere.center,sphere.radius].forEach((x,i)=>header.writeFloatLE(x,12+i*4))
  parts.push(Buffer.concat([header,Buffer.from(new Float32Array(vertices).buffer),Buffer.from(new Uint32Array(indices).buffer)]))
  console.log(node.name,indices.length/3,'triangles')
}
const total=Buffer.alloc(4)
total.writeUInt32LE(parts.length)
fs.writeFileSync(file,Buffer.concat([total,...parts]))
