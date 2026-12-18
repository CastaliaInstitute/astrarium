import * as T from './vendor/three.module.js'
import {landscape,hash} from './dinosaurs/island-geography.js'

export function buildNublar(){
  const island=new T.Group()
  island.name='Isla Nublar · FAE'
  const geometry=new T.PlaneGeometry(1240,1240,164,164).rotateX(-Math.PI/2)
  const pos=geometry.attributes.position, colors=[]
  const color=new T.Color()
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i),y=landscape(x,z)
    pos.setY(i,y)
    color.setHex(y<5?0xedcf91:y>120?0x645a50:y>65?0x4a733f:0x689246)
    color.multiplyScalar(.75+.45*hash(x,z))
    colors.push(...color.toArray())
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.computeVertexNormals()
  island.add(new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:1})))
  const lagoon=new T.Mesh(new T.CircleGeometry(1,64),new T.MeshStandardMaterial({color:0x1f9caa}))
  lagoon.rotation.x=-Math.PI/2
  lagoon.scale.set(99,70,1)
  lagoon.position.set(-20,13,123)
  island.add(lagoon)
  const canopy=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshStandardMaterial({color:0x286642}),3200)
  const tree=new T.Object3D()
  let n=0
  for(let i=0;i<9500&&n<3200;i++){
    const x=hash(i,1)*930-465,z=hash(i,2)*1060-530,y=landscape(x,z)
    if(y<7||y>133||((x+20)/110)**2+((z-123)/82)**2<1)continue
    const r=4+hash(i,3)*9
    tree.position.set(x,y+r*.43,z)
    tree.scale.set(r,r*1.5,r)
    tree.updateMatrix()
    canopy.setMatrixAt(n++,tree.matrix)
  }
  canopy.count=n
  island.add(canopy)
  island.add(new T.HemisphereLight(0xfff4db,0x93c5c4,1.5))
  return island
}
