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
const stone=new T.MeshStandardMaterial({color:0x64716b,flatShading:true})
const dark=new T.MeshStandardMaterial({color:0x19242a,metalness:.35})
const glow=new T.MeshBasicMaterial()
const box=new T.BoxGeometry(), rock=new T.DodecahedronGeometry(1)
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
shape(surface,box,dark,0,-1,0,320,2,320)
shape(surface,dot,new T.MeshBasicMaterial({color:0xffdda1}),-45,46,-58,10,10,10)
const lamp=new T.PointLight(0xffffff,160,32)
lamp.position.set(0,4,-3)
cave.add(lamp,new T.HemisphereLight(0x9fc6e8,0x135256,.5))
const water=shape(cave,new T.PlaneGeometry(70,70,140,140),
  new T.MeshPhongMaterial({color:0x083238,specular:0xafffff,shininess:45,flatShading:true}),0,-.32,0,1,1,1)
water.rotation.x=-Math.PI/2
const vertices=water.geometry.attributes.position
for(let i=0;i<vertices.count;i++) vertices.setZ(i,.16*Math.random())
water.geometry.computeVertexNormals()
for(let i=0;i<90;i++){
  const a=i*2.4,r=12+Math.random()*6,x=Math.sin(a)*r,z=Math.cos(a)*r
  shape(cave,rock,stone,x,3,z,3+Math.random()*3,5+Math.random()*7,3).rotation.y=a
  shape(cave,spike,stone,x*.7,8,z*.7,.8,3+Math.random()*8,.8).rotation.z=Math.PI
}
for(let i=0;i<18;i++){
  shape(cave,box,stone,0,-.25,10-i,3.8,.52,.96).rotation.y=.025*Math.sin(i)
}
for(const side of [-1,1]){
  for(let i=0;i<10;i++){
    const offset=Math.max(0,i-6)*.32
    shape(cave,box,stone,side*(2.9-offset),i*.68+.15,-6,1.8,.64,2.4)
    shape(cave,box,glow,side*(1.97-offset),i*.68+.15,-4.77,.06,.58,.08)
  }
  for(let i=0;i<6;i++){
    shape(cave,box,dark,side*1.78,.25,7-2*i,.36,.65,.36)
    shape(cave,box,glow,side*1.78,.6,7-2*i,.26,.08,.26)
  }
}
shape(cave,box,stone,0,7,-6,6,.8,2.6)
const door=shape(cave,box,dark,0,3,-6,4,7,1)
const portal=shape(cave,box,glow,0,2,-7,3.7,5,.1)
const roads=[0xf04b36,0xf9f6dc,0x070709,0xffcd34].map(color=>new T.MeshBasicMaterial({color}))
const wing=new T.Shape()
wing.moveTo(0,0)
for(const [x,y] of [[.38,.4],[1,.6],[.76,.18],[.65,.23],[.45,-.1],[.29,0],[0,-.35]])wing.lineTo(x,y)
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
  scene.background=new T.Color(cave.visible?0x02090e:room?0xedaf83:0x243754)
  scene.fog=new T.FogExp2(scene.background,cave.visible?.048:.005)
  props.clear()
  lamp.color.set(rooms[room][3]||0xffffff)
  glow.color.copy(lamp.color)
  portal.visible=room===7
  door.visible=room!==7
  if(room===1) roads.forEach((mat,i)=>{
    const a=i*Math.PI/2
    shape(props,box,mat,Math.sin(a)*3,.06,Math.cos(a)*3,1.6,.06,6).rotation.y=a
  })
  if(room===5) for(let i=0;i<9;i++){
    for(const side of [-1,1]){
      shape(props,dot,glow,Math.sin(i*7)*3+side*.19,1+i%4*.64,3-i,.13,.056,.08).rotation.z=side*.2
    }
  }
  if(room===7) for(let i=0;i<12;i++){
    const bat=new T.Group()
    props.add(bat)
    for(const side of [-1,1]) shape(bat,membrane,black,0,0,0,side*.72,.72,1)
  }
  if([2,3,4,6].includes(room)) for(let i=0;i<(room===3?16:95);i++){
    if(room===3)shape(props,spike,stone,0,1+(i%8)*.55,-1-4*Math.floor(i/8),.22,3,.24).rotation.z=i%2?1.57:-1.57
    else shape(props,room===6?spike:dot,glow,0,0,0,.04,room===6?.8:.04,.04)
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
function draw(renderer,now,aspect,yaw,pitch,zoom){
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
    lamp.intensity=(room===2&&!solved?32:155)+12*Math.sin(4*t)
    water.position.z=.25*Math.sin(t)
    props.children.forEach((m,i)=>{
      const a=i*17+t
      if(room===2)m.position.set(Math.sin(a)*(3-open*2.6),2+Math.sin(i+t*.7)*1.6,Math.cos(i*4)*4)
      if(room===3)m.position.x=(i%2?1:-1)*(1.9+Math.sin(a*2)*.8+open*3)
      if(room===4)m.position.set(Math.sin(i*42)*5,7-(t*6+i*1.33)%7-open*8,Math.cos(i*3)*6)
      if(room===5)m.position.z=3-Math.floor(i/2)+Math.sin(t)*.85-open*10
      if(room===6)m.position.set(3*Math.sin(i*3),((t*2+i*.63)%3)*(1-open)-open,4*Math.cos(i)-2)
      if(room===7){
        m.position.set(Math.sin(a)*2,2+Math.cos(a*.7)*1.2+open*7,(t*4+i*3.7)%14-6)
        m.children.forEach(w=>w.rotation.y=Math.sin(12*t+i)*.95)
      }
    })
  }
  if(cave.visible){
    camera.rotateY(yaw)
    camera.rotateX(-pitch)
  }
  renderer.render(scene,camera)
}
const pyramid=model.clone()
pyramid.position.set(0,0,0)
pyramid.visible=true
const plaza=grounds.clone()
plaza.visible=true
surface.add(pyramid,plaza)
return {draw,begin:()=>enter(1)}
}
