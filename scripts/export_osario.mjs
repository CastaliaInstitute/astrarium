import * as T from '../parent-pwa/vendor/three.module.js'
import fs from 'node:fs'
globalThis.matchMedia=()=>({matches:false})
T.TextureLoader.prototype.load=()=>new T.Texture()
const {addOsario,osarioX,osarioZ}=await import('../parent-pwa/xibalba/osario.js')
const scene=new T.Group()
scene.position.set(-.922,0,27.529)
addOsario(scene)
scene.updateMatrixWorld(true)
const center=new T.Vector3(osarioX,0,osarioZ).add(scene.position)
const path='player/projectorlauncher/src/main/assets/scene/terrain.bin'
const data=fs.readFileSync(path), chunks=[]
let replaced=false, packed=false
for(let i=0,o=4;i<data.readUInt32LE(0);i++){
 const end=o+28+36*data.readUInt32LE(o+4)+4*data.readUInt32LE(o+8)
 const x=data.readFloatLE(o+12),z=data.readFloatLE(o+20),k=data.readInt32LE(o)
 if(k===10)packed=true
 if(k===10 || k===2 && Math.hypot(center.x-x,center.z-z)<.1)replaced=true
 else chunks.push(data.subarray(o,end))
 o=end
}
if(!replaced)throw Error('Missing original El Osario mesh')
const verts=[],indices=[]
scene.traverse(mesh=>{
 if(!mesh.isMesh)return
 for(let j=0;j<(mesh.isInstancedMesh?mesh.count:1);j++){
  const m=new T.Matrix4()
  if(mesh.isInstancedMesh)mesh.getMatrixAt(j,m)
  const g=mesh.geometry.clone().applyMatrix4(m.premultiply(mesh.matrixWorld))
  const base=verts.length/9
  for(let i=0;i<g.attributes.position.count;i++){
    for(const a of [g.attributes.position,g.attributes.normal])verts.push(a.getX(i),a.getY(i),a.getZ(i))
    verts.push(...mesh.material.color.toArray())
  }
  for(const i of g.index.array)indices.push(i+base)
 }
})
const h=Buffer.alloc(28)
h.writeInt32LE(10);h.writeInt32LE(verts.length/9,4);h.writeInt32LE(indices.length,8)
h.writeFloatLE(center.x,12);h.writeFloatLE(center.z,20);h.writeFloatLE(25,24)
chunks.push(h,Buffer.from(new Float32Array(verts).buffer),Buffer.from(new Uint32Array(indices).buffer))
const count=Buffer.alloc(4);count.writeInt32LE(chunks.length-2)
if(packed)fs.writeFileSync(path,Buffer.concat([count,...chunks]))
console.log('Osario',center.toArray(),indices.length/3)
if(packed)process.exit(0)
// Pack the same cut-out ground and uncapped pool walls used by Reality View.
const {outerGrounds}=await import('../parent-pwa/xibalba/grounds.js')
const outside=new T.Group()
outside.position.copy(scene.position)
outerGrounds(outside,true)
outside.updateMatrixWorld(true)
const extra=[]
for(const mesh of outside.children){
 if(mesh.isInstancedMesh)continue
 const g=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld)
 const kind=g.type==='ExtrudeGeometry'?5:mesh.position.y===-.04?7:4
 const vertices=[]
 const {position,normal}=g.attributes
 for(let i=0;i<position.count;i++)vertices.push(position.getX(i),position.getY(i),position.getZ(i),normal.getX(i),normal.getY(i),normal.getZ(i),1,1,1)
 const idx=(g.index?Array.from(g.index.array):Array.from({length:position.count},(_,i)=>i)).slice(g.drawRange.start,g.drawRange.start+g.drawRange.count)
 g.computeBoundingSphere()
 const head=Buffer.alloc(28)
 head.writeInt32LE(kind);head.writeInt32LE(position.count,4);head.writeInt32LE(idx.length,8)
 const {center:c,radius}=g.boundingSphere
 ;[c.x,c.y,c.z,radius].forEach((n,j)=>head.writeFloatLE(n,12+4*j))
 extra.push(head,Buffer.from(new Float32Array(vertices).buffer),Buffer.from(new Uint32Array(idx).buffer))
}
count.writeInt32LE(chunks.length-2+extra.length/3)
fs.writeFileSync(path,Buffer.concat([count,...chunks,...extra]))
