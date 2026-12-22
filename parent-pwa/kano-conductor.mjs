// Kano Coding Wand BLE notifications. Protocol reference:
// https://github.com/GammaGames/kano_wand/blob/master/kano_wand.py
import {calls,woodenBar} from './nautilus-marimba.js'
const uuid=n=>'64a7'+n+'-f691-4b93-a6f4-0968f5b648f8'
import {strokeTracker} from './saucer-wand.js'
export {strokeTracker}
export function connectConductor(panel,send,options={}){
 const box=document.createElement('div')
 box.innerHTML=`<p><strong>Conduct Nautilus</strong> · Mozart K. 265, theme, first eight bars</p>
 <button type="button" data-w="pair">Connect Kano wand</button>
 <button type="button" data-w="reset">Calibrate again</button>
 <button type="button" data-w="beat">Try a beat</button>
 <button type="button" data-w="start">Restart phrase</button>
 <p role="status">Use a gentle up and down motion. Each downward stroke advances one beat. A wider sweep plays louder. B also conducts.</p>
 <meter aria-label="Conducted beats" min="0" max="16" value="0" style="width:100%"></meter>`
 if(options.onBeat){
  box.querySelector('p').textContent='Kano baton · Calibrate your conducting stroke'
  box.querySelector('meter').max=128
 }
 panel.querySelector('summary').after(box)
 const ui=k=>box.querySelector('[data-w="'+k+'"]')
 const note=s=>box.querySelector('p[role]').textContent=s
 const tracker=strokeTracker(send,note)
 const meter=box.querySelector('meter')
 let device,epoch=0,context,step=0
 const phone=navigator.userAgent.includes('AstrariumPhoneBLE')
 if(phone){
  window.addEventListener('astrarium-kano',e=>{
   const {kind,bytes}=e.detail||{}
   if(kind==='quaternion'&&Array.isArray(bytes)){
    const data=Uint8Array.from(bytes)
    tracker.sample(new DataView(data.buffer))
   }else if(kind==='button'&&bytes?.length)tracker.button(bytes[0])
   else if(kind==='connected'){
    tracker.reset();ui('reset').disabled=false
    note('Raise the wand and press its button, then lower it and press again.')
   }else if(kind==='disconnected'){
    tracker.reset();ui('reset').disabled=true
    note('Wand disconnected. Reconnect using BLE MIDI on the phone toolbar.')
   }
  })
 }
 const active=new Set()
 const enable=()=>{
  if(options.onEnable){options.onEnable();return}
  if(!context)context=new AudioContext()
  context.resume().catch(()=>note('Press Try a beat to enable audio.'))
 }
 // Preserve the written half notes by allowing their second beat to ring.
 const beats=calls.slice(0,4).flatMap(c=>c.keys.length===3?[...c.keys,null]:c.keys)
 function reset(){
  options.onReset?.()
  step=meter.value=0
  for(const source of active)source.stop()
  active.clear()
 }
 function conduct(k,v){
  if(k===85){reset();return}
  if(!v)return
  if(options.onBeat){
   meter.value=(++step)%129
   options.onBeat(v)
   return
  }
  const key=beats[step]
  step=(step+1)%beats.length
  meter.value=step||beats.length
  if(key==null||!context||context.state!=='running'||document.getElementById('little-sound')?.value==='silent')return
  const samples=woodenBar(context.sampleRate,key)
  const buffer=context.createBuffer(1,samples.length,context.sampleRate)
  buffer.copyToChannel(samples,0)
  const source=context.createBufferSource(),gain=context.createGain()
  gain.gain.value=.12+.46*v/127
  source.buffer=buffer;source.connect(gain);gain.connect(context.destination)
  active.add(source);source.onended=()=>active.delete(source);source.start()
 }
 function close(){
  epoch++
  reset()
  const old=device;device=null
  if(old?.gatt?.connected)old.gatt.disconnect()
  ui('pair').disabled=false
  ui('reset').disabled=true
  if(context){context.close().catch(()=>{});context=null}
  note('Wand disconnected. Try a beat to rehearse.')
 }
 ui('reset').disabled=true
 ui('pair').onclick=async()=>{
  if(phone){
   enable()
   location.href='nautilus://kano'
   return
  }
  if(!navigator.bluetooth){note('Bluetooth unavailable here. Use Try a beat or a MIDI controller.');return}
  const session=++epoch
  ui('pair').disabled=true
  try{
   enable()
   const wand=await navigator.bluetooth.requestDevice({filters:[{namePrefix:'Kano-Wand'},{services:[uuid('0011')]}],optionalServices:[uuid('0011'),uuid('0012')]})
   if(session!==epoch)return
   device=wand
   wand.addEventListener('gattserverdisconnected',()=>{if(session===epoch)close()},{once:true})
   const server=await wand.gatt.connect()
   if(session!==epoch){if(device!==wand)server.disconnect();return}
   const observe=async(service,id,fn)=>{
    const s=await server.getPrimaryService(uuid(service))
    const ch=await s.getCharacteristic(uuid(id))
    ch.addEventListener('characteristicvaluechanged',e=>{if(session===epoch)fn(e.target.value)})
    await ch.startNotifications()
   }
   tracker.reset()
   await observe('0011','0002',data=>tracker.sample(data))
   await observe('0012','000d',data=>{if(data.byteLength)tracker.button(data.getUint8(0))})
   if(session===epoch)ui('reset').disabled=false
  }catch{
   if(session===epoch){close();note('Wand connection canceled or unavailable. Wake the Kano Coding Wand and try again.')}
  }
 }
 ui('reset').onclick=()=>{tracker.reset();send(85,127)}
 ui('start').onclick=()=>send(85,127)
 ui('beat').onclick=()=>{enable();send(84,90)}
 window.addEventListener('keydown',e=>{
  if((options.isActive&&!options.isActive())||e.code!=='KeyB'||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.('input,select,textarea,[contenteditable=true]'))return
  enable();send(84,90)
 })
 return {conduct,close,enable}
}
