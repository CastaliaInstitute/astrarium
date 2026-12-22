// A tap is one beat. MIDI timing clock is 24 pulses per quarter note.
export function tempoTracker(){
 let last,intervals=[],source
 function reset(){last=source=undefined;intervals=[]}
 function tap(time,origin){
  if(!Number.isFinite(time))return
  if(source!==origin||time-last>2100)reset()
  if(last!==undefined){
   const dt=time-last
   if(dt<240)return // ignore switch bounce, two simultaneous pads and clap echoes
   intervals.push(dt)
   if(intervals.length>7)intervals.shift()
  }
  last=time;source=origin
  if(intervals.length<2)return {count:intervals.length+1}
  const sorted=[...intervals].sort((a,b)=>a-b)
  const mid=Math.floor(sorted.length/2)
  const median=(sorted[mid]+sorted[(sorted.length-1)>>1])/2
  const close=intervals.filter(n=>Math.abs(n-median)<=median*.15)
  const period=close.length?close.reduce((a,b)=>a+b,0)/close.length:median
  return {count:intervals.length+1,bpm:Math.round(60000/period),period,
   steady:intervals.length>=3&&close.length>=intervals.length-1&&close.length>=3}
 }
 return {tap,reset}
}

export function tempoSensor(){
 const panel=document.createElement('details')
 panel.className='tempo-sensor'
 panel.innerHTML=`<summary>Metronome sensor</summary>
 <div class="tempo-pad">
 <button type="button" class="tempo-tap">Tap beat</button>
 <strong class="tempo-rate">— BPM</strong>
 <span class="tempo-lights" aria-hidden="true">○ ○ ○ ○</span>
 <button type="button" class="tempo-hold" disabled>Keep pulse</button>
 <button type="button" class="tempo-reset">Reset</button>
 <label><input type="checkbox"> MIDI clock</label>
 </div>
 <div class="tempo-reading" role="status">Tap three times or press T.</div>`
 const get=s=>panel.querySelector(s)
 const rate=get('strong'),lights=get('.tempo-lights'),reading=get('.tempo-reading'),clock=get('input')
 const tracker=tempoTracker()
 const follow=get('.tempo-hold')
 let idle,flash,pulses=0,port,beat=0,held=false,period,lastBeat,tick
 function pulse(n){
  lights.textContent=[0,1,2,3].map(i=>i===n?'●':'○').join(' ')
  clearTimeout(flash)
  flash=setTimeout(()=>{lights.textContent='○ ○ ○ ○'},135)
 }
 follow.onclick=()=>{
  if(tick!==undefined){reset();return}
  if(!period)return
  clearTimeout(idle)
  reading.textContent='Following the last tempo · visual only'
  follow.textContent='Stop pulse'
  // Schedule against the last measured onset, not the preceding timer callback.
  function next(minimum=1){
   const offset=Math.max(minimum,Math.floor((performance.now()-lastBeat)/period)+1)
   tick=setTimeout(()=>{pulse((beat-1+offset)%4);next(offset+1)},Math.max(1,lastBeat+offset*period-performance.now()))
  }
  next()
 }
 function reset(){
  clearTimeout(idle);clearTimeout(flash);clearTimeout(tick)
  tick=period=undefined;follow.disabled=true;follow.textContent='Keep pulse'
  pulses=beat=0;port=undefined;tracker.reset()
  rate.textContent='— BPM';lights.textContent='○ ○ ○ ○'
  reading.textContent=clock.checked?'Waiting for MIDI timing clock.':'Tap three times or press T.'
 }
 function tap(origin,time=performance.now()){
  if(!panel.open||document.hidden||clock.checked&&origin!=='MIDI clock')return
  if(tick!==undefined)return
  const sample=tracker.tap(time,origin)
  if(!sample)return
  if(sample.count===1)beat=0
  pulse(beat++%4)
  lastBeat=time;period=sample.period;follow.disabled=!period
  clearTimeout(idle)
  idle=setTimeout(reset,2600)
  rate.textContent=sample.bpm?sample.bpm+' BPM':'— BPM'
  const name=origin.startsWith('MIDI:')?'MIDI pad':origin
  reading.textContent=name+' · '+(sample.steady?'Steady':sample.bpm?'Listening…':sample.count===2?'One more beat':'Two more beats')
 }
 function clockMessage(byte,id,time){
  if(!panel.open||!clock.checked||document.hidden||tick!==undefined)return
  if(byte===250||byte===252){
   if(!port||port===id)reset()
   return
  }
  if(byte!==248||port&&port!==id)return
  port=id
  if(pulses++%24===0)tap('MIDI clock',time)
 }
 function capture(action,origin,time){
  if(!panel.open||clock.checked)return false
  if(action.kind==='conduct'&&action.restart){reset();return true}
  if(action.kind==='hit'||action.kind==='conduct'||action.note!==undefined&&action.bytes[0]!==158){
   tap(origin,time)
   return true
  }
  return false
 }
 function atlas(op){
  if(op==='S'){held=false;return false}
  if(op!=='F'&&op!=='D')return false
  const first=!held
  held=true
  if(!panel.open||clock.checked)return false
  if(first)tap('Atlas')
  return true
 }
 const pad=get('.tempo-tap')
 pad.style.touchAction='manipulation'
 pad.onpointerdown=e=>{if(e.isPrimary&&e.button===0)tap('Touch')}
 pad.onclick=e=>{if(!e.detail)tap('Touch')}
 get('.tempo-reset').onclick=reset
 clock.onchange=reset
 panel.ontoggle=reset
 function stop(){held=false;panel.open=false;reset()}
 return {panel,clockMessage,capture,atlas,stop,reset}
}
