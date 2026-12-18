import * as T from '../vendor/three.module.js'
import {stoneMaterial} from './surfaces.js?v=pbr3'

// Survey-frame centre of OSM way 49475777. The modeled shaft and chamber
// belong exclusively to El Osario, 280 m southwest of El Castillo.
export const osarioX=-225.843, osarioZ=147.511
export function addOsario(scene){
  const old=scene.getObjectByName('El_Osario')||scene.getObjectByName('El Osario')
  old?.removeFromParent()
  const root=new T.Group()
  root.name='El Osario · central shaft'
  root.position.set(osarioX,0,osarioZ)
  root.rotation.y=-Math.PI/10
  scene.add(root)
  const blocks=stoneMaterial('block',0xe4cc9c)
  const trim=stoneMaterial('block',0xb99873)
  const rock=stoneMaterial('rock',0x8d7151)
  const box=new T.BoxGeometry()
  const parts=new Map()
  const part=new T.Object3D()
  function place(mat,x,y,z,w,h,l,angle=0){
    if(!parts.has(mat))parts.set(mat,[])
    part.position.set(x,y,z)
    part.rotation.y=angle
    part.scale.set(w,h,l)
    part.updateMatrix()
    parts.get(mat).push(part.matrix.clone())
  }
  // Leave clearance for the independently coursed shaft lining.
  function course(mat,r,y,h,gap=1.15){
    for(const s of [-1,1]){
      place(mat,s*(gap+r)/2,y,0,r-gap,h,r*2)
      place(mat,0,y,s*(gap+r)/2,gap*2,h,r-gap)
    }
  }
  for(let j=0;j<7;j++){
    const r=12-j*1.21
    course(blocks,r,j*1.28+.56,1.12)
    course(trim,r+.12,j*1.28+1.2,.16)
  }
  course(trim,1.28,9.07,.22)
  for(let k=0;k<4;k++){
    const a=k*Math.PI/2,c=Math.cos(a),s=Math.sin(a)
    for(let i=0;i<32;i++){
      const h=(i+1)*.28,r=14.2-i*.317
      place(blocks,r*s,h/2,r*c,3.36,h,.33,a)
      for(const sign of [-1,1]){
        place(trim,r*s+sign*1.92*c,h/2+.14,r*c-sign*1.92*s,.5,h+.28,.34,a)
      }
    }
    for(const sign of [-1,1]){
      const x=3.25*s+sign*1.7*c,z=3.25*c-sign*1.7*s
      const h=1.3+1.4*((k+sign+2)%3)/2
      place(trim,x,9.09,z,.99,.26,.99)
      place(blocks,x,9.2+h*.5,z,.72,h,.72)
      place(trim,x,9.28+h,z,.93,.18,.93)
    }
  }
  // Karla Ortega's shaft photograph in Arqueología Mexicana shows
  // clipped corners and a narrower opening through the stone floor.
  // Cross sections are estimates. The documented drop is 10.51 m.
  const limestone=stoneMaterial('rock',0xbcb9b3)
  const patina=stoneMaterial('rock',0x999590)
  let seed=1947
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const bottom=9.18-10.51
  for(let y=9.18;y>bottom;){
    const h=Math.min(y-bottom,.105+noise()*.11)
    const gap=(y>4.68?.57:.75)+noise()*.036
    for(let k=0;k<8;k++){
      const diagonal=k%2
      const a=k*Math.PI/4
      const inner=(diagonal?1.16:1)*gap+noise()*.026
      const r=inner+.195
      const width=gap*(diagonal?.83:1.81)
      const mat=noise()<.3?patina:limestone
      place(mat,r*Math.sin(a),y-h*.5,r*Math.cos(a),width,h,.39,a)
    }
    y-=h
  }
  course(rock,1.32,bottom-.12,.24,.41)
  // A constricted vestibule opens into the larger natural cavity.
  for(let i=0;i<7;i++)course(rock,2.5,bottom-.34-i*.2,.2,.67+.1*i+noise()*.12)
  for(const [material,matrices] of parts){
    const mesh=new T.InstancedMesh(box,material,matrices.length)
    matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix))
    root.add(mesh)
  }
  const shell=new T.SphereGeometry(1,64,40,.0,2*Math.PI,.12,Math.PI-.12)
  const p=shell.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const r=1+.08*Math.sin(15*x)*Math.cos(17*z)+.04*Math.cos(43*y+7*x)
    p.setXYZ(i,6*x*r,3.9*y-5.45,7*z*r)
  }
  shell.computeVertexNormals()
  root.add(new T.Mesh(shell,rock))
  const glimmer=new T.PointLight(0xffcb83,12,8)
  glimmer.position.set(.1,-3,.2)
  root.add(glimmer)
}
