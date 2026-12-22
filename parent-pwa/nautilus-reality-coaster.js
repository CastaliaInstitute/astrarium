import * as T from './vendor/three.module.js'

const names=['C','D','E','F','G','A','B']
const pitches=[60,62,64,65,67,69,71]
import {routes} from './saucer-coaster-routes.js'
const degree=n=>Math.floor(n/12)*7+[0,0,1,1,2,3,3,4,4,5,5,6][n%12]
const noteName=n=>names[degree(n)%7]
export function createRealityCoaster(scene,root,ship,floor){
 const group=new T.Group();group.visible=false;scene.add(group)
 const hud=document.createElement('section')
 hud.id='coasterHud';hud.hidden=true
 hud.style.cssText='position:absolute;z-index:12;left:12px;bottom:12px;max-width:min(560px,94%);padding:12px;border:1px solid #58798b;border-radius:12px;background:#092035ed;color:#fff1d4;font:14px system-ui'
 hud.innerHTML='<strong>Musical Staff Coaster</strong><div data-info role="status"></div><div data-next></div><div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px"><select aria-label="Coaster route"></select><button data-play>Start ride</button><button data-reset>Reset</button><button data-midi>Connect MIDI</button><select data-output aria-label="Synth output"><option value="">Browser synth</option></select><button data-exit>Exit coaster</button></div><div style="display:flex;align-items:center;gap:8px;margin-top:8px"><button data-down aria-label="Fly down">↓</button><input data-alt type="range" aria-label="Flight height" style="flex:1;min-width:70px"><button data-up aria-label="Fly up">↑</button><span data-height></span></div><div data-pads style="display:flex;gap:5px;margin-top:8px"></div>'
 root.append(hud)
 const q=s=>hud.querySelector(s),select=q('select'),info=q('[data-info]')
 routes.forEach((r,i)=>select.add(new Option(r.name,String(i))))
 const material=(color,emissive=0)=>new T.MeshStandardMaterial({color,emissive,metalness:.35,roughness:.4})
 const brass=material(0xe2b366,0x302007),cyan=material(0x6fd8ef,0x113b48),gold=material(0xffe298,0x664211),steel=material(0x557184)
 const headGeo=new T.SphereGeometry(1,18,12)
 let active=false,playing=false,finished=false,route=routes[0],distance=-15,baseY=0,markers=[],symbols=[],points=0,lastNote=-1,midi,audio,heard=-1
 const spacing=32,gap=1.65
 const height=x=>baseY+11+9*Math.sin(Math.max(0,x)/67)*(Math.min(1,Math.max(0,x)/32))
 const offset=n=>(degree(n)-degree(route.bass?50:71))*gap/2
 const yAt=i=>height(i*spacing)+offset(route.notes[i])
 // Flight height is relative to the curved staff at the current position.
 let pilot=0,target=0,axis=0,holdUp=false,holdDown=false,history=[]
 let caught=[],minimum=0,maximum=0
 const behindPoint=new T.Vector3(),aheadPoint=new T.Vector3()
 const sounding=new Map(),output=q('[data-output]')
 function releaseNotes(){
  for(const [n,voice] of sounding){
   clearTimeout(voice.timer)
   if(voice.port){try{voice.port.send([0x80,n,0])}catch{}}
   if(voice.gain&&audio){
    const t=audio.currentTime
    voice.gain.gain.cancelScheduledValues(t)
    voice.gain.gain.setTargetAtTime(.001,t,.012)
    for(const osc of voice.oscillators){try{osc.stop(t+.07)}catch{}}
   }
  }
  sounding.clear()
 }
 function synthNote(n,duration=.72){
  const prior=sounding.get(n)
  if(prior){
   clearTimeout(prior.timer)
   if(prior.port){try{prior.port.send([0x80,n,0])}catch{}}
   if(prior.gain&&audio){
    const t=audio.currentTime
    prior.gain.gain.cancelScheduledValues(t)
    prior.gain.gain.setTargetAtTime(.001,t,.01)
    for(const osc of prior.oscillators){try{osc.stop(t+.06)}catch{}}
   }
   sounding.delete(n)
  }
  const port=midi?.outputs.get(output.value)
  if(port&&port.state==='connected'){
   try{
    port.send([0x90,n,100])
    const timer=setTimeout(()=>{
     try{port.send([0x80,n,0])}catch{}
     sounding.delete(n)
    },duration*1000)
    sounding.set(n,{port,timer});return
   }catch{}
  }
  try{
   audio??=new AudioContext()
   if(audio.state==='suspended')audio.resume()
   const t=audio.currentTime,gain=audio.createGain(),oscillators=[]
   gain.gain.setValueAtTime(.001,t)
   gain.gain.exponentialRampToValueAtTime(.16,t+.018)
   gain.gain.exponentialRampToValueAtTime(.075,t+.19)
   gain.gain.setValueAtTime(.075,t+duration)
   gain.gain.exponentialRampToValueAtTime(.001,t+duration+.12)
   gain.connect(audio.destination)
   for(const [multiple,level] of [[1,.8],[2,.17],[3,.06]]){
    const osc=audio.createOscillator(),partial=audio.createGain()
    osc.type='sine';osc.frequency.value=440*2**((n-69)/12)*multiple
    partial.gain.value=level;osc.connect(partial);partial.connect(gain)
    osc.start(t);osc.stop(t+duration+.14);oscillators.push(osc)
   }
   const timer=setTimeout(()=>{sounding.delete(n);gain.disconnect()},(duration+.16)*1000)
   sounding.set(n,{gain,oscillators,timer})
  }catch{}
 }
 const ribbonColors=[0x48a8be,0x60bdcc,0x85d6da,0xb8dacc,0xe8bc74]
 const ribbons=ribbonColors.map(c=>new T.MeshStandardMaterial({
  color:c,emissive:c,emissiveIntensity:.1,metalness:.15,roughness:.45,side:T.DoubleSide,
  transparent:true,opacity:.14,depthWrite:false
 }))
 const edges=ribbonColors.map(c=>{
  const edge=material(c,c)
  edge.transparent=true;edge.opacity=.32;edge.depthWrite=false
  return edge
 })
 const alt=q('[data-alt]'),heightReadout=q('[data-height]')
 function setFlightNote(n){
  if(!active)return
  const matches=[]
  for(let octave=0;octave<11;octave++){
   const candidate=octave*12+n%12
   if(candidate>127)continue
   const value=offset(candidate)
   if(value>=minimum-.01&&value<=maximum+.01)matches.push(value)
  }
  if(!matches.length)return
  target=matches.reduce((a,b)=>Math.abs(a-pilot)<Math.abs(b-pilot)?a:b)
 }
 function recordFlight(){
  history.push({x:distance,y:ship.position.y})
  while(history.length>2&&history[1].x<distance-75)history.shift()
  const x=distance-46
  let y=ship.position.y
  for(let i=1;i<history.length;i++){
   if(history[i].x<x)continue
   const a=history[i-1],b=history[i],f=Math.max(0,Math.min(1,(x-a.x)/(b.x-a.x||1)))
   y=T.MathUtils.lerp(a.y,b.y,f);break
  }
  behindPoint.set(-46,y-ship.position.y,0)
  aheadPoint.set(24,height(distance+24)-height(distance),0)
 }

 function mesh(geometry,mat,parent=group){
  const m=new T.Mesh(geometry,mat);parent.add(m);return m
 }
 function tube(pts,r,mat){
  return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),Math.max(8,pts.length*2),r,8,false),mat)
 }
 function tag(text){
  const c=document.createElement('canvas');c.width=256;c.height=96
  const g=c.getContext('2d');g.fillStyle='#092035e8';g.beginPath();g.roundRect(4,4,248,88,18);g.fill()
  g.fillStyle='#ffe4a4';g.font='bold 54px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(text,128,48)
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace
  const s=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false}))
  s.scale.set(6,2.25,1);group.add(s);return s
 }
 function clear(){
  group.traverse(o=>{
   if(o.geometry&&o.geometry!==headGeo)o.geometry.dispose()
   if(o.isSprite){o.material.map?.dispose();o.material.dispose()}
  });group.clear();markers=[];symbols=[]
 }
 function build(){
  clear();route=routes[+select.value]
  const end=(route.notes.length-1)*spacing+26
  // Each staff line is a broad ribbon with illuminated edges.
  for(let l=-2;l<=2;l++){
   const positions=[],indices=[],left=[],right=[]
   let j=0
   for(let x=-30;x<=end+5;x+=3){
    const y=height(x)+l*gap
    positions.push(x,y,-1.2,x,y,1.2)
    left.push(new T.Vector3(x,y,-1.2));right.push(new T.Vector3(x,y,1.2))
    if(j){const k=j*2;indices.push(k-2,k-1,k,k-1,k+1,k)}
    j++
   }
   const surface=new T.BufferGeometry()
   surface.setIndex(indices)
   surface.setAttribute('position',new T.Float32BufferAttribute(positions,3))
   surface.computeVertexNormals();mesh(surface,ribbons[l+2])
   tube(left,.085,edges[l+2]);tube(right,.085,edges[l+2])
  }
  for(let x=-24;x<end;x+=spacing){
   const y=height(x)
   const foot=floor(x,0)
   if(!Number.isFinite(foot)||foot>y-2)continue
   const post=mesh(new T.CylinderGeometry(.19,.3,y-foot+4,10),steel)
   post.position.set(x,(y+foot-4)/2,0)
  }
  // A gateway stands at terrain level at the boarding end of the staff.
  const ground=floor(-18,0)
  const entryY=Number.isFinite(ground)?ground:baseY
  const arch=[]
  for(let i=0;i<=20;i++){
   const a=Math.PI*i/20
   arch.push(new T.Vector3(-18,entryY+1+20*Math.sin(a),9*Math.cos(a)))
  }
  tube(arch,.58,brass)
  const entrance=tag('Nautilus');entrance.position.set(-18,entryY+23,0)
  route.notes.forEach((n,i)=>{
   const x=i*spacing,y=yAt(i)
   // Keep the whole quarter note upright in the chase view.
   const symbol=new T.Group()
   symbol.position.set(x,y,1.6);group.add(symbol)
   const head=mesh(headGeo,cyan,symbol)
   head.scale.set(1.15,.67,.2);head.rotation.z=.22
   const stem=mesh(new T.CylinderGeometry(.11,.11,4,8),cyan,symbol)
   stem.position.set(.92,1.9,0)
   symbols.push({symbol,stem})
   const delta=degree(n)-degree(route.bass?50:71)
   for(let d=6;d<=Math.abs(delta);d+=2){
    const ly=height(x)+Math.sign(delta)*d*gap/2
    tube([new T.Vector3(x-1.8,ly,0),new T.Vector3(x+1.8,ly,0)],.1,brass)
   }
   const label=tag(noteName(n));label.position.set(x,y+5,0)
   markers.push(head)
  })
  reset()
 }
 function reset(){
  releaseNotes()
  distance=-15;playing=finished=false;points=0;lastNote=-1;heard=-1
  markers.forEach(m=>m.material=cyan)
  symbols.forEach(({stem})=>stem.material=cyan)
  caught=route.notes.map(()=>false)
  minimum=Math.min(...route.notes.map(offset))-gap
  maximum=Math.max(...route.notes.map(offset))+gap
  pilot=target=offset(route.notes[0]);axis=0;holdUp=holdDown=false;history=[]
  alt.min=minimum;alt.max=maximum;alt.step=.05;alt.value=pilot

  q('[data-play]').textContent='Start ride'
  info.textContent=route.name+' · Start the ride and fly through the notes.'
 }
 function enter(){
  baseY=floor(0,0)
  if(!Number.isFinite(baseY))baseY=0
  active=true;group.visible=true;hud.hidden=false;build()
 }
 function leave(){
  releaseNotes();active=playing=false;group.visible=false;hud.hidden=true
 }
 function sound(n,volume=.08){
  try{
   audio??=new AudioContext()
   if(audio.state==='suspended')audio.resume()
   const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain()
   o.type='triangle';o.frequency.value=440*2**((n-69)/12)
   g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(volume,t+.015)
   g.gain.exponentialRampToValueAtTime(.001,t+.36)
   o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.38)
  }catch{}
 }
 function playNote(n){
  if(!active)return
  setFlightNote(n)
  if(!playing)sound(n,.055)
 }
 function update(dt,flightInput=0){
  if(!active)return null
  const previous=distance
  if(playing){
   distance+=dt*15
   const lift=Math.max(-1,Math.min(1,flightInput)) || Number(holdUp||axis>0)-Number(holdDown||axis<0)
   if(lift)target=Math.max(minimum,Math.min(maximum,target+lift*8*dt))
   pilot+=Math.max(-10*dt,Math.min(10*dt,target-pilot))
   alt.value=pilot
   route.notes.forEach((n,i)=>{
    const x=i*spacing
    // Check the swept interval so a slow frame cannot skip a note.
    if(caught[i]||x<previous-7||x>distance+7)return
    if(Math.abs(pilot-offset(n))>gap*.38)return
    caught[i]=true;markers[i].material=gold;symbols[i].stem.material=gold;points++
    info.textContent='Caught '+noteName(n)+' · '+points+' / '+route.notes.length
   })
   route.notes.forEach((n,i)=>{
    const x=i*spacing
    if(i>heard&&previous<x&&distance>=x){
     heard=i;synthNote(n)
    }
   })
   if(distance>(route.notes.length-1)*spacing+14){
    playing=false;finished=true;releaseNotes();q('[data-play]').textContent='Ride again'
    info.textContent='Route complete · '+points+' signals caught.'
   }
  }
  ship.position.set(distance,height(distance)+pilot+3.8,0)
  const slope=(height(distance+1)-height(distance-1))/2
  const dir=new T.Vector3(1,slope+(target-pilot)*.035,0).normalize()
  const side=new T.Vector3().crossVectors(dir,new T.Vector3(0,1,0)).normalize()
  const up=new T.Vector3().crossVectors(side,dir).normalize()
  ship.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(dir,up,side))
  recordFlight()
  const next=route.notes.findIndex((_,i)=>i*spacing>=distance-7&&!caught[i])
  q('[data-next]').textContent=next<0?'End of staff':'Next note · '+noteName(route.notes[next])+' · '+points+' caught'
  heightReadout.textContent='Height '+Math.round(pilot*10)/10
  return {heading:Math.PI/2,speed:playing?15:0,height:Math.max(0,ship.position.y-baseY),coaster:{behind:behindPoint,ahead:aheadPoint}}
 }
 q('[data-play]').onclick=()=>{
  if(finished)reset()
  playing=!playing
  if(!playing)releaseNotes()
  if(playing){try{audio??=new AudioContext();audio.resume()}catch{}}
  q('[data-play]').textContent=playing?'Pause':'Resume'
  info.textContent=playing?'Fly up or down to catch the approaching notes.':'Ride paused.'
 }
 q('[data-reset]').onclick=reset
 select.onchange=build
 q('[data-exit]').onclick=()=>{leave();onExit?.()}
 let onExit
 const pads=q('[data-pads]')
 pitches.forEach((n,i)=>{
  const b=document.createElement('button');b.textContent=(i+1)+' '+names[i]
  b.onclick=()=>playNote(n);pads.append(b)
 })
 alt.oninput=()=>{target=Number(alt.value)}
 for(const [selector,direction] of [['[data-up]',1],['[data-down]',-1]]){
  const button=q(selector)
  button.onpointerdown=e=>{
   e.preventDefault();button.setPointerCapture(e.pointerId)
   if(direction>0)holdUp=true;else holdDown=true
  }
  const release=()=>{if(direction>0)holdUp=false;else holdDown=false}
  button.onpointerup=release;button.onpointercancel=release;button.onlostpointercapture=release
 }
 window.addEventListener('keyup',e=>{
  if(e.code==='ArrowUp')axis=axis>0?0:axis
  if(e.code==='ArrowDown')axis=axis<0?0:axis
 },true)
 window.addEventListener('blur',()=>{axis=0;holdUp=holdDown=false})
 window.addEventListener('keydown',e=>{
  if(active&&['ArrowUp','ArrowDown'].includes(e.code)&&!e.target.closest?.('input,select,textarea')){
   e.preventDefault();e.stopImmediatePropagation();axis=e.code==='ArrowUp'?1:-1;return
  }
  if(!active||e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('select,input,textarea'))return
  const i=Number(e.key)-1
  if(i>=0&&i<7){e.preventDefault();e.stopImmediatePropagation();playNote(pitches[i])}
 },true)
 window.addEventListener('astrarium-midi',e=>{
  const [s,n,v]=e.detail||[]
  if((s&240)===144&&v>0)playNote(n)
 })
 output.onchange=releaseNotes
 window.addEventListener('pagehide',releaseNotes)
 q('[data-midi]').onclick=async()=>{
  if(navigator.userAgent.includes('AstrariumPhoneBLE')){
   info.textContent='Connect instruments with BLE MIDI on the phone toolbar.';return
  }
  try{
   midi??=await navigator.requestMIDIAccess()
   const refresh=()=>{
    const previous=output.value
    output.replaceChildren(new Option('Browser synth',''))
    for(const port of midi.outputs.values())output.add(new Option(port.name||port.id,port.id))
    if(midi.outputs.has(previous))output.value=previous
    for(const port of midi.inputs.values())port.onmidimessage=e=>{
     const [s,n,v]=e.data
     if((s&240)===144&&v>0)playNote(n)
    }
   }
   refresh();midi.onstatechange=refresh
   info.textContent=midi.inputs.size+' MIDI inputs connected.'
  }catch{info.textContent='MIDI unavailable in this browser. Use the note pads.'}
 }
 function faceCamera(camera){
  for(const {symbol} of symbols)symbol.quaternion.copy(camera.quaternion)
 }
 return {enter,leave,update,playNote,faceCamera,get active(){return active},set onExit(fn){onExit=fn}}
}
