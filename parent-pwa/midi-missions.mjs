import {missionMidi} from './mission-midi.mjs'
import {createMissionFleet} from './midi-fleet.mjs'
const $=id=>document.getElementById(id)
const games=[
 {name:'Star Passage',gear:'Musical adventure',type:'adventure'},
 {name:'Signal Echo',gear:'Guitar · flute · keyboard',type:'echo',help:'Listen to the four notes, then play them in order. Any octave is accepted.'},
 {name:'Drum Relay',gear:'Drums · mic taps',type:'rhythm',help:'After the count-in, play four evenly spaced hits. Aim for the pulse.'},
 {name:'Harmonic Lock',gear:'Keyboard · guitar',type:'chord',help:'Play the three displayed pitch classes in any order. Hold a chord or play each note separately.'},
 {name:'Voice Beacon',gear:'Microphone · flute',type:'voice',help:'Follow the low and high signals. Sing below or above middle C, or play a low or high note.'}
]
const names=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B']
let game=0,active=false,seq=[],index=0,found=new Set(),wins=0,attempts=0,base=0,ctx,timers=[],generation=0
const later=(fn,ms)=>{const t=setTimeout(fn,ms);timers.push(t);return t}
function cancel(){generation++;timers.forEach(clearTimeout);timers=[];active=false}
function tone(note,duration=.22,when=0){
 try{
  ctx??=new AudioContext();if(ctx.state==='suspended')ctx.resume()
  const t=ctx.currentTime+when,o=ctx.createOscillator(),g=ctx.createGain()
  o.frequency.value=440*2**((note-69)/12);g.gain.setValueAtTime(0,t)
  g.gain.linearRampToValueAtTime(.13,t+.015);g.gain.exponentialRampToValueAtTime(.001,t+duration)
  o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+duration+.02)
 }catch{}
}
function draw(){
 const g=games[game]
 $('lights').replaceChildren()
 const labels=g.type==='rhythm'?['1','2','3','4']:seq.map(n=>g.type==='voice'?(n?'High':'Low'):names[n%12])
 labels.forEach((label,i)=>{
  const el=document.createElement('span');el.className='light'
  if(g.type==='chord'?found.has(seq[i]%12):i<index)el.classList.add('lit')
  el.textContent=label;$('lights').append(el)
 })
 $('progress').style.width=100*index/(labels.length||1)+'%'
 $('score').textContent=wins+' missions cleared · '+attempts+' attempts'
}
function select(i){
 cancel();game=i;index=0;found.clear();
 $('adventure').hidden=i!==0;$('challenge').hidden=i===0;adventure.reset();
 for(const [j,b] of [...$('cards').children].entries())b.setAttribute('aria-pressed',String(i===j))
 if(i===0)return
 const micMode=$('devices').querySelector('[data-id=mode]');if(micMode)micMode.value=games[i].type==='voice'?'sing':'hit'
 seq=games[i].type==='chord'?[60,64,67]:games[i].type==='voice'?[0,1,1,0]:[60,64,67,62]
 $('title').textContent=games[i].name;$('instructions').textContent=games[i].help
 $('feedback').textContent='Start when ready.'
 $('pads').replaceChildren()
 const options=games[i].type==='rhythm'?[['Hit',0]]:games[i].type==='voice'?[['Low',0],['High',1]]:[...new Set(seq)].map(n=>[names[n%12],n])
 for(const [label,n] of options){const b=document.createElement('button');b.textContent=label;b.onclick=()=>input({kind:'practice',note:n});$('pads').append(b)}
 draw()
}
function cue(){
 const g=games[game]
 if(g.type==='rhythm'){for(let i=0;i<4;i++)tone(76,.09,i*.6);return}
 seq.forEach((n,i)=>tone(g.type==='voice'?(n?67:55):n,.25,g.type==='chord'?0:i*.45))
}
function start(){
 cancel();index=0;found.clear();attempts++;draw()
 if(games[game].type==='rhythm'){
  $('feedback').textContent='Count in…'
  const run=generation
  for(let i=0;i<4;i++)later(()=>{tone(76,.09);$('feedback').textContent='Count in · '+(i+1)},i*600)
  later(()=>{if(run!==generation)return;base=performance.now();active=true;tone(76,.09);for(let j=1;j<4;j++)tone(76,.09,j*.6);$('feedback').textContent='Play four hits now.'},2400)
 }else{
  cue();$('feedback').textContent='Listen to the cue…'
  later(()=>{active=true;$('feedback').textContent='Your turn.'},games[game].type==='chord'?400:1900)
 }
}
function complete(){active=false;wins++;$('feedback').textContent='Mission cleared! Start again to practice.';draw()}
function input(e){
 if(!active)return
 const g=games[game]
 if(g.type==='rhythm'){
  if(!['hit','side','practice'].includes(e.kind))return
  const now=performance.now(),target=base+index*600
  if(Math.abs(now-target)>240){$('feedback').textContent='Off pulse. Start again to retry.';active=false;return}
  index++;$('feedback').textContent='Hit '+index+' of 4';draw();if(index===4)complete();return
 }
 if(e.kind!=='practice'&&e.kind!=='side')return
 if(g.type==='voice'){
  const value=e.kind==='practice'?e.note:e.note!==undefined?Number(e.note>=60):e.side
  if(value!==seq[index]){$('feedback').textContent='Try the '+(seq[index]?'high':'low')+' signal.';return}
  index++
 }else{
  if(e.note===undefined)return
  const pc=e.note%12
  if(g.type==='chord'){
   if(!seq.some(n=>n%12===pc)){$('feedback').textContent='That note is outside the lock.';return}
   found.add(pc);index=found.size
  }else{
   if(pc!==seq[index]%12){$('feedback').textContent='Try '+names[seq[index]%12]+'.';return}
   index++
  }
 }
 $('feedback').textContent=index+' of '+seq.length;draw();if(index===seq.length)complete()
}
games.forEach((g,i)=>{const b=document.createElement('button');b.innerHTML=g.name+'<span>'+g.gear+'</span>';$('cards').append(b);b.onclick=()=>select(i)})
const adventure=createMissionFleet($('adventure'))
missionMidi($('devices'),e=>{if(game===0)adventure.input(e);else input(e)})
$('start').onclick=start
$('hear').onclick=()=>{cancel();cue();$('feedback').textContent='Cue played. Start mission to begin.'}
$('stop').onclick=()=>{cancel();$('feedback').textContent='Stopped.'}
select(0)
