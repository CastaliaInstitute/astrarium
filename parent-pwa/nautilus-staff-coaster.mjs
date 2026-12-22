import * as T from './vendor/three.module.js'
import {createNautilus,hullLengthScale} from './nautilus-engine.js'
import {missionMidi} from './mission-midi.mjs'
const $=id=>document.getElementById(id)
const names=['C','D','E','F','G','A','B']
const routes=[
 {name:'Treble Hills',notes:[60,62,64,65,67,65,64,62,60,64,67,69,67,64,62,60]},
 {name:'Octave Falls',notes:[72,71,69,67,65,64,62,60,62,64,65,67,69,71,72,67]},
 {name:'Arpeggio Loop',notes:[60,64,67,72,67,64,60,67,62,65,69,74,69,65,62,60]},
 {name:'Bass Tunnels',bass:true,notes:[48,50,52,55,57,55,52,50,48,52,55,60,55,52,50,48]}
]
routes.forEach((r,i)=>$('route').add(new Option(r.name,String(i))))
const scene=new T.Scene()
scene.background=new T.Color(0x142d43)
scene.fog=new T.FogExp2(0x142d43,.012)
const camera=new T.PerspectiveCamera(48,1,.1,280)
const renderer=new T.WebGLRenderer({antialias:true,alpha:false})
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
$('world').prepend(renderer.domElement)
scene.add(new T.HemisphereLight(0xd1efff,0x65516c,2.1))
const sun=new T.DirectionalLight(0xffdf9d,2.7);sun.position.set(8,25,12);scene.add(sun)
const boat=createNautilus()
boat.setPaint('nautilus');boat.updateLandingGear(false);boat.setUnderway(true)
const vehicle=new T.Group()
boat.ship.scale.set(.72*hullLengthScale,.72,.72)
vehicle.add(boat.ship);scene.add(vehicle)
const track=new T.Group();scene.add(track)
const lineMat=new T.MeshStandardMaterial({color:0xe4b86c,metalness:.55,roughness:.3,emissive:0x392608})
const noteMat=new T.MeshStandardMaterial({color:0x76d9ef,emissive:0x164a59,metalness:.2,roughness:.35})
const hitMat=new T.MeshStandardMaterial({color:0xffdb82,emissive:0x69410e})
const stemMat=new T.MeshStandardMaterial({color:0xe3e7d7})
const supportMat=new T.MeshStandardMaterial({color:0x44687c,metalness:.6,roughness:.5})
const sphere=new T.SphereGeometry(1,20,12)
const markers=[]
const spacing=7,railGap=.64
let route=routes[0],duration=0,elapsed=0,run='ready',last=0,points=0,judged=[],audio
const status=s=>$('status').textContent=s
const base=x=>2.9*Math.sin(x*.068)+1.15*Math.sin(x*.13)
function degree(n){return Math.floor(n/12)*7+[0,0,1,1,2,3,3,4,4,5,5,6][((n%12)+12)%12]}
function offset(n){return (degree(n)-degree(route.bass?50:71))*railGap/2}
// Middle lines are B4 in treble and D3 in bass.
function noteY(i){return base(i*spacing)+offset(route.notes[i])}
function label(text,color='#f6dfab'){
 const c=document.createElement('canvas');c.width=256;c.height=128
 const g=c.getContext('2d');g.font='bold 66px system-ui';g.textAlign='center';g.textBaseline='middle'
 g.fillStyle='#071b2ddd';g.beginPath();g.roundRect(12,12,232,104,20);g.fill()
 g.fillStyle=color;g.fillText(text,128,66)
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
 const sprite=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false}))
 sprite.scale.set(2.4,1.2,1);return sprite
}
function tube(points,r,mat,group=track){
 const curve=new T.CatmullRomCurve3(points)
 const mesh=new T.Mesh(new T.TubeGeometry(curve,Math.max(8,points.length*2),r,8,false),mat)
 group.add(mesh);return mesh
}
function clearTrack(){
 track.traverse(o=>{
  if(o.geometry&&o.geometry!==sphere)o.geometry.dispose()
  if(o.isSprite){o.material.map?.dispose();o.material.dispose()}
 })
 track.clear();markers.length=0
}
function build(){
 clearTrack();route=routes[+$('route').value]
 const end=(route.notes.length-1)*spacing+13
 for(let line=-2;line<=2;line++){
  const pts=[]
  for(let x=-14;x<=end+2;x+=2)pts.push(new T.Vector3(x,base(x)+line*railGap,0))
  tube(pts,.065,lineMat)
 }
 for(let x=-10;x<end;x+=spacing){
  const post=new T.Mesh(new T.CylinderGeometry(.09,.15,9,8),supportMat)
  post.position.set(x,base(x)-5,0);track.add(post)
  tube([new T.Vector3(x,base(x)-2,0),new T.Vector3(x,base(x)-4,1.5)],.07,supportMat)
 }
 route.notes.forEach((n,i)=>{
  const x=i*spacing,y=noteY(i),group=new T.Group()
  const head=new T.Mesh(sphere,noteMat);head.scale.set(.49,.3,.32);head.rotation.z=.28
  group.add(head)
  const stem=new T.Mesh(new T.CylinderGeometry(.055,.055,1.8,8),stemMat)
  stem.position.set(.38,.88,0);group.add(stem)
  const delta=(degree(n)-degree(route.bass?50:71))
  if(Math.abs(delta)>4){
   for(let d=6;d<=Math.abs(delta);d+=2){
    const yLedger=base(x)+Math.sign(delta)*d*railGap/2
    tube([new T.Vector3(x-.72,yLedger,0),new T.Vector3(x+.72,yLedger,0)],.045,lineMat)
   }
  }
  group.position.set(x,y,.12);track.add(group)
  const tag=label(names[((degree(n)%7)+7)%7]);tag.position.set(x,y+2.7,.2);track.add(tag)
  markers.push({head,tag})
 })
 const clef=label(route.bass?'𝄢':'𝄞')
 clef.position.set(-5,base(-5)+.2,.3);clef.scale.set(2.5,3.3,1);track.add(clef)
 $('location').textContent=route.name
 duration=(route.notes.length-1)*spacing+9
 reset()
}
// A field of distant points gives the track depth without hiding the staff.
const stars=new T.BufferGeometry(),coords=[]
for(let i=0;i<950;i++){
 const a=i*2.399963,r=35+((i*73)%110)
 coords.push(Math.cos(a)*r+50,((i*37)%90)-30,Math.sin(a)*r-40)
}
stars.setAttribute('position',new T.Float32BufferAttribute(coords,3))
scene.add(new T.Points(stars,new T.PointsMaterial({color:0xa8d9e8,size:.22,fog:false})))
function reset(){
 run='ready';elapsed=0;points=0;judged=route.notes.map(()=>false)
 $('ride').textContent='Start ride';$('pause').disabled=true;$('pause').textContent='Pause'
 $('route').disabled=false;$('speed').disabled=false
 $('score').textContent='Signals · 0';$('progress').value=0
 markers.forEach(m=>{m.head.material=noteMat;m.tag.visible=$('labels').checked})
 status('Choose a route and start the Nautilus.')
 place(0)
}
function place(distance){
 const u=Math.max(0,Math.min(route.notes.length-1,distance/spacing))
 const i=Math.floor(u),j=Math.min(i+1,route.notes.length-1),f=u-i
 const y=noteY(i)*(1-f)+noteY(j)*f
 const x=distance
 vehicle.position.set(x,y+1.15,0)
 const slope=(noteY(j)-noteY(i))/spacing
 vehicle.rotation.z=Math.atan(slope)*.65
 const camX=x+7,camY=y+6
 camera.position.set(camX,camY,15)
 camera.lookAt(x+4,y+.2,0)
 const next=Math.min(route.notes.length-1,Math.ceil(u))
 $('next').textContent='Next · '+names[((degree(route.notes[next])%7)+7)%7]
}
function beep(n){
 try{
  audio??=new AudioContext();if(audio.state==='suspended')audio.resume()
  const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain()
  o.type='triangle';o.frequency.value=440*2**((n-69)/12)
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.12,t+.015)
  g.gain.exponentialRampToValueAtTime(.001,t+.28)
  o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.3)
 }catch{}
}
function playNote(n){
 if(run!=='riding')return
 const distance=elapsed*Number($('speed').value)*4
 let best=-1,error=Infinity
 route.notes.forEach((target,i)=>{
  if(judged[i]||target%12!==n%12)return
  const d=Math.abs(i*spacing-distance)
  if(d<error){best=i;error=d}
 })
 if(best<0||error>2.1){status('Listen for the next marker.');return}
 judged[best]=true;points++;markers[best].head.material=hitMat
 $('score').textContent='Signals · '+points
 status('Signal caught · '+names[((degree(n)%7)+7)%7]);beep(n)
}
function frame(time){
 const dt=last?Math.min(.05,(time-last)/1000):0;last=time
 if(run==='riding'){
  elapsed+=dt
  const distance=elapsed*Number($('speed').value)*4
  route.notes.forEach((_,i)=>{
   if(!judged[i]&&distance-i*spacing>2.1){judged[i]=true;markers[i].head.material=supportMat}
  })
  $('progress').value=Math.min(1,distance/duration)
  if(distance>=duration){
   run='finished';$('ride').textContent='Ride again';$('pause').disabled=true
   $('route').disabled=false;$('speed').disabled=false
   status('Route complete · '+points+' of '+route.notes.length+' signals caught.')
  }
  place(distance)
 }
 renderer.render(scene,camera);requestAnimationFrame(frame)
}
function resize(){
 const w=$('world').clientWidth,h=$('world').clientHeight
 if(!w||!h)return
 renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix()
}
new ResizeObserver(resize).observe($('world'))
$('ride').onclick=()=>{
 if(run==='finished')reset()
 if(run==='riding')return
 run='riding';$('ride').textContent='Riding';$('pause').disabled=false;$('pause').textContent='Pause'
 $('route').disabled=true;$('speed').disabled=true;status('Follow the staff and play each marker.')
}
$('pause').onclick=()=>{
 if(run==='riding'){run='paused';$('pause').textContent='Resume';status('Paused.')}
 else if(run==='paused'){run='riding';$('pause').textContent='Pause';status('Ride resumed.')}
}
$('reset').onclick=reset
$('route').onchange=build
$('labels').onchange=()=>markers.forEach(m=>m.tag.visible=$('labels').checked)
for(let i=0;i<7;i++){
 const b=document.createElement('button');b.textContent=(i+1)+' · '+names[i]
 b.onclick=()=>playNote([60,62,64,65,67,69,71][i]);$('pads').append(b)
}
window.addEventListener('keydown',e=>{
 if(e.repeat||e.altKey||e.metaKey||e.ctrlKey||e.target.closest?.('input,select,textarea'))return
 const i=Number(e.key)-1
 if(i>=0&&i<7){e.preventDefault();playNote([60,62,64,65,67,69,71][i])}
})
missionMidi($('devices'),e=>{if(e.kind==='side'&&e.note!==undefined)playNote(e.note)})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&run==='riding')$('pause').click()})
build();resize();requestAnimationFrame(frame)
