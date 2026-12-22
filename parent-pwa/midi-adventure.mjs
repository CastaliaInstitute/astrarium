// Original musical journey. All input comes through the shared mission MIDI adapter.
export function createAdventure(root){
 const stops=[
  {name:'The Cloud Gate',skill:'Steady beat',scene:'clouds',text:'The cloud gate opens when our rocket feels four steady beats.',task:'Play four evenly spaced beats. Try a drum, a tap into the microphone, or the practice pad.'},
  {name:'The Echo Canyon',skill:'High and low',scene:'canyon',text:'The canyon sends a musical echo. Answer each signal to find the path.',task:'Play or sing low, high, low, high. Middle C divides low and high.'},
  {name:'The Star Bridge',skill:'Melody',scene:'stars',text:'Three stars light the bridge. Match their notes in order.',task:'Play C, E, then G on guitar, flute, or keyboard. Any octave works.'},
  {name:'The Launch',skill:'Accelerando',scene:'space',text:'The rocket needs a quickening pulse to reach the stars.',task:'Play four beats, getting a little faster each time.'}
 ]
 root.innerHTML=`<small>MUSICAL ADVENTURE</small><h2 data-name></h2>
 <div class="journey-scene" style="position:relative;overflow:hidden;border-radius:12px;background:#142d50">
 <svg viewBox="0 0 640 230" role="img" aria-label="Rocket traveling through a colorful sky" style="display:block;width:100%;height:auto">
 <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#294e82"/><stop offset="1" stop-color="#dc936f"/></linearGradient></defs>
 <rect width="640" height="230" fill="url(#sky)"/>
 <g fill="#ffe4a5"><circle cx="55" cy="35" r="3"/><circle cx="156" cy="64" r="2"/><circle cx="291" cy="25" r="3"/><circle cx="405" cy="55" r="2"/><circle cx="560" cy="30" r="3"/><path d="M500 68l4 9 10 2-8 6 2 10-8-6-8 6 2-10-8-6 10-2z"/></g>
 <g class="cloudscape" fill="#f5c4a3" opacity=".8"><path d="M0 165q30-36 63-8 30-43 72-8 45-21 68 15z"/><path d="M385 171q25-34 57-13 36-39 67-7 43-24 87 20z"/></g>
 <path class="ground" d="M0 209L80 183 150 202 236 171 320 204 407 178 503 199 575 174 640 193V230H0Z" fill="#435c78"/>
 <g class="rocket" transform="translate(95 102)">
 <path d="M0 7l-36 8 36 8z" fill="#ffb658"/>
 <path d="M-3 4Q30-20 65 12Q30 45-3 21Z" fill="#f7e8ca" stroke="#213e62" stroke-width="3"/>
 <path d="M5 3l-14-15 30 10M5 24l-14 16 30-11" fill="#e36a59"/>
 <circle cx="35" cy="12" r="10" fill="#59c2d2" stroke="#254a70" stroke-width="3"/>
 </g></svg></div>
 <p data-story></p><p data-task class="muted"></p>
 <div class="row" data-beats aria-hidden="true"></div>
 <output data-feedback aria-live="polite"></output>
 <div class="meter"><i data-progress></i></div>
 <p data-route class="muted"></p>
 <div class="row" style="margin-top:12px"><button data-start>Start adventure</button><button data-demo>Hear example</button><button data-pad>Practice beat</button><button data-low hidden>Low</button><button data-high hidden>High</button><button data-note hidden>C</button><button data-note hidden>E</button><button data-note hidden>G</button><button data-next hidden>Next stop →</button></div>`
 const q=s=>root.querySelector(s)
 let stop=0,playing=false,count=0,times=[],audio,timers=[]
 const later=(fn,ms)=>timers.push(setTimeout(fn,ms))
 function sound(n,delay=0){
  try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume()
   const t=audio.currentTime+delay,o=audio.createOscillator(),g=audio.createGain()
   o.frequency.value=440*2**((n-69)/12);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.12,t+.015);g.gain.exponentialRampToValueAtTime(.001,t+.22)
   o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.24)
  }catch{}
 }
 function draw(){
  const s=stops[stop]
  const mode=document.querySelector('#devices [data-id=mode]');if(mode)mode.value=stop===1?'sing':'hit'
  const micMode=document.querySelector('#devices [data-id=mode]');if(micMode)micMode.value=stop===1?'sing':'hit'
  q('[data-name]').textContent=s.name
  q('[data-story]').textContent=s.text;q('[data-task]').textContent=s.task
  q('[data-route]').textContent='Stop '+(stop+1)+' of 4 · '+s.skill
  q('.rocket').setAttribute('transform','translate('+(95+stop*115+count*7)+' 102)')
  q('.cloudscape').style.opacity=stop===3?'.15':'.8'
  const beats=q('[data-beats]');beats.replaceChildren()
  for(let i=0;i<(stop===2?3:4);i++){const b=document.createElement('span');b.className='light'+(i<count?' lit':'');b.textContent=stop===2?['C','E','G'][i]:stop===1?['L','H','L','H'][i]:i+1;beats.append(b)}
  q('[data-progress]').style.width=(stop*25+count/(stop===2?3:4)*25)+'%'
  q('[data-pad]').hidden=stop===1||stop===2
  q('[data-low]').hidden=q('[data-high]').hidden=stop!==1
  root.querySelectorAll('[data-note]').forEach(b=>b.hidden=stop!==2)
 }
 function reset(){
  timers.forEach(clearTimeout);timers=[];stop=0;count=0;times=[];playing=false
  q('[data-start]').hidden=false;q('[data-start]').textContent='Start adventure'
  q('[data-next]').hidden=true;q('[data-feedback]').textContent='Ready for the journey?';draw()
 }
 function example(){
  const notes=[[76,76,76,76],[55,67,55,67],[60,64,67],[76,76,76,76]][stop]
  let t=0;notes.forEach((n,i)=>{sound(n,t);t+=stop===3?[.6,.48,.38,.3][i]:.55})
 }
 function begin(){
  timers.forEach(clearTimeout);timers=[];playing=false;count=0;times=[];draw()
  q('[data-start]').hidden=true;q('[data-next]').hidden=true
  example();q('[data-feedback]').textContent='Listen to the example…'
  later(()=>{playing=true;q('[data-feedback]').textContent='Your turn!'},stop===2?1900:2400)
 }
 function input(e){
  if(!playing)return
  if(stop===0||stop===3){
   if(!['hit','side','practice'].includes(e.kind))return
   const now=performance.now(),dt=times.length?now-times.at(-1):0
   if(dt&&dt<180)return
   if(dt>1800){count=0;times=[]}
   if(stop===0&&times.length>=2&&Math.abs(dt-(times.at(-1)-times.at(-2)))>180){
    count=1;times=[now];q('[data-feedback]').textContent='Try a steady beat again.';draw();return
   }
   if(stop===3&&times.length>=2&&dt>=times.at(-1)-times.at(-2)-15){
    count=1;times=[now];q('[data-feedback]').textContent='Try speeding up each beat.';draw();return
   }
   times.push(now);count++
  }else{
   if(e.kind!=='practice'&&e.kind!=='side')return
   const value=stop===1?(e.kind==='practice'?e.note:e.note!==undefined?Number(e.note>=60):e.side):e.note===undefined?-1:e.note%12
   const target=stop===1?[0,1,0,1][count]:[0,4,7][count]
   if(value!==target){q('[data-feedback]').textContent='Listen and try the next signal again.';return}
   count++
  }
  draw()
  if(count===(stop===2?3:4)){
   playing=false;q('[data-feedback]').textContent=stop===3?'Journey complete! You reached the stars.':'Gate cleared! Ready for the next stop.'
   q('[data-next]').hidden=stop===3;q('[data-start]').hidden=stop!==3
   q('[data-start]').textContent='Play again'
   if(stop===3)q('[data-start]').onclick=()=>{reset();begin()}
  }else q('[data-feedback]').textContent=count+' of '+(stop===2?3:4)+' signals complete.'
 }
 q('[data-start]').onclick=()=>{if(stop===3&&count===4)reset();begin()}
 q('[data-demo]').onclick=example
 q('[data-next]').onclick=()=>{stop++;count=0;times=[];playing=false;q('[data-start]').hidden=false;q('[data-next]').hidden=true;q('[data-feedback]').textContent='Start when ready.';draw()}
 q('[data-pad]').onclick=()=>input({kind:'practice'})
 q('[data-low]').onclick=()=>input({kind:'practice',note:0})
 q('[data-high]').onclick=()=>input({kind:'practice',note:1})
 root.querySelectorAll('[data-note]').forEach(b=>b.onclick=()=>input({kind:'practice',note:{C:0,E:4,G:7}[b.textContent]}))
 reset()
 return {reset,input}
}
