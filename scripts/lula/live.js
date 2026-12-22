import {bindBeatEngine,episodeDrive,flightRemaining} from './saucer-beat.js'
import {festivalPart,orchestra} from './festival.js'


// The scene script owns time. Only the current and next audio cues stay decoded.
export async function live(renderer,camera,look,bindRemoteFlight,native=null){
 const params=new URLSearchParams(location.search)
 const status=document.getElementById('status')
 const ui=document.createElement('div')
 ui.style='position:fixed;bottom:7%;left:50%;transform:translateX(-50%);display:flex;gap:12px;z-index:500'
 document.body.append(ui)
 function button(text,fn){
   const b=document.createElement('button')
   b.style='padding:12px 22px;border-radius:32px;font:bold 20px system-ui;color:#142139;background:#ffda83;white-space:nowrap'
   b.textContent=text;b.onclick=fn;ui.append(b);return b
 }
 const pad=button('Preparing Lula…',()=>phase==='curtain'?choose(0):tap())
 const right=button('Right curtain',()=>choose(1))
 right.hidden=true
 const ctx=new AudioContext()
 const buffers=new Map()
 const conduct=orchestra(ctx)
 const signature=orchestra(ctx)
 // Four notes from Lula's original piccolo phrase return in a wider register.
 const returns=new Map([[8,[13.65,'invitation']],[1084,[2.3,'festival']],[1231,[2.1,'festival']],[1420,[1,'farewell']]])
 const calls=new Map()
 let preview
 async function recording(name){
   const res=await fetch('/cues/'+name+'.pcm')
   if(!res.ok)throw Error('Missing '+name)
   const pcm=new Int16Array(await res.arrayBuffer())
   const buffer=ctx.createBuffer(1,pcm.length,24000),samples=buffer.getChannelData(0)
   for(let j=0;j<pcm.length;j++)samples[j]=pcm[j]/32768
   return buffer
 }
 let game=null,until=0,performanceOffset=0
 const beat=button('',()=>strike(.8))
 beat.style.cssText+=';background:#123b46;color:#fff1be;border:4px solid #e7bb61;min-width:116px'
 const pause=button('Ⅱ',()=>tap(true))
 pause.setAttribute('aria-label','Pause')
 beat.hidden=pause.hidden=true
 function strike(velocity){
   if(!game || ctx.state!=='running' || !['play','conduct'].includes(phase))return
   const hit=conduct(game.name,velocity)
   if(!hit)return
   const {step,level,interval}=hit
   window.LulaStage?.beat(step,level,interval)
   console.info('Lula beat',game.name,step,interval)
   beat.animate?.([{transform:'scale(.9)',background:'#128878'},{transform:'scale(1)'}],{duration:190})
   if(phase==='conduct'){
     if(++hits===2)begin(performanceOffset).catch(fail)
     else beat.textContent='One more!'
   }
 }
 function drum(velocity){
   if(phase==='drum'||phase==='curtain')tap()
   else strike(velocity)
 }
 function cue(i){
   if(!buffers.has(i))buffers.set(i,Promise.all(['music','voice'].map(name=>recording(name+i))))
   return buffers.get(i)
 }
 const start=Number(sessionStorage.lulaResume||params.get('start')||0)
 sessionStorage.removeItem('lulaResume')
 let phase='loading',lastStep=0
 const remote=bindRemoteFlight(renderer.domElement,()=>!['curtain','answer','end','error'].includes(phase) &&
   !document.querySelector('.ship-display[open],dialog[open]'),true)
 const helm=remote.state
 async function webStage(){
 const {prepare}=await import('./live-director.js')
 const T=await import('./vendor/three.module.js')
 renderer.setPixelRatio(1);renderer.setSize(512,288,false)
 renderer.shadowMap.enabled=false
 const back=new T.WebGLRenderTarget(512,288)
 let cached='',background
 return prepare({helm,render(scene,pose){
   const [yaw,pitch,zoom]=look()
   camera.copy(pose);camera.aspect=renderer.domElement.clientWidth/renderer.domElement.clientHeight
   // Limit the glance to keep faces and story cues in the safe area.
   const sky=score[index].place==='Sky'
   camera.rotateY(yaw-helm.lookX*.119)
   camera.rotateX(pitch+helm.lookY*.071)
   if(sky)camera.rotateZ(-helm.turn*.085)
   camera.zoom*=zoom/(1+.12*Math.hypot(helm.lookX,helm.lookY))
   camera.updateProjectionMatrix()
   const set=scene.getObjectByName('Lula set')
   if(set?.visible && score[index].place==='Yard'){
     const key=[...camera.position,...camera.quaternion,zoom].join()
     if(key!==cached){
       set.visible=false;renderer.setRenderTarget(back);renderer.render(scene,camera)
       renderer.setRenderTarget(null);set.visible=true;cached=key
       background=scene.children.filter(o=>o!==set&&!o.isLight&&o.visible)
     }
     const original=scene.background
     scene.background=back.texture
     for(const o of background)o.visible=false
     renderer.render(scene,camera)
     for(const o of background)o.visible=true
     scene.background=original
   }else{cached='';renderer.render(scene,camera)}
 }})
 }
 const {score,draw}=native||await webStage()
 let index=score.findIndex(c=>c.at+c.seconds>start),at=0,hits=0,lastHit=-1
 let sample=0,frames=0,next=0
 const time=()=>Math.min(score[index].seconds,Math.max(0,ctx.currentTime-at))
 renderer.domElement.addEventListener('webglcontextlost',e=>{
   e.preventDefault();ctx.suspend();sessionStorage.lulaResume=score[index].at+time()
   setTimeout(()=>location.reload(),1400)
 })
 function note(f){
   const osc=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime
   osc.frequency.setValueAtTime(f,now);osc.frequency.exponentialRampToValueAtTime(f*.43,now+.14)
   gain.gain.setValueAtTime(.33,now);gain.gain.exponentialRampToValueAtTime(.001,now+.33)
   osc.connect(gain).connect(ctx.destination);osc.start();osc.stop(now+.35)
 }
 async function begin(offset=0){
   phase='loading';game=null;beat.hidden=pause.hidden=right.hidden=pad.hidden=true
   if(index===score.length){window.LulaStage?.playing(false);phase='end';pad.hidden=false;pad.textContent='Play again';return}
   const scene=score[index]
   game=festivalPart(scene)
   until=game?.hold && offset<game.hold ? game.hold : scene.seconds
   status.textContent=scene.title
   const sounds=await cue(index)
   if(scene.wait==='curtain' && !calls.size){
     const clips=await Promise.all(['finn','ship'].map(recording))
     clips.forEach((clip,j)=>calls.set(j,clip))
   }
   buffers.delete(index-1)
   if(index+1<score.length)cue(index+1).catch(console.error)
   draw(scene,offset)
   at=ctx.currentTime+.04-offset
   if(returns.has(scene.at)){
     const [delay,name]=returns.get(scene.at)
     if(offset<=delay)signature(name,.75,at+delay)
   }
   for(const [k,buffer] of sounds.entries()){
     const source=ctx.createBufferSource(),gain=ctx.createGain()
     gain.gain.value=k?1.21:.93
     source.buffer=buffer;source.connect(gain).connect(ctx.destination)
     if(offset<buffer.duration)source.start(at+offset,offset,until-offset)
   }
   if(game && until===scene.seconds && ctx.state==='running'){
     beat.hidden=pause.hidden=false
     beat.textContent='♪  '+(game.name==='dance'?'Conduct':game.label)
   }
   phase='play';window.LulaStage?.playing(ctx.state==='running')
   console.info('Lula scene',index,scene.title,scene.move||scene.kind)
 }
 function advance(){
   index++;begin().catch(fail)
 }
 function fail(e){window.LulaStage?.playing(false);phase='error';pad.hidden=false;pad.textContent='Could not load scene';console.error('Lula '+e)}
 // The left curtain opens on Finn first. The right one then delivers the screen.
 function targetSide(){return Number(score[index].offset>100)}
 function choose(side){
   if(phase!=='curtain')return
   console.info('Lula curtain',side?'right':'left')
   if(preview){preview.onended=null;preview.stop()}
   preview=ctx.createBufferSource()
   preview.buffer=calls.get(side)
   preview.connect(ctx.destination)
   if(side===targetSide()){
     phase='answer'
     right.hidden=pad.hidden=true
     preview.onended=()=>{preview=null;advance()}
   }else{
     const picked=side?right:pad
     picked.textContent=side?'Nautilus · Try Finn':'Finn · Try Nautilus'
     preview.onended=()=>{preview=null}
   }
   preview.start()
 }
 function tap(forcePause=false){
   if(!forcePause && game && !beat.hidden && ctx.state==='running' && (phase==='play'||phase==='conduct')){
     strike(.8);return
   }
   if(phase==='drum'){
     const now=performance.now()
     if(now-lastHit<110)return
     lastHit=now;note(hits?320:250)
     pad.animate?.([{transform:'scale(.9)'},{transform:'scale(1)'}],{duration:180})
     console.info('Lula tap',++hits)
     if(hits===2)advance()
     else pad.textContent='One more!'
   }else if(phase==='curtain')choose(targetSide())
   else if(phase==='end'){index=0;begin().catch(fail)}
   else if(phase==='play'){
     if(ctx.state==='running'){remote.reset();window.LulaStage?.playing(false);ctx.suspend();beat.hidden=pause.hidden=true;pad.hidden=false;pad.textContent='Resume'}
     else {ctx.resume();window.LulaStage?.playing(true);pad.hidden=true;beat.hidden=pause.hidden=!game||until!==score[index].seconds}
   }
 }
 window.lulaTap=()=>tap()
 window.lulaToggle=()=>{if(phase==='play')tap(true)}
 window.lulaPause=()=>{if(phase==='play'&&ctx.state==='running')tap(true)}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)window.lulaPause()})
 document.addEventListener('keydown',e=>{
   if(e.repeat)return
   // Android D-pad events may supply only key, or an unidentified scan code.
   const arrow=['ArrowLeft','ArrowRight'].find(k=>e.key===k||e.code===k)
   if(phase==='curtain'&&arrow){
     e.preventDefault()
     choose(Number(arrow==='ArrowRight'))
     return
   }
   if(['Enter','Space'].includes(e.code)||e.key==='Enter'||e.key===' '){e.preventDefault();tap()}
 },true)
 const drive=episodeDrive()
 const inFlight=()=>phase==='play' && ctx.state==='running' && flightRemaining(score[index],time())>0
 const midi=bindBeatEngine(inFlight,velocity=>{
   if(inFlight())console.info('Lula MIDI thrust',index,velocity)
   drum(velocity)
 })
 let engineStep=0
 ctx.resume()
 await begin(start-score[index].at)
 if(ctx.state!=='running'){pad.hidden=false;pad.textContent='Play Lula'}
 return now=>{
   const active=inFlight()
   const thrust=midi.power()
   helm.thrust=thrust
   helm.lead=drive(thrust,(now-engineStep)/1000,active?flightRemaining(score[index],time()):0)
   engineStep=now
   if(native){
     remote.step((now-lastStep)/1000,now,true)
     lastStep=now
     native.control(helm)
   }
   if(phase!=='play'||ctx.state!=='running'||now<next-1)return
   next=Math.max(next+1000/30,now+2)
   if(!sample)sample=now
   if(!native&&now-sample>=5000){
     console.info('Lula fps', (1000*frames/(now-sample)).toFixed(1),'scene',index,'calls',renderer.info.render.calls,'triangles',renderer.info.render.triangles)
     sample=now;frames=0
   }
   const s=score[index],t=time()
   const flying=flightRemaining(s,t)>0
   if(!native)remote.step((now-lastStep)/1000,now,flying)
   lastStep=now
   frames++;draw(s,t)
   if(t<until)return
   if(until<s.seconds){
     phase='conduct';performanceOffset=until;hits=0
     draw(s,until);window.LulaStage?.playing(false)
     pause.hidden=true;beat.hidden=false;beat.textContent=game.name==='night'?'♪  Two soft taps':'♪  Two taps to start'
     console.info('Lula waiting for',game.name)
     return
   }
   if(!s.wait){advance();return}
   window.LulaStage?.playing(false);remote.reset();sample=frames=0;phase=s.wait;beat.hidden=pause.hidden=true;hits=0;pad.hidden=false;right.hidden=phase!=='curtain'
   pad.textContent=phase==='drum'?'Tap twice!':'◀  Left curtain'
   right.textContent='Right curtain  ▶'
   if(phase==='curtain')status.textContent=targetSide()?'Find Nautilus':'Find Finn'
   console.info('Lula waiting for',phase)
 }
}
