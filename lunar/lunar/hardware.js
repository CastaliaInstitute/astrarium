import * as T from '../vendor/three.module.js'

// Mission-family reconstructions. Nearby mobile equipment is grouped with its
// lander for interpretation, not surveyed at its final parking coordinates.
export function landingHardware(name) {
  const root=new T.Group()
  root.name=name
  const materials=new Map()
  const gold=0xe2a73c, white=0xeeeae0, iron=0x393b40, foil=0x999fa7, blue=0x142b56
  function piece(geometry,color,x,y,z) {
    if(!materials.has(color)) materials.set(color,new T.MeshStandardMaterial({
      color,metalness:color===gold?.58:.23,roughness:.46,flatShading:true,side:T.DoubleSide
    }))
    const part=new T.Mesh(geometry,materials.get(color))
    part.position.set(x,y,z)
    root.add(part)
    return part
  }
  const box=(x,y,z,a,b,c,color)=>piece(new T.BoxGeometry(a,b,c),color,x,y,z)
  const drum=(x,y,z,r,h,color,n=16)=>piece(new T.CylinderGeometry(r,r,h,n),color,x,y,z)
  function strut(a,b,r=.035,color=foil) {
    const u=new T.Vector3(...a),v=new T.Vector3(...b)
    const tube=drum(...u.clone().lerp(v,.5),r,u.distanceTo(v),color,8)
    tube.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.sub(u).normalize())
    return tube
  }
  function dish(x,y,z,r) {
    strut([x,y-.55,z],[x,y,z])
    piece(new T.SphereGeometry(r,16,8,0,Math.PI*2,1.95,1.19),white,x,y+r*.46,z).rotation.x=.55
  }
  function panel(x,y,z,w,h) {
    box(x,y,z,w,.065,h,blue)
    for(let i=-3;i<=3;i++) box(x+w*i/6,y+.036,z,.018,.012,h,foil)
    box(x,y+.037,z,w,.01,.02,foil)
  }
  function legs(n,r,y) {
    for(let i=0;i<n;i++) {
      const a=i*2*Math.PI/n+.4,x=Math.cos(a)*r,z=Math.sin(a)*r
      drum(x,.07,z,.22,.14,gold)
      strut([x,.12,z],[x*.38,y,z*.38],.075,foil)
      for(const side of [-1,1]) strut([x*.84,.38,z*.84],[.26*x+side*.21*z,y*.68,.26*z-side*.21*x])
    }
  }
  function cart(kind) {
    const x=-1,z=3,n=kind==='Apollo'?2:kind==='Lunokhod'?4:3
    box(x,.39,z,1.9,.24,1,kind==='Apollo'?foil:gold)
    for(const side of [-1,1]) for(let i=0;i<n;i++)
      drum(x-.75+1.5*i/(n-1),.25,z+side*.61,n===4?.21:.25,.18,iron).rotation.x=Math.PI/2
    if(kind==='Apollo'){
      for(const side of [-1,1]) box(x-.28,.81,z+side*.25,.09,.65,.43,white)
      strut([x+.82,.5,z],[x+.82,1.7,z])
      dish(x+.82,1.7,z,.4)
    } else if(kind==='Lunokhod'){
      drum(x,.69,z,.72,.55,foil)
      drum(x-.59,1.46,z,.73,.07,blue).rotation.z=1.18
    } else {
      panel(x,.65,z,1.55,1.77)
      strut([x+.52,.6,z],[x+.52,1.36,z])
      box(x+.52,1.35,z,.22,.15,.34,white)
    }
  }
  let description=name+' lander'
  if(name.startsWith('Apollo')) {
    legs(4,2.5,1.68)
    drum(0,1.23,0,1.34,1.18,gold,8)
    drum(0,1.85,0,1.18,.14,iron,8)
    piece(new T.CylinderGeometry(.18,.53,.61,16),iron,0,.48,0)
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      box(1.31*Math.sin(a),1.24,1.31*Math.cos(a),.09,1.17,.09,foil)
    }
    for(let i=0;i<8;i++) box(.96+i*.17,1.67-i*.19,.41+i*.071,.055,.04,.4,white).rotation.y=-.4
    description=name+' · Lunar module descent stage'
    if(['Apollo 15','Apollo 16','Apollo 17'].includes(name)){
      cart('Apollo')
      description+=' and Lunar Roving Vehicle'
    }
  } else if(name.startsWith('Surveyor')){
    legs(3,1.8,1.6)
    drum(0,1,0,.55,.6,foil,6)
    for(let i=0;i<3;i++) strut([Math.cos(i*2.094)*.78,.85,Math.sin(i*2.094)*.78],[0,2.85,0],.045,white)
    panel(0,2.88,0,1.67,.97)
    box(0,3.16,-.43,1.56,.46,.08,white)
    box(.39,1.74,.29,.24,.52,.28,white)
  } else if(['Luna 9','Luna 13'].includes(name)){
    piece(new T.SphereGeometry(.51,16,12),white,0,.59,0)
    drum(0,1.15,0,.16,.42,iron)
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2
      const petal=piece(new T.SphereGeometry(1,14,10),foil,.8*Math.sin(a),.2,.8*Math.cos(a))
      petal.scale.set(.4,.085,.76)
      petal.rotation.set(-.16,a,0,'YXZ')
      strut([0,.68,0],[Math.sin(a),1.28,Math.cos(a)],.012)
    }
    description=name+' · Four-petal surface capsule'
  } else if(name.startsWith('Luna')){
    legs(4,1.9,1.5)
    drum(0,1.07,0,.89,.81,gold)
    for(const x of [-.72,.72]) for(const z of [-.72,.72])
      piece(new T.SphereGeometry(.39,12,8),foil,x,1,z)
    if(['Luna 17','Luna 21'].includes(name)){
      cart('Lunokhod')
      for(const side of [-1,1]) box(1.56,.78,side*.56,3.35,.08,.36,foil).rotation.z=-.45
      description=name+' · Landing platform and Lunokhod '+(name==='Luna 17'?1:2)
    } else {
      strut([.92,.18,0],[.92,2.29,0],.09)
      dish(-.64,1.9,.3,.42)
      description=name+' · Sample mission descent stage'
      if(name==='Luna 23'){
        drum(0,2.04,0,.45,1.2,white)
        root.rotation.z=1.4
        description=name+' · Damaged sample lander'
      }
    }
  } else if(name.startsWith('IM-')){
    legs(6,1.62,2.25)
    drum(0,2.3,0,.94,3.14,white,6)
    drum(0,3.89,0,.94,.08,blue,6)
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3+Math.PI/6
      box(.83*Math.sin(a),2.53,.83*Math.cos(a),.72,1.91,.04,blue).rotation.y=a
    }
    root.rotation.z=name==='IM-2 Athena'?1.57:1.02
    description=name+' · Nova-C lander'
  } else if(name==='SLIM') {
    box(0,1,0,1.55,1.91,1.18,gold)
    box(0,1,.61,1.46,1.83,.06,blue)
    for(const x of [-.48,.48]) drum(x,-.15,0,.29,.48,iron)
    root.rotation.z=2.8
    description='SLIM · Inverted precision lander'
  } else {
    const sample=['Chang’e 5','Chang’e 6'].includes(name)
    const ghost=name==='Blue Ghost 1'
    legs(4,2,1.63)
    drum(0,1.22,0,1.13,1.12,ghost?white:gold,ghost?8:4).rotation.y=.785
    dish(.4,2.19,-.29,.49)
    if(ghost) panel(0,1.81,0,1.63,1.55)
    else for(const side of [-1,1]) panel(1.52*side,1.48,0,1.48,1.42)
    if(sample) description=name+' · Sample return landing platform'
    else if(!ghost) {
      cart('science')
      description=name==='Chandrayaan-3'?'Vikram lander and Pragyan rover':name+' and '+(name==='Chang’e 3'?'Yutu':'Yutu-2')
    }
  }
  const bounds=new T.Box3().setFromObject(root)
  const group=new T.Group()
  root.position.y=-bounds.min.y
  group.add(root)
  group.userData.label=description
  return group
}
