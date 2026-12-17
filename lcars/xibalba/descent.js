// Set dressing for the imagined route only. All positions are relative to
// the north stair, in the same local coordinate system as the camera path.
import * as T from '../vendor/three.module.js'
import {lakeStart,doorway,galleryStart,pyramidView,cenoteDoor,at} from '../castillo-path.js?v=layers1'
import {stoneMaterial} from './surfaces.js?v=door1'

export function createDescent(){
  const group=new T.Group()
  group.name='Middle pyramid · passage to the oldest shrine'
  const blocks=stoneMaterial('block',0xe0c697)
  const rock=stoneMaterial('rock',0xaab9ad)
  const jade=new T.MeshBasicMaterial({color:0x70e5d4})
  const cube=new T.BoxGeometry()
  function block(mat,x,y,z,w,h,d){
    const mesh=new T.Mesh(cube,mat)
    mesh.position.set(x,y,z)
    mesh.scale.set(w,h,d)
    group.add(mesh)
    return mesh
  }
  // Corbelled jambs, inset greenstone studs and a stepped lintel.
  for(const sign of [-1,1]){
    for(let j=0;j<7;j++){
      const off=Math.max(0,j-4)*.105
      block(blocks,2.3+sign*(1.03-off),17.27+j*.342,-2.505,.415,.332,.39)
      if(j%2===1)block(jade,2.3+sign*(1.03-off),17.27+j*.342,-2.30,.082,.082,.027).rotation.z=Math.PI/4
    }
    block(blocks,2.3+sign*1.05,17.19,-2.47,.55,.18,.51)
  }
  block(blocks,2.3,19.61,-2.48,2.56,.27,.5)
  block(blocks,2.3,19.82,-2.48,2.81,.14,.64)
  block(rock,2.3,19.62,-2.18,.42,.42,.15).rotation.z=Math.PI/4
  block(jade,2.3,19.62,-2.09,.19,.19,.05).rotation.z=Math.PI/4
  const threshold=new T.PointLight(0x63ffeb,3.4,4)
  threshold.position.set(2.3,18.35,-2.13)
  group.add(threshold)

  // UNAM's inferred height is about ten metres plus a possible shrine.
  // The exposed space, course count, facade and doors are interpretive.
  const connector=new T.Group()
  connector.add(...group.children.slice())
  group.add(connector)
  const shaft=new T.Group()
  group.add(shaft)
  const inner=new T.Group()
  inner.name='Third pyramid · illustrative cutaway'
  group.add(inner)
  function masonry(mat,...args){
    const piece=block(mat,...args)
    inner.add(piece)
    return piece
  }
  const pale=stoneMaterial('block',0xd2c9b4)
  const umber=stoneMaterial('rock',0x8e5238)
  const inset=new T.MeshBasicMaterial({color:0xe5a354})
  // Cutaway walls represent surrounding fill, not an excavated void.
  const fill=stoneMaterial('rock',0x554c43)
  masonry(fill,0,-.4,0,48,.8,48)
  masonry(fill,0,21,0,48,.8,48)
  for(const sign of [-1,1]){
    masonry(fill,23*sign,10,0,1,22,48)
    masonry(fill,0,10,23*sign,48,22,1)
  }
  for(let tier=0;tier<8;tier++){
    const span=23-tier*2.15
    masonry(pale,0,tier*1.25+.57,0,span,1.14,span)
    masonry(blocks,0,tier*1.25+1.18,0,span+.26,.14,span+.26)
  }
  for(let i=0;i<36;i++){
    const h=(i+1)*10/36
    const z=13.85-i*.29
    masonry(pale,0,h/2,z,3.5,h,.32)
    for(const sign of [-1,1])masonry(blocks,1.94*sign,h/2+.11,z,.43,h+.22,.31)
  }
  // The north stair ends at a real opening in the modeled shrine.
  for(const sign of [-1,1]){
    masonry(pale,sign*3.08,11.6,0,.64,3.2,4.9)
    for(const z of [-2.1,2.1]){
      masonry(pale,sign*2.2,11.6,z,2.34,3.2,.65)
      masonry(umber,sign*1.16,11.36,z,.25,2.72,.82)
    }
    for(let j=0;j<4;j++){
      masonry(inset,sign*1.16,10.45+.61*j,2.53,.093,.093,.045).rotation.z=Math.PI/4
      masonry(jade,sign*1.16,10.45+.61*j,-1.67,.12,.12,.04).rotation.z=Math.PI/4
    }
  }
  for(const z of [-2.1,2.1])masonry(pale,0,12.89,z,2.2,.59,.7)
  masonry(umber,0,13.23,0,7.1,.3,5.15)
  masonry(pale,0,13.56,0,7.44,.4,5.46)
  masonry(blocks,0,13.89,0,6.89,.27,5.08)
  // Nested stepped motif over the water-facing threshold.
  for(let i=0;i<3;i++){
    masonry(umber,0,12.7+.19*i,-1.68,2.38-.44*i,.2,.19)
  }
  masonry(jade,0,12.9,-1.57,.21,.21,.045).rotation.z=Math.PI/4
  const shrineLight=new T.PointLight(0x64f8ed,5.5,5)
  shrineLight.position.set(0,11.8,-1.4)
  inner.add(shrineLight)
  const amber=new T.PointLight(0xffc785,510,36)
  amber.position.set(8,17,10)
  inner.add(amber)
  const rim=new T.PointLight(0x61c8f2,285,32)
  rim.position.set(-9,14,5)
  inner.add(rim)

  // Sweep an open vaulted bore along the flight spline. A local horizontal
  // axis keeps the floor underneath the ship even through steep bends.
  function bore(parent,start,end){
    const section=[[-.93,-1.1],[-.93,.56],[-.74,.82],[-.55,1.09],[.55,1.09],[.74,.82],[.93,.56],[.93,-1.1]]
    const up=new T.Vector3(0,1,0),verts=[],faces=[]
    const count=Math.ceil((end-start)/.23)
    const runners=[[],[]]
    for(let i=0;i<=count;i++){
      const d=T.MathUtils.lerp(start,end,i/count)
      const center=at(d)
      const dir=at(d+.08).sub(at(d-.08)).normalize()
      const side=new T.Vector3().crossVectors(dir,up).normalize()
      const normal=new T.Vector3().crossVectors(side,dir)
      const karst=T.MathUtils.smoothstep(d,start+2,start+11)
      const width=1+.47*karst+.45*T.MathUtils.smoothstep(d,end-4,end)
      for(let j=0;j<section.length;j++){
        const [x,y]=section[j]
        const irregular=karst*(.075*Math.sin(i*.62+j)+.05*Math.cos(i*3+j*17))
        const v=center.clone().addScaledVector(side,x*(width+irregular)).addScaledVector(normal,y*(width+irregular))
        verts.push(v.x,v.y,v.z)
        if(i){
          const a=(i-1)*8+j,b=(i-1)*8+(j+1)%8
          faces.push(a,b,b+8,a,b+8,a+8)
        }
      }
      for(const [j,sign] of [-1,1].entries()){
        runners[j].push(center.clone().addScaledVector(side,sign*.76*width).addScaledVector(normal,-.91*width))
      }
    }
    const skin=new T.BufferGeometry()
    skin.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    skin.setIndex(faces)
    skin.computeVertexNormals()
    parent.add(new T.Mesh(skin,rock))
    for(const points of runners){
      const trim=new T.TubeGeometry(new T.CatmullRomCurve3(points),count,.018,5,false)
      parent.add(new T.Mesh(trim,jade))
    }
  }
  bore(connector,doorway+.24,galleryStart)
  bore(shaft,cenoteDoor-.19,lakeStart-2.2)
  const light=new T.PointLight(0x65e9df,3.6,5.2)
  group.add(light)
  group.userData.follow=d=>{
    connector.visible=d<galleryStart+3
    shaft.visible=d>pyramidView+7
    inner.visible=d>doorway+1.92&&d<cenoteDoor+3.1
    const end=lakeStart-2.2
    light.position.copy(at(Math.min(end,d+2.75)))
    light.intensity=3.6+2.8*T.MathUtils.smoothstep(d,end-6,end)
  }
  return group
}
