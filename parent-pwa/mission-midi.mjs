// Every adapter enters the same MIDI 1.0 pipeline. Channel 16 CCs carry
// control gestures. Incoming notes are never echoed to synthesizers.
import {tempoSensor} from './mission-tempo.mjs'
import {connectConductor} from './kano-conductor.mjs'
import {stageCamera} from './puppet-camera.js'
const unit=n=>Math.max(0,Math.min(127,Math.round(n*127)))
export function decodeAtlas(line){
 const voice=/^ASTROMIDI (142|158|190|238) (\d{1,3}) (\d{1,3})$/.exec(line.trim())
 if(voice){
  const bytes=voice.slice(1).map(Number)
  if(bytes[1]>127||bytes[2]>127||(bytes[0]===190&&bytes[1]!==11))return
  return {op:'M',bytes}
 }
 const m=/^ASTRO1 ([HFDSV]) (\d+) (-?\d+) (-?\d+) (\d+) (\d+) 1 ([0-5])$/.exec(line.trim())
 if(!m)return
 const [,op,scene,x,y]=m
 if(op==='H')return {op}
 if(+scene!==1||Math.abs(+x)>100||Math.abs(+y)>100)return
 return {op,x:+x,y:+y}
}
export function pitch(hz,data){
 let power=0
 for(const v of data)power+=v*v
 if(power/data.length<.0004)return
 const size=Math.floor(data.length/2)
 let previous=0
 for(let lag=Math.floor(hz/960);lag<Math.min(size,hz/90);lag++){
  let xy=0,xx=0,yy=0
  for(let i=0;i<size;i++){
   const a=data[i],b=data[i+lag]
   xy+=a*b;xx+=a*a;yy+=b*b
  }
  const score=xy/Math.sqrt(xx*yy||1)
  if(previous>.88&&score<previous)return hz/(lag-1)
  previous=score
 }
}
export function missionMidi(root,receive){
 const panel=document.createElement('details')
 panel.innerHTML=`<summary>Instruments and movement</summary>
 <p>Left or right arrow chooses a side. Up or down changes height. Use a dance mat, gamepad, or two MIDI notes. A key below middle C selects left. Middle C and above select right.</p>
 <div style="display:flex;gap:6px;flex-wrap:wrap">
 <button type="button" data-id="midi">Connect MIDI</button>
 <button type="button" data-id="learn">Learn two pads</button>
 <button type="button" data-id="atlas">Atlas 175C USB</button>
 <button type="button" data-id="camera">Puppet camera</button>
 <button type="button" data-id="mic">Microphone</button>
 <button type="button" data-id="stop">Disconnect devices</button></div>
 <p><label>Microphone action <select data-id="mode"><option value="hit">Percussion tap</option><option value="sing">Sing low or high</option></select></label></p>
 <p>Audio and camera analysis stay in this tab. The USB bridge waits for an ASTRO1 heartbeat, then requests Fly controls. Press left or right of center and release. Use only the Astrarium 175C firmware. Voice firmware can send channel 15 through this cable or through an OS-connected Bluetooth MIDI port. Use one route at a time.</p>
 <p role="status" data-id="status">Touch and keyboard ready.</p>
 <label>Optional MIDI control output <select data-id="out"><option value="">Off</option></select></label>
 <p>Routes virtual controls as channel 16 CCs. Choose a dedicated control port. Hardware MIDI input is never forwarded.</p></details>`
 const tempo=tempoSensor()
 root.append(panel,tempo.panel)
 const el=id=>panel.querySelector('[data-id="'+id+'"]')
 const report=s=>el('status').textContent=s
 let access,learn=null,pads=[],session=0,mic,ctx,frame,serial,reader,writer,beat,locked=false
 const voices=new Map()
 const ports=new Set(),sides=new Map(),last=new Map()
 function voiceHeight(voice){
  return Math.max(.12,Math.min(.88,.5-(voice.note+voice.bend-60)/36))
 }
 function route(bytes,origin='bridge',time=performance.now()){
  if(bytes?.length===1)return tempo.clockMessage(bytes[0],origin,time)
  if(document.hidden||!bytes||bytes.length!==3)return
  const [s,k,v]=bytes
  if(![s,k,v].every(Number.isInteger)||k<0||k>127||v<0||v>127||s>255||s<128)return
  const type=s&240
  // Atlas reserves channel 15 for monophonic voice. The controller sends
  // bend before onset, then expression and pitch changes while held.
  if((s&15)===14&&(type===128||type===144||type===224||(type===176&&k===11))){
   if(locked)return
   const voice=voices.get(origin)||{bend:0,level:0}
   voices.set(origin,voice)
   if(type===128||(type===144&&!v)){
    if(voice.note===k){
     delete voice.note
     receive({kind:'axis',axis:'expression',value:0,origin,bytes:[s,k,v]})
    }
    return
   }
   if(type===224)voice.bend=((v<<7)+k-8192)/4096
   if(type===176)voice.level=v
   if(type===144)voice.note=k
   if(type!==144){
    if(voice.note!==undefined&&type===176)receive({kind:'axis',axis:'expression',value:v/127,origin,bytes:[s,k,v]})
    if(voice.note!==undefined&&type===224)receive({kind:'axis',axis:'y',value:voiceHeight(voice),origin,bytes:[s,k,v]})
    return
   }
  }
  let action
  if(type===144&&v){
   const id=origin+':'+s+':'+k
   if(learn){
    if(!learn.includes(id))learn.push(id)
    if(learn.length===2){pads=learn;learn=null;report('Pads assigned. Left then right.')}
    else report('Now tap a different pad for right.')
    return
   }
   const side=pads.includes(id)?pads.indexOf(id):k<60?0:1
   action={kind:'side',side,note:k,velocity:v}
   if(s===158){action.height=voiceHeight(voices.get(origin));action.expression=v/127}
  }else if(type===176){
   if(k===16||k===17)action={kind:'axis',axis:k===16?'x':'y',value:v/127}
   else if((k===84||k===85)&&v>0)action={kind:'conduct',restart:k===85,velocity:v}
   else if(k===80)action={kind:'side',side:Number(v>=64)}
   else if(k===81&&v>63)action={kind:'hit'}
   else if(k===83&&v<3)action={kind:'audition',index:v-1}
   else if(k===82&&v>63)action={kind:'replay'}
   else if(k===64&&v>63)action={kind:'hit'}
   else if(k===1||k===74){
    const side=v<42?0:v>85?1:null
    const key=origin+':'+k
    if(sides.get(key)===side)return
    sides.set(key,side)
    if(side!==null)action={kind:'side',side}
   }
  }
  if(!action)return
  if(tempo.capture({...action,bytes},origin,time))return
  const now=performance.now(),token=origin+(action.kind==='conduct'?k:'')+action.kind+(action.side??'')
  if(s!==158&&action.kind!=='axis'&&action.kind!=='audition'&&origin!=='Touch'&&now-(last.get(token)??-Infinity)<110)return
  last.set(token,now)
  if(origin!=='Atlas voice'&&!origin.startsWith('MIDI:')&&el('out').value){
   try{access?.outputs.get(el('out').value)?.send([191,action.kind==='side'?80:k,action.kind==='side'?127*action.side:v])}
   catch{el('out').value='';report('Control output disconnected.')}
  }
  if(action.kind==='conduct'){
   if(locked)return
   conductor.conduct(k,v)
   receive({...action,origin,bytes:[s,k,v]})
   return
  }
  if(panel.open)report(origin+' · '+(action.kind==='side'?(action.side?'right':'left'):action.axis? action.axis+' '+v:action.kind))
  receive({...action,origin,bytes:[s,k,v]})
 }
 const cc=(origin,k,v)=>route([191,k,v],origin)
 function point(origin,x,y){
  if(!Number.isFinite(x)||!Number.isFinite(y))return
  cc(origin,16,unit(x));cc(origin,17,unit(y))
  const side=x<.32?0:x>.68?1:null
  if(side!==sides.get(origin)&&side!==null)cc(origin,80,side*127)
  sides.set(origin,side)
 }
 const conductor=connectConductor(panel,(k,v)=>cc('Baton',k,v))
 const camera=stageCamera(p=>point('Camera',p.x,p.y),false)
 el('camera').onclick=camera
 function refresh(){
  for(const port of ports)port.onmidimessage=null
  ports.clear()
  for(const port of access.inputs.values()){
   ports.add(port)
   port.onmidimessage=e=>route(e.data,'MIDI:'+port.id,e.timeStamp)
  }
  const output=el('out'),prior=output.value
  output.replaceChildren(new Option('Off',''))
  for(const p of access.outputs.values())output.add(new Option(p.name,p.id))
  if(access.outputs.has(prior))output.value=prior
  report(ports.size+' MIDI inputs connected.')
 }
 el('midi').onclick=async()=>{
  const run=session
  if(navigator.userAgent.includes('AstrariumPhoneBLE'))
   return report('Use BLE MIDI on the phone toolbar to connect instruments.')
  if(access)return refresh()
  try{
   conductor.enable()
   const a=await navigator.requestMIDIAccess({sysex:false})
   if(run!==session)return
   access=a;access.onstatechange=refresh;refresh()
  }catch{report('MIDI unavailable. Try a supported browser or use arrows.')}
 }
 el('learn').onclick=()=>{
  if(!access&&!navigator.userAgent.includes('AstrariumPhoneBLE'))return report('Connect MIDI first.')
  if(learn){learn=null;report('Learning canceled.');return}
  learn=[];report('Tap the left pad first. Press Learn again to cancel.')
 }
 const keys={ArrowLeft:[80,0],ArrowRight:[80,127],ArrowUp:[17,12],ArrowDown:[17,115],KeyR:[82,127],KeyT:[81,127]}
 window.addEventListener('keydown',e=>{
  if(e.repeat||e.altKey||e.metaKey||e.ctrlKey||!keys[e.code]||e.target.closest?.('select,input,textarea,[contenteditable=true]')||document.querySelector('#puppet-camera[open]'))return
  e.preventDefault();cc('Keys',...keys[e.code])
 })
 const held=new Set()
 function poll(){
  let list
  try{list=navigator.getGamepads?.()}catch{return}
  const next=new Set()
  for(const pad of list||[])if(pad){
   const origin='Gamepad '+pad.index
   for(const [index,k,v] of [[14,80,0],[15,80,127],[12,17,12],[13,17,115],[0,81,127],[1,82,127]]){
    if(!pad.buttons[index]?.pressed)continue
    const name=origin+':'+index
    next.add(name)
    if(!held.has(name))cc(origin,k,v)
   }
   if(pad.axes.length>=2){
    const [x,y]=pad.axes
    if(Math.abs(x)>.35||Math.abs(y)>.35)point(origin,(1+x)/2,(1+y)/2)
    else sides.delete(origin)
   }
  }
  held.clear();for(const k of next)held.add(k)
 }
 setInterval(()=>{if(!document.hidden)poll()},50)
 async function closeAtlas(){
  clearInterval(beat)
  const port=serial,r=reader,w=writer
  serial=reader=writer=null
  sides.delete('Atlas');voices.delete('Atlas voice')
  try{await r?.cancel()}catch{}
  try{r?.releaseLock()}catch{}
  try{w?.releaseLock()}catch{}
  try{await port?.close()}catch{}
 }
 el('atlas').onclick=async()=>{
  if(serial)return report('USB already open. Disconnect first.')
  const run=session
  let port
  el('atlas').disabled=true
  try{
   port=await navigator.serial.requestPort()
   if(session!==run)return
   await port.open({baudRate:115200})
   if(session!==run){await port.close();return}
   serial=port;reader=port.readable.getReader()
   report('Waiting for the 175C heartbeat…')
   const decoder=new TextDecoder()
   let line=''
   while(port===serial){
    const {value,done}=await reader.read()
    if(done||port!==serial)break
    const lines=(line+decoder.decode(value,{stream:true})).split('\n')
    line=lines.pop().slice(-160)
    for(const row of lines){
     const packet=decodeAtlas(row)
     if(!packet)continue
     if(!writer&&packet.op==='H'){
      writer=port.writable.getWriter()
      const link=()=>{if(writer&&writer.desiredSize>0)writer.write(new TextEncoder().encode('ASTRO1 1 0 1 0 0 0 -1 0\n')).catch(()=>{if(port===serial)closeAtlas()})}
      link();beat=setInterval(link,800)
      report('Atlas connected. Use Fly steering.')
     }
     if(!writer)continue
     if(tempo.atlas(packet.op))continue
     if(packet.op==='M')route(packet.bytes,'Atlas voice')
     if(['F','D'].includes(packet.op))point('Atlas',.5+packet.x/200,.5-packet.y/200)
     if(packet.op==='S')sides.delete('Atlas')
     if(packet.op==='V')cc('Atlas',80,packet.x%2?127:0)
    }
   }
  }catch{if(run===session)report('Atlas USB unavailable. Check the selected port.')}
  finally{if(port&&serial===port)await closeAtlas();el('atlas').disabled=false}
 }
 function closeMic(){
  cancelAnimationFrame(frame);mic?.getTracks().forEach(t=>t.stop());mic=null
  ctx?.close().catch(()=>{});ctx=null;el('mic').disabled=false
 }
 el('mic').onclick=async()=>{
  const run=session
  el('mic').disabled=true
  try{
   ctx=new AudioContext();await ctx.resume()
   const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,autoGainControl:false}})
   if(run!==session){stream.getTracks().forEach(t=>t.stop());return}
   mic=stream
   const analyser=ctx.createAnalyser()
   analyser.fftSize=2048
   ctx.createMediaStreamSource(stream).connect(analyser)
   const data=new Float32Array(analyser.fftSize)
   let armed=true,count=0,previous,then=0
   report('Microphone active. Pause between gestures.')
   function listen(now){
    frame=requestAnimationFrame(listen)
    if(now-then<40)return
    then=now
    analyser.getFloatTimeDomainData(data)
    const rms=Math.sqrt(data.reduce((n,x)=>n+x*x,0)/data.length)
    if(rms<.014){armed=true;count=0;return}
    if(!armed||locked)return
    if(el('mode').value==='hit'){
     if(rms>.075){cc('Percussion',81,127);armed=false}
    }else{
     const hz=pitch(ctx.sampleRate,data)
     if(!hz){count=0;return}
     const high=hz>=262
     count=high===previous?count+1:1;previous=high
     if(count>=4){cc('Voice',80,high?127:0);armed=false}
    }
   }
   frame=requestAnimationFrame(listen)
  }catch{if(run===session){closeMic();report('Microphone unavailable. Tap instead.')}}
 }
 function stop(){
  tempo.stop();conductor.close();session++;voices.clear();closeMic();closeAtlas();camera.stop()
  for(const port of ports)port.onmidimessage=null
  ports.clear()
  if(access)access.onstatechange=null
  access=null;learn=null;el('out').replaceChildren(new Option('Off',''));report('Devices disconnected.')
 }
 el('stop').onclick=stop
 window.addEventListener('pagehide',stop)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 window.addEventListener('astrarium-midi',e=>route(e.detail,e.source||'Bridge'))
 return {route,point,stop,tempo,
   move(x,y){cc('Touch',16,unit(x));cc('Touch',17,unit(y))},
   audition(index){cc('Touch',83,index+1)},
   lockMic(value){locked=value;if(value)voices.clear()},tap(side){cc('Touch',80,side?127:0)}}
}
