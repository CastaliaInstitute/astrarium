// Optional listening break on the projection. No controls on the child's screen.
export function listeningTurn(input,finish){
 const glow=document.createElement('div')
 glow.style.cssText='position:fixed;inset:0;pointer-events:none;transition:opacity .15s;opacity:0'
 document.body.append(glow)
 let context,example,active=false,side,waiting=false,timer,source,hold
 function clear(){
  clearTimeout(timer)
  if(source){source.onended=null;source.stop();source=null}
  glow.style.opacity='0'
  input.lockMic(false)
 }
 function stop(){clear();active=waiting=false}
 function leave(){stop();finish()}
 function enable(kind){
  stop();example=null
  if(!kind)return false
  try{
   context??=new AudioContext()
   context.resume().catch(()=>{example=null;if(active)leave()})
   example=JSON.parse(document.getElementById('little-samples').textContent)[kind]
  }catch{return false}
  return !!example
 }
 function play(i,next){
  clear()
  input.lockMic(true)
  waiting=false
  const data=Uint8Array.from(atob(example[i===-1||i===side?0:1]),c=>c.charCodeAt(0))
  const pcm=new Int16Array(data.buffer),buffer=context.createBuffer(1,pcm.length,24000)
  buffer.getChannelData(0).set(Float32Array.from(pcm,v=>v/32768))
  source=context.createBufferSource()
  source.buffer=buffer;source.connect(context.destination)
  const x=i===-1?50:i?90:10
  glow.style.background='radial-gradient(ellipse 34% 50% at '+x+'% 52%,rgba(255,243,162,.85),transparent)'
  glow.style.opacity='1'
  source.onended=()=>{
   source=null;glow.style.opacity='0'
   timer=setTimeout(next,450)
  }
  source.start()
 }
 function ready(){
  input.lockMic(false);waiting=true
  if(!hold)timer=setTimeout(leave,9000)
 }
 function replay(){
  play(-1,()=>play(0,()=>play(1,ready)))
 }
 function start(wait){
  if(!example||context.state!=='running')return false
  side=Number(Math.random()>.5);hold=wait;active=true;replay()
  return true
 }
 function accept(e){
  if(!active)return false
  if(e.kind==='replay')replay()
  else if(waiting&&e.kind==='side')play(e.side,e.side===side?leave:ready)
  else if(waiting&&e.kind==='hit')leave()
  return true
 }
 return {enable,start,accept,stop,leave,get active(){return active},get waiting(){return waiting}}
}
