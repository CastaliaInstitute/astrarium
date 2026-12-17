import {stoneMaterial,poolSurface,flameMaterial,halo} from './surfaces.js?v=masonry2'
import * as T from '../vendor/three.module.js'
const rooms = [
  ['Xibalba','Beneath the pyramid, something knocks three times. The last knock comes from inside your boat.','Descend'],
  ['The cenote','Four roads meet on the water. The black road speaks first. It knows the way to the houses. It also knows your name.','Take the black road',0x45ffe0],
  ['Darkness','Return the torch at dawn, unspent. A tiny light crawls across your wrist. Another follows.','Borrow their glow',0xbafa63,'The fireflies gather. Across the room a watcher counts the lights, mistakes them for embers and slides the bolt.'],
  ['Blades','The edges turn toward you. Something small passes between them, carrying a petal.','Speak to the blades',0x92ceff,'The points bow. A procession of ants carries flowers from the lords’ garden through the gap.'],
  ['Cold','Hail rattles across the causeway. You can see your breath. Then you see a second breath, facing yours.','Draw in the cold',0xbbeeff,'The ice falls silent. The last breath hangs in the doorway long after yours has faded.'],
  ['Jaguars','Count the eyes. Now count them again. One pair has crept much closer.','Scatter bones',0xffae39,'Bone cracks against tooth. Outside, the guards hear the crunching and assume the worst. You slip past.'],
  ['Fire','The stones glow through the soles of your feet. Ahead, your shadow walks into the furnace without you.','Follow your shadow',0xff4718,'You pass through unburned, as the twins did. Your shadow waits on the far wall.'],
  ['Bats','Hide inside the blowgun. Wingbeats stop. A blade brushes the opening. Is it morning yet?','Wait in hiding',0xc194ff,'The wings return just above your head. In the story Hunahpu looks out too soon and loses his head. Here you get to wait.'],
  ['Daybreak','A ball bounces once beneath the stones. The twins’ story continues on the ballcourt. Your boat has brought you back.','Fly again']
]
export function createXibalba(model, grounds, leave, replay){
const $=id=>document.getElementById('xib-'+id)
$('exit').onclick=leave
const scene=new T.Scene(), camera=new T.PerspectiveCamera(58,1,.08,450)
const surface=new T.Group(), cave=new T.Group(), props=new T.Group()
scene.add(surface,cave)
cave.add(props)
const stone=stoneMaterial('block',0xe4dcc4)
const limestone=stoneMaterial('rock',0xb6b59e)
const dark=stoneMaterial('basalt',0x9fb3b4)
const glow=new T.MeshBasicMaterial()
const aura=halo(0xffcd89),flies=halo(0xe9ff8b)
const flame=flameMaterial(),sheet=new T.PlaneGeometry(1,1)
const braziers=new T.Group()
cave.add(braziers)
for(const x of [-1.6,1.6])for(let i=0;i<9;i++){
  const f=new T.Mesh(sheet,flame)
  f.position.set(x+.18*Math.cos(i*8),1,5-i*1.24)
  f.scale.set(1.6,2.6,1)
  braziers.add(f)
}
// Small chamfers catch the grazing light on the causeway and the gate.
const outline=new T.Shape()
outline.moveTo(-.46,-.47)
outline.lineTo(.46,-.47)
outline.lineTo(.48,-.44)
outline.lineTo(.48,.45)
outline.lineTo(.45,.47)
outline.lineTo(-.45,.47)
outline.lineTo(-.48,.44)
outline.lineTo(-.48,-.44)
outline.closePath()
const box=new T.ExtrudeGeometry(outline,{depth:.95,bevelSegments:2,bevelThickness:.025,bevelSize:.02})
box.translate(0,0,-.475)
const rock=new T.IcosahedronGeometry(1,3)
const points=rock.attributes.position
for(let i=0;i<points.count;i++){
  const x=points.getX(i),y=points.getY(i),z=points.getZ(i)
  const f=1+.08*Math.sin(19*y+x*5)+.045*Math.cos(33*z-7*x)+.036*Math.sin(x*42+y*36)
  points.setXYZ(i,x*f,y*f,z*f)
}
rock.computeVertexNormals()
const spike=new T.ConeGeometry(1,1,6), dot=new T.SphereGeometry(1,10,8)
function shape(parent,geo,mat,x,y,z,w,h,d){
  const m=new T.Mesh(geo,mat)
  m.position.set(x,y,z)
  m.scale.set(w,h,d)
  parent.add(m)
  return m
}
surface.add(new T.HemisphereLight(0xb6dfff,0x654634,1.2))
const sun=new T.DirectionalLight(0xffc27c,2.5)
sun.position.set(-45,24,30)
surface.add(sun)
// The site already includes a graded clearing. Keep the base below it.
shape(surface,box,dark,0,-3,0,320,2,320)
const skyGeometry=new T.SphereGeometry(360,48,48)
const skyTones=[]
for(let i=0;i<skyGeometry.attributes.position.count;i++){
  const y=skyGeometry.attributes.position.getY(i)/360
  const color=new T.Color(0xffcc91).lerp(new T.Color(0x7795b2),T.MathUtils.smoothstep(y,.01,.5))
  skyTones.push(color.r,color.g,color.b)
}
skyGeometry.setAttribute('color',new T.Float32BufferAttribute(skyTones,3))
surface.add(new T.Mesh(skyGeometry,new T.MeshBasicMaterial({side:T.BackSide,vertexColors:true,fog:false})))
shape(surface,dot,new T.MeshBasicMaterial({color:0xfff5d5,fog:false}),-45,46,-58,4.5,4.5,4.5)
const sunrise=new T.Sprite(halo(0xffbe72))
sunrise.position.set(-45,46,-58)
sunrise.material.depthTest=false
sunrise.scale.setScalar(84)
surface.add(sunrise)
const headlamp=new T.PointLight(0xffe9c4,8,5)
cave.add(headlamp)
const lamp=new T.PointLight(0xffffff,160,32)
lamp.position.set(0,4,-3)
const lantern=new T.PointLight(0xffba75,28,12)
lantern.position.set(-1,2.6,4)
cave.add(lantern)
const dustGeo=new T.BufferGeometry(), motes=[]
for(let i=0;i<640;i++)motes.push(Math.random()*16-8,Math.random()*8,Math.random()*19-9)
dustGeo.setAttribute('position',new T.Float32BufferAttribute(motes,3))
const dust=new T.Points(dustGeo,new T.PointsMaterial({size:.019,transparent:true,opacity:.34,depthWrite:false,blending:T.AdditiveBlending}))
cave.add(dust)
cave.add(lamp,new T.HemisphereLight(0x9fc6e8,0x135256,.5))
const water=shape(cave,new T.PlaneGeometry(70,70,140,140),
  poolSurface(0,0,16,'story'),0,-.32,0,1,1,1)
water.rotation.x=-Math.PI/2
const vertices=water.geometry.attributes.position
for(let i=0;i<vertices.count;i++) vertices.setZ(i,.16*Math.random())
water.geometry.computeVertexNormals()
for(let i=0;i<90;i++){
  const a=i*2.4,r=23+Math.random()*6,x=Math.sin(a)*r,z=Math.cos(a)*r
  shape(cave,rock,limestone,x,3,z,3+Math.random()*3,5+Math.random()*7,3).rotation.y=a
  shape(cave,spike,limestone,x*.85,12,z*.85,.8,3+Math.random()*8,.8).rotation.z=Math.PI
}
for(let i=0;i<18;i++){
  const seam=.55*Math.sin(i*14)
  for(const side of [-1,1]){
    const w=1.88-side*seam
    shape(cave,box,stone,side*(1.9-w*.5),-.25+.015*Math.sin(i*side),10-i,w,.52,.96).rotation.y=.012*Math.sin(i)
  }
}
for(const side of [-1,1]){
  for(let i=0;i<10;i++){
    const offset=Math.max(0,i-6)*.32
    shape(cave,box,stone,side*(2.9-offset),i*.68+.15,-6,1.8,.64,2.4)
    if(i%2)shape(cave,box,glow,side*(1.97-offset),i*.68+.15,-4.77,.026,.4,.05)
    shape(cave,box,limestone,side*(3.9-offset),i*.68+.15,-5.85,.67,.64,2.7)
  }
  for(let i=0;i<6;i++){
    shape(cave,box,dark,side*1.78,.25,7-2*i,.32,.65,.32)
    shape(cave,box,limestone,side*1.78,.07,7-2*i,.48,.18,.48)
    shape(cave,box,stone,side*1.78,.53,7-2*i,.44,.13,.44)
    shape(cave,box,glow,side*1.78,.6,7-2*i,.22,.045,.22)
    const mist=new T.Sprite(aura)
    mist.position.set(side*1.78,.66,7-2*i)
    mist.scale.setScalar(.93)
    cave.add(mist)
  }
}
shape(cave,box,stone,0,7,-6,6,.8,2.6)
for(let k=-5;k<=5;k++){
  shape(cave,box,stone,k*.56,6.62,-4.69,.53,.46,.29)
  shape(cave,box,limestone,k*.56,6.62,-4.51,.24,.24,.11).rotation.z=Math.PI*.25
}
const door=shape(cave,box,dark,0,3,-6,4,7,1)
const portal=shape(cave,box,dark,0,2,-12,4.8,6,.1)
const mistLight=new T.Sprite(aura)
mistLight.position.set(0,2,-8)
mistLight.scale.set(9,12,1)
cave.add(mistLight)
for(const side of [-1,1]){
  for(let j=0;j<7;j++)shape(cave,box,stone,2.42*side,j*.8+.24,-9,1,.78,4)
}
for(let j=0;j<8;j++)shape(cave,box,stone,0,-.07+j*.16,-7.3-j*.54,3.96,.32,.53)
const roads=[0xf04b36,0xf9f6dc,0x070709,0xffcd34].map(color=>stoneMaterial('block',color))
const wing=new T.Shape()
wing.moveTo(0,0)
wing.quadraticCurveTo(.35,.71,.99,.59)
wing.quadraticCurveTo(.78,.44,.74,.06)
wing.quadraticCurveTo(.58,.34,.43,-.12)
wing.quadraticCurveTo(.23,.13,0,-.27)
const membrane=new T.ShapeGeometry(wing)
const black=new T.MeshBasicMaterial({color:0x020106,side:T.DoubleSide})
let room=0, solved=false, start=0
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
function enter(index){
  room=index
  solved=false
  start=performance.now()
  surface.visible=!rooms[room][3]
  cave.visible=!surface.visible
  scene.background=new T.Color(cave.visible?0x02090e:0xecba92)
  scene.fog=new T.FogExp2(scene.background,cave.visible?.048:.005)
  props.clear()
  lamp.color.set(rooms[room][3]||0xffffff)
  glow.color.copy(lamp.color)
  portal.visible=room===7
  door.visible=room!==7
  if(room===1) roads.forEach((mat,i)=>{
    const a=i*Math.PI/2
    shape(props,box,mat,Math.sin(a)*3,.092+i*.004,Math.cos(a)*3,1.6,.07,6).rotation.y=a
  })
  if(room===5) for(let i=0;i<9;i++){
    for(const side of [-1,1]){
      shape(props,dot,glow,Math.sin(i*7)*3+side*.19,1+i%4*.64,3-i,.13,.056,.08).rotation.z=side*.2
    }
  }
  if(room===7) for(let i=0;i<12;i++){
    const bat=new T.Group()
    props.add(bat)
    shape(bat,dot,black,0,0,0,.085,.17,.078)
    for(const side of [-1,1])shape(bat,spike,black,side*.047,.14,0,.03,.115,.04)
    for(const side of [-1,1]) shape(bat,membrane,black,0,0,0,side*.72,.72,1)
  }
  if([2,3,4,6].includes(room)) for(let i=0;i<(room===3?16:95);i++){
    if(room===3)shape(props,spike,stone,0,1+(i%8)*.55,-1-4*Math.floor(i/8),.22,3,.24).rotation.z=i%2?1.57:-1.57
    else if(room===4)shape(props,dot,glow,0,0,0,.027,.055,.027)
    else{
      const spark=new T.Sprite(room===6?aura:flies)
      spark.scale.setScalar(room===6?.1:.43)
      props.add(spark)
    }
  }
  update()
}
function update(){
  const [name,line,action,,result]=rooms[room]
  $('step').textContent=room>=2&&room<=7?'XIBALBA   /   HOUSE 0'+(room-1)+' OF 06':'FAE   /   CHICHÉN ITZÁ'
  $('title').textContent=name
  $('line').textContent=solved?result:line
  $('next').textContent=solved?(room===7?'Return to daylight':'Through the door'):action
  $('back').hidden=room<=1
}
$('back').onclick=()=>enter(room-1)
$('next').onclick=()=>{
  if(room===rooms.length-1)return replay()
  if(rooms[room][4]&&!solved){solved=true;start=performance.now();update()}
  else enter((room+1)%rooms.length)
}
const hullScale=new T.Vector3(),savedScale=new T.Vector3(),savedPos=new T.Vector3(),savedRotation=new T.Quaternion()
let crossing=-Infinity
function begin(size){
  hullScale.copy(size)
  crossing=performance.now()
  enter(1)
}
function draw(renderer,now,aspect,yaw,pitch,zoom,ship){
  camera.aspect=aspect
  camera.fov=T.MathUtils.clamp(58*zoom,32,85)
  camera.updateProjectionMatrix()
  const t=reduced?1:now*.001, phase=reduced?1:Math.min(1,(now-start)/1300)
  const open=solved?phase:0
  if(surface.visible){
    camera.position.setFromSphericalCoords(Math.max(90,78/aspect),T.MathUtils.clamp(1.36+pitch,.12,1.52),.39+yaw)
    camera.lookAt(0,8,0)
  }else{
    camera.position.set(.26*Math.sin(t*.6),room===1?6:2.15,8+3*(1-phase)**2-2*open)
    camera.lookAt(0,room===1?-1:1,-4)
    door.scale.y=7*(1-open)
    door.position.y=3+open*3.5
    portal.visible=solved||room===7
    mistLight.visible=portal.visible
    aura.color.copy(glow.color)
    braziers.visible=room===6&&open<1
    if(braziers.visible)braziers.children.forEach((f,i)=>{
      f.scale.y=(2.2+.7*Math.sin(t*4+i*2))*(1-open)
      f.position.y=f.scale.y*.5
    })
    lamp.intensity=(room===2&&!solved?32:155)+12*Math.sin(4*t)
    dust.rotation.y=t*.022
    dust.position.y=Math.sin(t*.55)*.28
    dust.material.color.copy(glow.color)
    lantern.intensity=(room===2?5:25)+2*Math.sin(5*t)*Math.sin(13*t)
    props.children.forEach((m,i)=>{
      const a=i*17+t
      if(room===2)m.position.set(Math.sin(a)*(3-open*2.6),2+Math.sin(i+t*.7)*1.6,Math.cos(i*4)*4)
      if(room===3)m.position.x=(i%2?1:-1)*(1.9+Math.sin(a*2)*.8+open*3)
      if(room===4)m.position.set(Math.sin(i*42)*5,7-(t*6+i*1.33)%7-open*8,Math.cos(i*3)*6)
      if(room===5)m.position.z=3-Math.floor(i/2)+Math.sin(t)*.85-open*10
      if(room===6)m.position.set(1.65*Math.sign(Math.sin(i*3))+.23*Math.sin(t+i),((t*1.4+i*.63)%4)*(1-open)-open,5*Math.cos(i))
      if(room===7){
        m.position.set(Math.sin(a)*2,2+Math.cos(a*.7)*1.2+open*7,(t*4+i*3.7)%14-6)
        m.children.forEach(w=>{if(w.geometry===membrane)w.rotation.z=Math.sign(w.scale.x)*Math.sin(12*t+i)*.71})
      }
    })
  }
  if(cave.visible){
    camera.rotateY(yaw)
    camera.rotateX(-pitch)
  }
  // Use the live hull and restore its parent and station transforms after
  // drawing. The ship rises through the Fae pool in front of the chase camera.
  if(surface.visible){renderer.render(scene,camera);return}
  const rise=room===1?T.MathUtils.smoothstep(now-crossing,0,5700):1
  const parent=ship.parent
  savedPos.copy(ship.position)
  savedScale.copy(ship.scale)
  savedRotation.copy(ship.quaternion)
  const visible=ship.visible
  scene.add(ship)
  try{
    ship.visible=true
    ship.scale.copy(hullScale).multiplyScalar(1+.36*rise)
    if(room===1&&rise<1){
      camera.position.lerp(new T.Vector3(3,-1.5,10),1-rise)
      camera.lookAt(3*(1-rise),-1.6+.6*rise,5-9*rise)
      water.material.transparent=true
      water.material.opacity=.38+.62*Math.min(1,Math.abs(camera.position.y+.32)*.8)
    }else water.material.opacity=1
    const forward=new T.Vector3(0,0,-1).applyQuaternion(camera.quaternion)
    const up=new T.Vector3(0,1,0).applyQuaternion(camera.quaternion)
    ship.position.copy(camera.position).addScaledVector(forward,1.85+.97*rise).addScaledVector(up,-.34-.17*rise+.035*Math.sin(t*2))
    headlamp.position.copy(camera.position).addScaledVector(up,.64).addScaledVector(forward,.5)
    ship.rotation.set(0,Math.atan2(-forward.z,forward.x),.22*forward.y,'YXZ')
    renderer.render(scene,camera)
  }finally{
    parent.add(ship)
    ship.position.copy(savedPos)
    ship.scale.copy(savedScale)
    ship.quaternion.copy(savedRotation)
    ship.visible=visible
  }
}
const pyramid=model.clone()
pyramid.position.set(0,0,0)
pyramid.visible=true
const plaza=grounds.clone()
plaza.visible=true
surface.add(pyramid,plaza)
return {draw,begin}
}
