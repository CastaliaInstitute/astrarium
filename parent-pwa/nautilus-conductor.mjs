import {connectConductor} from './kano-conductor.mjs'

const sections=[
 {name:'Guitar',symbol:'♬',color:'#e7ae6b'},
 {name:'Keyboard',symbol:'▥',color:'#75d7cf'},
 {name:'Wind',symbol:'♫',color:'#9fbaff'},
 {name:'Drum pad',symbol:'◉',color:'#ed91a6'}
]
// Original eight-bar arrangement. Each bar contains a chord and four melody notes.
const score=[
 [[50,57,62,65],[74,72,69,65]],
 [[46,53,58,62],[67,69,70,72]],
 [[53,60,65,69],[72,69,67,65]],
 [[48,55,60,64],[67,64,62,60]],
 [[50,57,62,65],[74,77,76,74]],
 [[46,53,58,62],[70,69,67,65]],
 [[55,62,67,70],[67,69,70,73]],
 [[50,57,62,65],[74,69,65,62]]
]
const hz=n=>440*2**((n-69)/12)
export function createNautilusConductor(root){
 const hud=document.createElement('section')
 hud.className='nautilus-conductor'
 hud.hidden=true
 hud.innerHTML=`
 <div class="nc-heading"><div><small>NAUTILUS · ENSEMBLE</small><h2>Nautilus Conductor</h2></div><button data-exit>Exit</button></div>
 <p>Conduct the ensemble. Cue players in or out on the next beat.</p>
 <div class="nc-beats" aria-label="Four beat measure"></div>
 <p data-progress role="status">Bar 1 · Ready for the downbeat</p>
 <div class="nc-sections"></div>
 <div class="nc-actions"><button data-beat>Conduct beat</button><button data-auto>Auto pulse</button><button data-restart>Restart</button></div>
 <label>Tempo <input data-tempo type="range" min="48" max="180" value="96"> <span data-bpm>96 BPM</span></label>
 <details data-wand><summary>Kano wand and calibration</summary></details>
 <p class="nc-help">Space conducts a beat. Use the wand or the beat button to advance the score.</p>`
 root.append(hud)
 const q=s=>hud.querySelector(s),beatDots=q('.nc-beats'),cards=q('.nc-sections')
 const style=document.createElement('style')
 style.textContent=`
 .nautilus-conductor[hidden]{display:none!important}
 .nautilus-conductor{box-sizing:border-box;background:#0b2235f2;color:#f5eddc;border:1px solid #58798b;border-radius:16px;padding:16px;font:15px/1.35 system-ui;z-index:20;max-width:490px}
 #world>.nautilus-conductor{position:absolute;right:12px;top:12px;width:min(450px,94%);max-height:90%;overflow:auto}
 .nautilus-conductor button{font:inherit;color:inherit;background:#19394c;border:1px solid #58798b;border-radius:8px;padding:8px;cursor:pointer}
 .nautilus-conductor button:focus-visible{outline:2px solid #f1c779}
 .nc-heading,.nc-actions,.nc-beats{display:flex;align-items:center;gap:8px}
 .nc-heading{justify-content:space-between}.nc-heading h2{font:normal 25px Georgia;margin:2px 0}
 .nc-heading small,.nc-help{color:#a9c7d3}.nc-beats{margin:10px 0}
 .nc-beats span{display:grid;place-items:center;border:1px solid #547789;border-radius:50%;width:36px;height:36px;color:#a9c7d3}
 .nc-beats span.on{background:#f1c779;color:#10283a;box-shadow:0 0 16px #e9b95e88}
 .nc-sections{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:10px 0}
 .nc-sections button{border-left:5px solid var(--section);text-align:left}
 .nc-sections button[aria-pressed=false]{opacity:.62}
 .nc-sections button.pulse{background:#31566b;box-shadow:0 0 10px var(--section)}
 .nc-sections small{display:block;font-size:11px}
 .nc-actions{flex-wrap:wrap;margin:10px 0}.nautilus-conductor input{vertical-align:middle;max-width:45%}
 .nautilus-conductor details{margin-top:10px}.nautilus-conductor summary{cursor:pointer}
 `
 document.head.append(style)
 const dots=Array.from({length:4},(_,i)=>{
  const el=document.createElement('span');el.textContent=i+1;beatDots.append(el);return el
 })
 const enabled=sections.map(()=>true),pending=new Map()
 const buttons=sections.map((s,i)=>{
  const b=document.createElement('button');b.type='button';b.style.setProperty('--section',s.color)
  b.innerHTML=s.symbol+' '+s.name+'<small>Playing</small>'
  b.onclick=()=>{pending.set(i,!(pending.has(i)?pending.get(i):enabled[i]));drawCards()}
  cards.append(b);return b
 })
 function drawCards(){
  buttons.forEach((b,i)=>{
   b.setAttribute('aria-pressed',String(enabled[i]))
   b.querySelector('small').textContent=pending.has(i)?(pending.get(i)?'Enter next beat':'Rest next beat'):(enabled[i]?'Playing · tap to rest':'Resting · tap to cue')
  })
 }
 drawCards()
 let audio,master,beat=0,bpm=96,auto=false,timer,lastStroke=0,active=false
 const sounding=new Set()
 function unlock(){
  try{
   if(!audio){
    audio=new AudioContext({latencyHint:'interactive'})
    master=audio.createGain();master.gain.value=.32
    const limit=audio.createDynamicsCompressor();master.connect(limit);limit.connect(audio.destination)
   }
   return audio.resume()
  }catch{return Promise.resolve()}
 }
 function stopVoices(){
  if(!audio)return
  for(const v of sounding){try{v.gain.gain.setTargetAtTime(.0001,audio.currentTime,.01);v.node.stop(audio.currentTime+.05)}catch{}}
  sounding.clear()
 }
 function voice(kind,n,t,d,velocity){
  if(!audio||audio.state!=='running')return
  const gain=audio.createGain(),node=audio.createOscillator(),filter=audio.createBiquadFilter()
  node.type=kind===0?'triangle':kind===1?'sine':kind===2?'sine':'sine'
  node.frequency.setValueAtTime(hz(n),t)
  if(kind===3){
   node.frequency.setValueAtTime(n===36?150:250,t)
   node.frequency.exponentialRampToValueAtTime(n===36?48:95,t+.09)
  }
  filter.type='lowpass';filter.frequency.value=kind===0?2400:kind===1?1700:kind===2?3000:1800
  node.connect(filter);filter.connect(gain);gain.connect(master)
  const level=velocity*([.19,.105,.16,.28][kind])
  gain.gain.setValueAtTime(.0001,t)
  gain.gain.exponentialRampToValueAtTime(Math.max(.001,level),t+(kind===2?.035:.008))
  if(kind===0||kind===3)gain.gain.exponentialRampToValueAtTime(.0001,t+d)
  else{
   gain.gain.setTargetAtTime(level*.7,t+.06,.05)
   gain.gain.setTargetAtTime(.0001,t+d-.045,.015)
  }
  const v={node,gain};sounding.add(v)
  node.onended=()=>{sounding.delete(v);node.disconnect();filter.disconnect();gain.disconnect()}
  node.start(t);node.stop(t+d+.08)
 }
 function playBeat(strength=90){
  if(!active)return
  for(const [i,on] of pending)enabled[i]=on
  pending.clear();drawCards()
  const bar=Math.floor(beat/4)%score.length,k=beat%4
  const [chord,melody]=score[bar],dur=60/bpm
  const t=audio?audio.currentTime+.012:0,vel=.42+.58*Math.min(127,strength)/127
  if(enabled[0])voice(0,chord[[0,2,1,3][k]]+12,t,dur*.8,vel)
  if(enabled[1])for(const n of chord)voice(1,n,t,dur*.91,vel)
  if(enabled[2])voice(2,melody[k],t,dur*.88,vel)
  if(enabled[3])voice(3,k%2===0?36:38,t,dur*.34,vel)
  dots.forEach((d,i)=>d.classList.toggle('on',i===k))
  buttons.forEach((b,i)=>{
   b.classList.toggle('pulse',enabled[i])
   clearTimeout(b._pulse);b._pulse=setTimeout(()=>b.classList.remove('pulse'),Math.min(240,dur*800))
  })
  q('[data-progress]').textContent='Bar '+(bar+1)+' of '+score.length+' · Beat '+(k+1)+' of 4'
  beat=(beat+1)%(score.length*4)
 }
 function autoTick(){
  if(!auto||!active)return
  playBeat(96)
  timer=setTimeout(autoTick,60000/bpm)
 }
 function stopAuto(){
  auto=false;clearTimeout(timer);q('[data-auto]').textContent='Auto pulse'
 }
 function manual(v=90){
  if(!active)return
  stopAuto()
  const now=performance.now()
  if(lastStroke && now-lastStroke>=333 && now-lastStroke<=1250){
   const measured=Math.round(60000/(now-lastStroke))
   bpm=Math.round(bpm*.65+measured*.35);updateTempo()
  }
  lastStroke=now
  unlock().then(()=>{if(active)playBeat(v)})
 }
 function updateTempo(){q('[data-tempo]').value=bpm;q('[data-bpm]').textContent=bpm+' BPM'}
 function restart(){
  stopAuto();stopVoices();beat=0;lastStroke=0
  dots.forEach(d=>d.classList.remove('on'))
  q('[data-progress]').textContent='Bar 1 · Ready for the downbeat'
 }
 let wand
 wand=connectConductor(q('[data-wand]'),(k,v)=>wand.conduct(k,v),{
  onBeat:manual,onReset:restart,onEnable:unlock,isActive:()=>active
 })
 q('[data-beat]').onclick=()=>manual()
 q('[data-auto]').onclick=()=>{
  if(auto){stopAuto();return}
  unlock();auto=true;lastStroke=0;q('[data-auto]').textContent='Stop pulse';autoTick()
 }
 q('[data-restart]').onclick=restart
 q('[data-tempo]').oninput=e=>{bpm=Number(e.target.value);updateTempo()}
 q('[data-exit]').onclick=()=>{leave();api.onExit?.()}
 function enter(){active=true;hud.hidden=false;unlock();restart()}
 function leave(){active=false;hud.hidden=true;restart();wand.close()}
 window.addEventListener('keydown',e=>{
  if(!active||e.repeat||e.ctrlKey||e.metaKey||e.altKey||
    e.target.closest?.('input,select,textarea,button,[contenteditable]'))return
  if(e.code==='Space'){e.preventDefault();manual()}
 })
 document.addEventListener('visibilitychange',()=>{if(document.hidden){stopAuto();stopVoices()}})
 const api={enter,leave,get active(){return active},onExit:null}
 return api
}
