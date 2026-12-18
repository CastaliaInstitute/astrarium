import * as T from '../vendor/three.module.js'
import {stoneMaterial,poolSurface} from './surfaces.js?v=masonry2'

// Interpretive cross-section, in metres. The construction phases are separated
// slightly in depth so each buried stair and sanctuary can be seen from above.
export function createSection(){
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-40,40,32,-32,.1,280)
  const cube=new T.BoxGeometry()
  const stone=stoneMaterial('block',0xffe0b6)
  const earth=stoneMaterial('rock',0x95694b)
  const strata=stoneMaterial('rock',0x684838)
  const dark=stoneMaterial('rock',0x3c3738)
  const colors=[0xffce84,0xf39160,0x6de5c9]
  const fill=[0xb58660,0xc16d41,0x519884].map(c=>stoneMaterial('rock',c))
  const edge=colors.map(color=>new T.MeshBasicMaterial({color}))
  const block=(mat,x,y,z,w,h,depth)=>{
    const mesh=new T.Mesh(cube,mat)
    mesh.position.set(x,y,z)
    mesh.scale.set(w,h,depth)
    scene.add(mesh)
    return mesh
  }
  // Warm sunset sky and a raised, rear half of the limestone plateau.
  const sky=new T.SphereGeometry(163,48,64),rgb=[]
  for(let i=0;i<sky.attributes.position.count;i++){
    const y=sky.attributes.position.getY(i)
    const c=new T.Color(0xfce4b4).lerp(new T.Color(0xb05c38),T.MathUtils.smoothstep(y,-20,21))
    c.lerp(new T.Color(0x273550),T.MathUtils.smoothstep(y,0,39))
    rgb.push(c.r,c.g,c.b)
  }
  sky.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  scene.add(new T.Mesh(sky,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide})))
  scene.add(new T.HemisphereLight(0xffedd5,0x8392ab,1.2))
  const sun=new T.DirectionalLight(0xffdda3,2.4)
  sun.position.set(-28,50,15)
  scene.add(sun)
  // A stepped band is the cut face of each later construction around its predecessor.
  function tier(i,base,top,h,count,roofWidth,roofHeight,z){
    const rise=h/count,step=(base-top)/count
    for(let j=0;j<count;j++){
      const radius=base-j*step
      const y=j*rise
      block(stone,0,y+rise*.5,z-radius*.5,radius*2,rise,radius)
      block(stone,0,y+rise-.1,z-radius*.5,radius*2+.32,.2,radius+.08)
      block(fill[i],0,y+rise*.5,z+.1,radius*2,rise,.24)
      for(const sign of [-1,1]){
        block(edge[i],sign*radius,y+rise*.5,z+.29,.11,rise,.09)
        block(edge[i],sign*(radius-step*.5),y+rise,z+.29,step+.08,.1,.09)
      }
    }
    block(stone,0,h-.12,z,top*2+.7,.26,.82)
    if(i===2){
      // Tomography suggests a possible shrine, but no interior was measured.
      block(fill[i],0,h+roofHeight*.5,z,roofWidth,roofHeight,1.75)
      block(edge[i],0,h+roofHeight,z,roofWidth+.3,.12,1.9)
      return
    }
    block(dark,0,h+roofHeight*.5,z-.8,roofWidth,roofHeight,.65)
    for(const sign of [-1,1]){
      block(stone,sign*(roofWidth*.5-.42),h+roofHeight*.5,z,.84,roofHeight,1.75)
      block(stone,sign*roofWidth*.22,h+roofHeight*.39,z,.37,roofHeight*.78,1.4)
    }
    block(stone,0,h+roofHeight-.6,z,roofWidth+.45,.83,2.02)
    block(edge[i],0,h+roofHeight-.14,z+.15,roofWidth+.84,.2,2.3)
    block(edge[i],0,h+.15,z,roofWidth,.14,1.9)
    // Show the 1930s access tunnel along the buried northern stair.
    if(i===1){
      const dx=base-top
      const tunnel=block(dark,-base+dx/2-.43,h/2,z+1,1.08,Math.hypot(dx,h),.25)
      tunnel.rotation.z=-Math.atan2(dx,h)
    }
    const n=count*8
    for(let j=0;j<n;j++){
      const w=(base-top)/n
      block(stone,-base+(j+.5)*w,h*(j+.5)/n,z+.65,w+.14,h/n+.13,.68)
    }
  }
  tier(0,27.65,6.8,24,9,12,6,-3)
  tier(1,16.55,5.5,17.1,8,8,4.4,-1.2)
  tier(2,11.5,3.8,10,8,6.6,4,.5)
  // Illustrated karst cut face. The water plane is schematic, not a water gauge.
  const rim=[]
  for(let j=0;j<144;j++){
    const a=j*Math.PI/72
    const r=1+.035*Math.sin(9*a)+.022*Math.cos(19*a)
    rim.push(new T.Vector2(Math.cos(a)*14*r,-11+Math.sin(a)*8.8*r))
  }
  const section=new T.Shape([[-160,-150],[160,-150],[160,0],[-160,0]].map(p=>new T.Vector2(...p)))
  section.holes.push(new T.Path(rim))
  const face=new T.Mesh(new T.ExtrudeGeometry(section,{depth:3,bevelEnabled:false}),earth)
  face.position.z=-1
  scene.add(face)
  block(strata,0,-17,-9,180,34,1)
  block(stone,0,-.12,-4.6,180,.24,7)
  const waterShape=new T.Shape(rim.filter(v=>v.y<=-12))
  const waterFace=new T.ShapeGeometry(waterShape)
  const tones=[]
  for(let i=0;i<waterFace.attributes.position.count;i++){
    const depth=-12-waterFace.attributes.position.getY(i)
    const tint=new T.Color(0x178887).lerp(new T.Color(0x022339),T.MathUtils.smoothstep(depth,0,8))
    tones.push(tint.r,tint.g,tint.b)
  }
  waterFace.setAttribute('color',new T.Float32BufferAttribute(tones,3))
  const pool=new T.Mesh(waterFace,new T.MeshBasicMaterial({vertexColors:true}))
  pool.position.z=.5
  scene.add(pool)
  const water=new T.Mesh(new T.PlaneGeometry(28,9),poolSurface(0,0,15,'cave'))
  water.rotation.x=-Math.PI*.5
  water.position.set(0,-12,-2.5)
  scene.add(water)
  block(edge[2],0,-12,1.9,27.4,.085,.08)
  for(let j=0;j<28;j++){
    const x=-11.5+j*.85
    const h=.45+1.6*(1+Math.cos(j*13.91))*.5
    const shard=new T.Mesh(new T.ConeGeometry(.37,h,7),strata)
    shard.rotation.z=Math.PI
    shard.position.set(x,-11+8.65*Math.sqrt(1-x*x/196)-h*.34,.07)
    scene.add(shard)
  }
  const glow=new T.PointLight(0x49ffef,225,22)
  glow.position.set(1,-9,-3)
  scene.add(glow)
  const labels=[]
  function tag(title,x,y,color,anchor){
    const c=document.createElement('canvas')
    c.width=640;c.height=108
    const ctx=c.getContext('2d')
    ctx.fillStyle='rgba(5,20,30,.91)'
    ctx.beginPath();ctx.roundRect(0,0,640,108,24);ctx.fill()
    ctx.fillStyle='#'+color.toString(16).padStart(6,'0')
    ctx.font='600 59px system-ui'
    ctx.textAlign='center'
    ctx.fillText(title,320,72,592)
    const map=new T.CanvasTexture(c)
    map.colorSpace=T.SRGBColorSpace
    const sprite=new T.Sprite(new T.SpriteMaterial({map,depthTest:false,depthWrite:false}))
    sprite.position.set(x,y,4)
    sprite.renderOrder=10
    scene.add(sprite)
    labels.push(sprite)
    const leader=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(...anchor),sprite.position]),new T.LineBasicMaterial({color,depthTest:false,transparent:true,opacity:.85}))
    leader.renderOrder=8
    scene.add(leader)
  }
  tag('1   El Castillo',-19,27,colors[0],[-7,25,-1])
  tag('2   Sanctuary',18,20,colors[1],[3,18.9,0])
  tag('3   Inferred core',-21,12,colors[2],[-3,11.9,2])
  tag('Solid masonry',20,5,0xd8faf3,[8,7,3])
  tag('1930s tunnel',-21,4,0xd8faf3,[-12.8,7,1])
  tag('Inferred water',0,-16,colors[2],[0,-12,2])
  return (renderer,aspect,yaw,pitch,zoom)=>{
    const half=Math.max(37,35/aspect)*T.MathUtils.clamp(zoom,.68,1.3)
    camera.left=-half*aspect;camera.right=half*aspect
    camera.top=half;camera.bottom=-half
    camera.updateProjectionMatrix()
    camera.position.setFromSphericalCoords(106,T.MathUtils.clamp(1.44+pitch,1.27,1.57),T.MathUtils.clamp(.12+yaw,-.37,.37))
    camera.position.y+=7
    camera.lookAt(0,7,0)
    const scale=aspect<.9?21:16
    for(const label of labels)label.scale.set(scale,scale*108/640,1)
    renderer.render(scene,camera)
  }
}
