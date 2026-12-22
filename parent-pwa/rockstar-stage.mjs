import {missionMidi} from './mission-midi.mjs'
const $=id=>document.getElementById(id)
const colors=['#55df83','#ff5c72','#ffd254','#57aaff','#ff77c5']
const keys=['KeyA','KeyS','KeyD','KeyF','KeyG']
const pitches=[60,62,64,67,69]
// Original riffs, measured in beats. Each phrase repeats with a variation.
const songs=[
 {name:'Nebula Drive',bpm:112,riff:[0,0,2,0,3,2,1,0]},
 {name:'Electric Canyon',bpm:126,riff:[0,2,3,4,3,2,1,0]},
 {name:'Midnight Orbit',bpm:96,riff:[3,2,0,1,2,4,3,1]},
 {name:'Solar Rush',bpm:142,riff:[0,1,2,3,4,3,2,1]},
 {name:'Crystal Feedback',bpm:118,riff:[2,4,2,3,1,3,0,2]},
 {name:'Thunder Circuit',bpm:132,riff:[0,3,0,4,0,2,1,3]}
]
songs.forEach((s,i)=>$('song').add(new Option(s.name+' · '+s.bpm+' BPM',i)))
let laneCount=5,map=[],learning=false,notes=[],state='ready',score=0,streak=0,best=0,hit=0,miss=0
let audio,started=0,position=0,raf,beat=0,period=0,travel=2,windowMs=170,flash=[],messageUntil=0,scheduled=0
const canvas=$('stage'),ctx=canvas.getContext('2d')
function status(s){$('status').textContent=s}
function stats(){
 $('points').textContent=score;$('streak').textContent=streak
 $('accuracy').textContent=hit+miss?Math.round(hit/(hit+miss)*100)+'%':'—'
}
function layout(){
 laneCount=$('difficulty').value==='easy'?3:5
 map=[];learning=false;$('mapping').textContent='Default note mapping active.'
 $('lanes').replaceChildren()
 flash=Array(laneCount).fill(0)
 for(let i=0;i<laneCount;i++){
  const b=document.createElement('button');b.style.setProperty('--lane',colors[i]);b.textContent=['A','S','D','F','G'][i]
  b.onpointerdown=e=>{e.preventDefault();strike(i)}
  b.onclick=e=>{if(!e.detail)strike(i)}
  $('lanes').append(b)
 }
}
function makeChart(){
 const song=songs[+$('song').value],difficulty=$('difficulty').value
 period=60/song.bpm
 travel=difficulty==='hard'?1.35:difficulty==='easy'?2.4:1.85
 windowMs=difficulty==='hard'?110:difficulty==='easy'?220:165
 const chart=[]
 for(let bar=0;bar<8;bar++){
  const phrase=bar%2?[...song.riff].reverse():song.riff
  phrase.forEach((raw,i)=>{
   if(difficulty==='easy'&&i%2)return
   if(difficulty==='normal'&&bar%2===1&&i===5)return
   const lane=laneCount===3?raw%3:raw
   chart.push({time:(bar*4+i*.5)*period,lane,done:false})
  })
 }
 notes=chart
}
function tone(freq,when,duration,volume,type='triangle'){
 if(!audio)return
 const o=audio.createOscillator(),g=audio.createGain()
 o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(0,when)
 g.gain.linearRampToValueAtTime(volume,when+.008)
 g.gain.exponentialRampToValueAtTime(.001,when+duration)
 o.connect(g);g.connect(audio.destination);o.start(when);o.stop(when+duration+.01)
}
function backing(now){
 // Schedule a short look-ahead of the original bass accompaniment.
 const horizon=now+.12
 while(scheduled*period<=horizon&&scheduled<64){
  const t=started+scheduled*period
  if(t>=audio.currentTime-.04){
   const when=Math.max(audio.currentTime,t)
   const root=[40,43,45,38][Math.floor(scheduled/4)%4]
   tone(440*2**((root-69)/12),when,.32,.055,'triangle')
   if(scheduled%2===0)tone(85,when,.09,.035,'sine')
  }
  scheduled++
 }
}
function strike(lane){
 if(lane<0||lane>=laneCount)return
 flash[lane]=performance.now()+130
 if(learning)return
 if(state!=='playing')return
 const t=audio.currentTime-started
 let nearest=null,distance=Infinity
 for(const n of notes)if(!n.done&&n.lane===lane){
  const d=Math.abs(n.time-t)*1000
  if(d<distance){nearest=n;distance=d}
 }
 if(nearest&&distance<=windowMs){
  nearest.done=true;hit++;streak++;best=Math.max(best,streak)
  const perfect=distance<65;score+=(perfect?100:70)*Math.min(4,1+Math.floor(streak/10))
  status(perfect?'Perfect!':'Good hit!')
  tone(440*2**((pitches[lane]-69)/12),audio.currentTime,.16,.045,'sawtooth')
 }else{
  streak=0;status('Off beat')
 }
 messageUntil=performance.now()+650;stats()
}
function draw(t){
 const rect=canvas.getBoundingClientRect(),dpr=Math.min(2,devicePixelRatio||1)
 const w=rect.width,h=rect.height
 if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
 }
 if(!w||!h)return
 ctx.setTransform(dpr,0,0,dpr,0,0)
 const bg=ctx.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#24113d');bg.addColorStop(1,'#100e22')
 ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)
 const horizon=h*.12,hitY=h*.86,topWidth=w*.23,bottomWidth=w*.87
 function xy(lane,z){
  const width=topWidth+(bottomWidth-topWidth)*z
  return [w/2-width/2+width*lane/laneCount,horizon+(hitY-horizon)*z]
 }
 for(let i=0;i<laneCount;i++){
  const a=xy(i,0),b=xy(i+1,0),c=xy(i+1,1),d=xy(i,1)
  ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.lineTo(...c);ctx.lineTo(...d);ctx.closePath()
  ctx.fillStyle=flash[i]>performance.now()?colors[i]+'77':colors[i]+'19';ctx.fill()
  ctx.strokeStyle=colors[i]+'80';ctx.stroke()
  ctx.beginPath();ctx.arc((c[0]+d[0])/2,hitY,Math.min(19,w/laneCount*.19),0,Math.PI*2)
  ctx.fillStyle=colors[i];ctx.fill()
  ctx.fillStyle='#150d24';ctx.font='bold 14px system-ui';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.fillText(['A','S','D','F','G'][i],(c[0]+d[0])/2,hitY)
 }
 if(state==='playing'||state==='paused'){
  for(let b=Math.floor((t)/period)-1;b<Math.ceil((t+travel)/period)+1;b++){
   const z=1-(b*period-t)/travel
   if(z<0||z>1)continue
   const a=xy(0,z),c=xy(laneCount,z)
   ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...c);ctx.strokeStyle='#ffffff25';ctx.stroke()
  }
  for(const n of notes){
   if(n.done)continue
   const z=1-(n.time-t)/travel
   if(z<0||z>1.08)continue
   const [x,y]=xy(n.lane+.5,Math.min(1,z)),r=4+Math.max(0,z)*12
   ctx.beginPath();ctx.ellipse(x,y,r*1.3,r*.65,0,0,Math.PI*2)
   ctx.shadowColor=colors[n.lane];ctx.shadowBlur=12;ctx.fillStyle=colors[n.lane];ctx.fill();ctx.shadowBlur=0
  }
 }
 if(state==='ready'||state==='paused'||state==='finished'||t<0){
  ctx.fillStyle='#100c22c9';ctx.fillRect(w*.18,h*.29,w*.64,h*.19)
  ctx.fillStyle='#fff0ff';ctx.font='bold '+Math.min(30,w*.05)+'px system-ui';ctx.textAlign='center'
  ctx.fillText(state==='ready'?'ROCKSTAR STAGE':state==='paused'?'PAUSED':state==='finished'?'SHOW COMPLETE':'Count in…',w/2,h*.385)
 }
}
function frame(){
 if(state!=='playing'){draw(position);return}
 const t=audio.currentTime-started
 position=t;backing(t)
 for(const n of notes)if(!n.done&&t-n.time>windowMs/1000){
  n.done=true;miss++;streak=0;status('Miss');messageUntil=performance.now()+500;stats()
 }
 if(t>32*period+1){
  state='finished';$('pause').disabled=true
  status('Encore complete! Best streak '+best+' · '+hit+' hits. Start again for another show.')
  draw(t);return
 }
 if(performance.now()>messageUntil&&t>=0)status('Follow the highway.')
 $('clock').textContent=t<0?'Count in':Math.min(100,Math.floor(t/(32*period)*100))+'%'
 draw(t);raf=requestAnimationFrame(frame)
}
async function start(){
 if(state==='playing')return
 try{
  audio??=new AudioContext();await audio.resume()
  if(state==='paused'){started=audio.currentTime-position;scheduled=Math.max(0,Math.ceil(position/period))}
  else{
   makeChart();score=streak=best=hit=miss=0;stats()
   position=-2*period;started=audio.currentTime-position;scheduled=0
  }
  state='playing';$('pause').disabled=false;$('pause').textContent='Pause';$('start').textContent='Restart show'
  setControls(false);status('Count in…');cancelAnimationFrame(raf);frame()
 }catch{status('Audio could not start. Try again.')}
}
function setControls(enabled){for(const id of ['song','difficulty','instrument','learn','clear-map'])$(id).disabled=!enabled}
function end(){
 state='ready';cancelAnimationFrame(raf);position=0;score=streak=best=hit=miss=0;stats()
 $('start').textContent='Start show';$('pause').disabled=true;$('pause').textContent='Pause';$('clock').textContent='Ready'
 setControls(true);status('Ready for the next show.');draw(0)
}
$('start').onclick=()=>{if(state==='playing')end();start()}
$('pause').onclick=()=>{
 if(state==='playing'){position=audio.currentTime-started;state='paused';cancelAnimationFrame(raf);$('pause').textContent='Resume';status('Paused.');draw(position)}
 else if(state==='paused')start()
}
$('end').onclick=end
$('difficulty').onchange=()=>{layout();end()}
$('song').onchange=end
$('instrument').onchange=()=>{
 const mode=document.querySelector('#devices [data-id=mode]');if(mode)mode.value='hit'
 map=[];$('mapping').textContent='Default note mapping active.';end()}
