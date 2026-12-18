import * as T from '../parent-pwa/vendor/three.module.js'
import fs from 'node:fs'
globalThis.matchMedia=()=>({matches:false})
T.TextureLoader.prototype.load=()=>new T.Texture()
const {createCenote}=await import('../parent-pwa/cenote.js')
const {createScan}=await import('../parent-pwa/xibalba/scan.js')
const cave=createCenote(),scan=createScan()
// Geometry only: expand the original calcite instances once at build time.
// Keep separate draw ranges for water, scan points and survey grid.
// Sample the original displaced meshes, retaining all formations and
// their original transforms, without submitting subpixel triangles.
const reduced=new Set()
for(const m of cave.children){
  if(!m.isMesh||reduced.has(m.geometry))continue
  reduced.add(m.geometry)
  const g=m.geometry, prm=g.parameters
  const [cols,rows,sx,sy]=m.isInstancedMesh?
    [prm.radialSegments,prm.heightSegments,2,6]:
    [prm.widthSegments,prm.heightSegments,2,m.material===cave.userData.water?6:2]
  const ix=[]
  for(let y=0;y<rows;y+=sy)for(let x=0;x<cols;x+=sx){
    const a=y*(cols+1)+x,b=a+sx,c=a+sy*(cols+1),d=c+sx
    ix.push(a,b,c,c,b,d)
  }
  g.setIndex(ix)
}
// Reduce overlapping grid slices on mobile tile-based GPUs.
for(const m of scan.children){
  if(!m.isLineSegments||m.geometry.attributes.position.count<1000)continue
  const indices=[]
  for(let i=0;i<m.geometry.attributes.position.count;i+=4){
    if(Math.floor(i/56)%4===0)indices.push(i,i+1,i+2,i+3)
  }
  m.geometry.setIndex(indices)
}
const chunks=[]
for(const group of [
  cave.children.filter(c=>c.isMesh && c.material!==cave.userData.water),
  cave.children.filter(c=>c.material===cave.userData.water),
  scan.children.filter(c=>c.isPoints),scan.children.filter(c=>c.isLineSegments)
]){
  let n=0
  for(const m of group)n+=(m.geometry.index||m.geometry.attributes.position).count*(m.count||1)
  const buf=Buffer.alloc(4+16*n)
  buf.writeInt32LE(n)
  let offset=4
  const p=new T.Vector3(),transform=new T.Matrix4(),color=new T.Color()
  for(const mesh of group){
    mesh.updateMatrixWorld(true)
    const {position,color:colors}=mesh.geometry.attributes,index=mesh.geometry.index
    for(let j=0;j<(mesh.count||1);j++){
      if(mesh.isInstancedMesh)mesh.getMatrixAt(j,transform)
      else transform.copy(mesh.matrixWorld)
      for(let k=0;k<(index||position).count;k++){
        const i=index?index.getX(k):k
        p.fromBufferAttribute(position,i).applyMatrix4(transform)
        if(colors)color.fromBufferAttribute(colors,i)
        else color.copy(mesh.material.color||new T.Color(0xffffff))
        buf.writeFloatLE(p.x,offset);buf.writeFloatLE(p.y,offset+4);buf.writeFloatLE(p.z,offset+8)
        color.convertLinearToSRGB()
        for(const [a,v] of [color.r,color.g,color.b].entries())buf[offset+12+a]=Math.min(255,v*255)
        offset+=16
      }
    }
  }
  chunks.push(buf)
}
fs.writeFileSync(process.argv[2],Buffer.concat(chunks))
