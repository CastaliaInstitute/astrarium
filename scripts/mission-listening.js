// An adult operates the rehearsal. Children can listen without seeing labels.
let context,source,round=0,handleInput
const input=Inputs.missionMidi(document.getElementById('devices'),event=>handleInput?.(event))
function quiet(){
 if(source){source.onended=null;source.stop();source=null}
 input.lockMic(false)
 round++
}
function listening(root,g){
 quiet()
 handleInput=null
 if(!g)return
 const box=add(root,'div','');box.className='box'
 add(box,'small','Musical puzzle   /   '+g.title)
 add(box,'p',g.scene)
 add(box,'strong',g.question)
 add(box,'p','Play the call, then both possibilities. Wait for a look, point or gesture. The adult confirms the choice.')
 const buttons=add(box,'div','')
 buttons.style.cssText='display:flex;flex-wrap:wrap;gap:6px'
 const status=add(box,'p','')
 status.setAttribute('aria-live','polite')
 const reply=add(box,'div','')
 const turn=add(box,'div','')
 turn.style.cssText=buttons.style.cssText
 let match,heard
 function reset(){
   quiet();match=Math.random()<.5?0:1;heard=new Set()
   status.textContent='Ready to listen.'
   reply.replaceChildren()
   update()
 }
 function update(){
   for(const [i,b] of [...buttons.children].entries())b.disabled=i!==0&&!heard.has(-1)
   for(const [i,b] of [...turn.children].entries())b.disabled=i<2&&(heard.size<3||!!source)
 }
 async function hear(i){
   quiet()
   const ticket=round
   try{
     context??=new AudioContext()
     await context.resume()
     if(ticket!==round)return
     const bytes=Uint8Array.from(atob(sounds[g.kind][i===-1||i===match?0:1]),c=>c.charCodeAt(0))
     const pcm=new Int16Array(bytes.buffer)
     const buffer=context.createBuffer(1,pcm.length,24000)
     buffer.getChannelData(0).set(Float32Array.from(pcm,v=>v/32768))
     source=context.createBufferSource()
     source.buffer=buffer;source.connect(context.destination)
     source.onended=()=>{if(ticket===round){source=null;input.lockMic(false);heard.add(i);status.textContent=heard.size===3?'Take your time. Which one?':'Listen again or try the next sound.';update()}}
     input.lockMic(true);source.start();status.textContent='Listening…';update()
   }catch{status.textContent='Audio unavailable. Try a browser with Web Audio.'}
 }
 for(const i of [-1,0,1])add(buttons,'button',['Play call','Hear left','Hear right'][i+1]).onclick=()=>input.audition(i)
 function choose(i){
   if(source||heard.size<3)return
   reply.replaceChildren()
   add(reply,'strong',i===match?g.match:g.other)
   add(reply,'p',i===match?g.yes+' '+g.release:g.no)
   status.textContent=i===match?'Try the movement together.':'Replay the call or try the other side.'
 }
 for(const i of [0,1])add(turn,'button',i?'Choose right':'Choose left').onclick=()=>input.tap(i)
 handleInput=e=>{
   if(e.kind==='conduct')return
   if(e.kind==='audition')return hear(e.index)
   if(source||e.kind==='axis')return
   if(e.kind==='replay'||!heard.has(-1))return hear(-1)
   if(heard.size<3)return hear(heard.has(0)?1:0)
   if(e.kind==='side')choose(e.side)
   else if(e.kind==='hit')hear(-1)
 }
 add(box,'p','For device play, press Play call once to enable sound. Tap twice more, waiting for each reply. Then choose left or right. R repeats the call. T triggers a tap.')
 add(turn,'button','Model a turn').onclick=()=>{quiet();status.textContent='Model one turn.';reply.textContent=g.motion+' '+g.release;update()}
 add(turn,'button','New turn').onclick=reset
 reset()
 const key=add(box,'details','')
 add(key,'summary','Facilitator notes and answer')
 add(key,'p',g.match+' — '+g.yes+' '+g.release)
 add(key,'p',g.other+' — '+g.no)
 add(key,'p',g.motion+' For toddlers, compare one possibility at a time. For older children, change sides and listen again.')
 add(key,'p','Episode reference · '+g.episode)
 add(box,'small','Mozart K. 265 · theme · 1878 Breitkopf & Härtel edition · synthesized excerpts')
}
window.addEventListener('pagehide',quiet)