window.addEventListener('keydown',e=>{
 if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('select,input,textarea,button,[contenteditable=true]'))return
 const i=keys.indexOf(e.code)
 if(i>=0&&i<laneCount){e.preventDefault();strike(i)}
})
$('learn').onclick=()=>{
 if($('instrument').value==='mic'){ $('mapping').textContent='Microphone rhythm uses tap detection.';return }
 learning=true;map=[];$('mapping').textContent='Play lane 1 of '+laneCount+'.'}
$('clear-map').onclick=()=>{learning=false;map=[];$('mapping').textContent='Default note mapping active.'}
missionMidi($('devices'),e=>{
 if($('instrument').value==='mic'&&e.kind==='hit'&&e.origin==='Percussion'){
  if(state!=='playing')return
  const t=audio.currentTime-started
  const next=notes.find(n=>!n.done&&Math.abs(n.time-t)*1000<=windowMs)
  if(next)strike(next.lane)
  else {streak=0;status('Off beat');stats()}
  return
 }
 if($('instrument').value==='mic'||e.note===undefined||e.kind!=='side')return
 const id=(e.origin||'')+':'+e.note
 if(learning){
  if(map.includes(id))return
  map.push(id)
  if(map.length===laneCount){learning=false;$('mapping').textContent='Lane mapping saved for this session.'}
  else $('mapping').textContent='Play lane '+(map.length+1)+' of '+laneCount+'.'
  return
 }
 let lane=map.indexOf(id)
 if(!map.length){
  if($('instrument').value==='drums'){
   const drum=[36,38,42,45,49];lane=drum.indexOf(e.note)
  }else{
   const pc=[0,2,4,7,9].indexOf(e.note%12)
   lane=pc<0?-1:pc
  }
 }
 strike(lane)
})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='playing')$('pause').click()})
window.addEventListener('pagehide',()=>{cancelAnimationFrame(raf);audio?.close()})
layout();draw(0)
