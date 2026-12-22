import {createAdventure} from './midi-adventure.mjs'

// Each expedition has three gates. Patterns are relative to a comfortable
// player tempo unless a demonstration specifies a rhythm.
const routes=[
 ['Moon Garden','Beat · melody','Grow a garden of moonflowers.', ['beat',4],['notes',[60,62,64]],['rhythm',[1,1,2,1]]],
 ['Crystal Caverns','Echo · pitch','Answer the crystals underground.', ['contour',[0,1,0]],['notes',[67,64,60]],['contour',[1,0,1,1]]],
 ['Ocean of Sound','Rhythm · tempo','Guide a musical submarine through the reef.', ['rhythm',[1,2,1,2]],['beat',5],['tempo','slow']],
 ['Comet Chase','Tempo · melody','Follow a comet across the sky.', ['tempo','fast'],['notes',[60,64,67,72]],['tempo','fast']],
 ['Forest Orchestra','Dynamics · rhythm','Wake the forest with a gentle concert.', ['dynamics',[45,105,45]],['rhythm',[1,1,1,2]],['notes',[62,65,69]]],
 ['Rainbow Bridge','Pitch · contour','Build a bridge from musical colors.', ['notes',[60,62,64,67]],['contour',[0,0,1,1]],['notes',[67,64,60]]],
 ['Thunder Valley','Drums · dynamics','Send thunder rolling across the valley.', ['beat',4],['dynamics',[50,110,110,50]],['rhythm',[1,1,2,2]]],
 ['Ice Palace','Melody · echo','Unlock the palace with icy echoes.', ['notes',[62,65,69]],['contour',[1,1,0]],['notes',[69,65,62,60]]],
 ['Desert Caravan','Rhythm · beat','Cross the dunes with a marching pulse.', ['beat',4],['rhythm',[2,1,1,2]],['beat',6]],
 ['Aurora Station','Voice · melody','Tune the station to the northern lights.', ['contour',[0,1,1,0]],['notes',[60,63,67]],['contour',[1,0,1,0]]],
 ['Volcano Trail','Tempo · dynamics','Climb the mountain as the music grows.', ['dynamics',[35,75,115]],['tempo','fast'],['rhythm',[1,2,1,1]]],
 ['Firefly Meadow','Rhythm · pitch','Light the meadow one signal at a time.', ['rhythm',[1,1,2]],['notes',[64,67,64,60]],['dynamics',[100,40,100]]],
 ['Planet Parade','Beat · melody','Lead a parade around the planets.', ['beat',4],['notes',[60,65,67,65]],['rhythm',[1,2,1,1,2]]],
 ['Echo Lighthouse','Voice · rhythm','Send a beacon across the water.', ['contour',[0,1,0,1]],['rhythm',[1,1,3]],['beat',4]],
 ['Clockwork City','Tempo · rhythm','Synchronize the city’s musical clocks.', ['beat',5],['tempo','slow'],['rhythm',[1,1,1,2,1]]],
 ['Star Harbor','Melody · dynamics','Bring the ships home with a final song.', ['notes',[67,64,62,60]],['dynamics',[40,70,110]],['notes',[60,64,67,72]]]
]
const noteNames=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B']
const describe=([kind,value])=>({
 beat:'Play '+value+' evenly spaced beats.',
 rhythm:'Echo the rhythm. The numbers show beats between hits.',
 tempo:value==='fast'?'Play four hits, getting faster each time.':'Play four hits, getting slower each time.',
 notes:'Play the displayed notes in order. Any octave works.',
 contour:'Play or sing the low and high signals in order.',
 dynamics:'Play the signals softly or loudly. MIDI velocity or the practice buttons work.'
}[kind])
function labels([kind,v]){
 if(kind==='notes')return v.map(n=>noteNames[n%12])
 if(kind==='contour')return v.map(n=>n?'High':'Low')
 if(kind==='dynamics')return v.map(n=>n>=64?'Loud':'Soft')
 if(kind==='rhythm')return Array.from({length:v.length+1},(_,i)=>i===0?'Hit':'+ '+v[i-1])
 return Array.from({length:kind==='beat'?v:4},(_,i)=>String(i+1))
}
export function createMissionFleet(root){
 root.innerHTML=`<small>MISSION LIBRARY</small><h2>Choose an expedition</h2>
 <label>Adventure <select data-route-select style="width:100%;padding:10px;margin:8px 0"></select></label>
 <p class="muted" data-description></p><div data-original></div><div data-journey hidden></div>`
 const q=s=>root.querySelector(s),select=q('[data-route-select]')
 select.add(new Option('Star Passage · original adventure','0'))
 routes.forEach(([name,skills],i)=>select.add(new Option(name+' · '+skills,String(i+1))))
 const original=createAdventure(q('[data-original]'))
 const panel=q('[data-journey]')
 panel.innerHTML=`<section><small data-skill></small><h2 data-title></h2>
 <div style="background:linear-gradient(#19365d,#785b79);border-radius:12px;padding:14px;overflow:hidden">
 <svg viewBox="0 0 520 125" role="img" aria-label="Expedition rocket and destination" style="display:block;width:100%">
 <g fill="#ffe2a3"><circle cx="32" cy="22" r="2"/><circle cx="165" cy="35" r="3"/><circle cx="286" cy="18" r="2"/><circle cx="394" cy="40" r="3"/><path d="M476 34l6 13 15 2-11 10 3 15-13-8-13 8 3-15-11-10 15-2z"/></g>
 <path d="M15 99H490" stroke="#c5a68f" stroke-dasharray="5 7"/>
 <g data-ship><path d="M0 0l-25 10 25 8" fill="#ffb85a"/><path d="M0 0Q25-18 52 9Q25 33 0 18Z" fill="#f4e5c8"/><circle cx="29" cy="8" r="8" fill="#50bdd2"/><path d="M4 0l-12-12 26 7M4 19l-12 12 26-7" fill="#e67360"/></g></svg></div>
 <p data-story></p><p class="muted" data-task></p>
 <div class="row" data-labels></div><output data-status aria-live="polite"></output>
 <div class="meter"><i data-bar></i></div>
 <div class="row" style="margin-top:10px"><button data-begin>Start gate</button><button data-hear>Hear example</button><button data-reset>Restart expedition</button><button data-next hidden>Next gate →</button></div>
 <div class="row" data-practice style="margin-top:12px"></div></section>`
 const p=s=>panel.querySelector(s)
 let route=0,gate=0,playing=false,step=0,times=[],timers=[],audio
 function clear(){playing=false;timers.forEach(clearTimeout);timers=[]}
 function sound(n,t,d=.18,volume=.12){
  try{audio??=new AudioContext();if(audio.state==='suspended')audio.resume()
   const at=audio.currentTime+t,o=audio.createOscillator(),g=audio.createGain()
   o.frequency.value=440*2**((n-69)/12);g.gain.setValueAtTime(0,at)
   g.gain.linearRampToValueAtTime(volume,at+.012);g.gain.exponentialRampToValueAtTime(.001,at+d)
   o.connect(g);g.connect(audio.destination);o.start(at);o.stop(at+d+.01)
  }catch{}
 }
 const challenge=()=>routes[route-1][3+gate]
 function demo(){
  if(!route)return
  const [kind,v]=challenge()
  let notes,spacing
  if(kind==='notes')notes=v
  else if(kind==='contour')notes=v.map(x=>x?67:55)
  else if(kind==='dynamics')notes=v.map(()=>64)
  else notes=Array(kind==='rhythm'?v.length+1:kind==='beat'?v:4).fill(76)
  let t=0
  notes.forEach((n,i)=>{
   sound(n,t,.18,kind==='dynamics'?(v[i]>=64?.16:.045):.12)
   spacing=kind==='rhythm'?(v[i]||1)*.4:kind==='tempo'?(v==='fast'?[.65,.5,.38,.3]:[.32,.42,.55,.7])[i]:.5
   t+=spacing
  })
  return t
 }
 function draw(){
  if(!route)return
  const [name,skills,story]=routes[route-1],ch=challenge(),ls=labels(ch)
  const palettes=[['#19365d','#785b79'],['#273456','#69518c'],['#104660','#167d86'],['#172953','#563d83'],['#285245','#658452'],['#365481','#ae668b'],['#34465e','#796887'],['#244d76','#70a6b8'],['#705039','#ba7754'],['#153f54','#407e73'],['#592f42','#ab593f'],['#234932','#68844f'],['#29356a','#755381'],['#22495b','#508799'],['#26374d','#665a77'],['#1c3358','#785273']]
  const [sky,horizon]=palettes[route-1]
  p('svg').parentElement.style.background='linear-gradient('+sky+','+horizon+')'
  p('[data-skill]').textContent='GATE '+(gate+1)+' OF 3 · '+skills
  p('[data-title]').textContent=name;p('[data-story]').textContent=story
  p('[data-task]').textContent=describe(ch)
  p('[data-labels]').replaceChildren();p('[data-practice]').replaceChildren()
  ls.forEach((l,i)=>{const b=document.createElement('span');b.className='light'+(i<step?' lit':'');b.textContent=l;p('[data-labels]').append(b)})
  p('[data-bar]').style.width=(gate+step/ls.length)/3*100+'%'
  p('[data-ship]').setAttribute('transform','translate('+(45+(gate+step/ls.length)*125)+' 75)')
  const mode=document.querySelector('#devices [data-id=mode]')
  if(mode)mode.value=ch[0]==='contour'?'sing':'hit'
  const options=ch[0]==='notes'?[...new Set(ch[1])].map(n=>[noteNames[n%12],{note:n}]):ch[0]==='contour'?[['Low',{side:0}],['High',{side:1}]]:ch[0]==='dynamics'?[['Soft',{velocity:40}],['Loud',{velocity:110}]]:[['Tap beat',{}]]
  for(const [label,data] of options){
   const b=document.createElement('button');b.textContent=label
   b.onclick=()=>input({kind:'practice',...data});p('[data-practice]').append(b)
  }
 }
 function reset(){
  clear();gate=step=0;times=[]
  if(route){draw();p('[data-status]').textContent='Ready for the expedition?';p('[data-begin]').hidden=false;p('[data-next]').hidden=true}
 }
 function input(e){
  if(!route){original.input(e);return}
  if(!playing)return
  const ch=challenge(),[kind,v]=ch,ls=labels(ch)
  if(['beat','rhythm','tempo'].includes(kind)){
   if(!['hit','side','practice'].includes(e.kind))return
   const now=performance.now(),dt=times.length?now-times.at(-1):0
   if(dt&&dt<160)return
   if(dt>2200){step=0;times=[]}
   if(times.length>=2){
    const prev=times.at(-1)-times.at(-2)
    let ok=kind==='tempo'?(v==='fast'?dt<prev-12:dt>prev+12):kind==='beat'?Math.abs(dt-prev)<180:true
    if(kind==='rhythm'){
     const unit=(times[1]-times[0])/v[0],expected=unit*v[step-1]
     ok=Math.abs(dt-expected)<Math.max(140,expected*.3)
    }
    if(!ok){step=1;times=[now];draw();p('[data-status]').textContent='Try the pattern again.';return}
   }
   times.push(now);step++
  }else{
   if(!['side','practice','hit'].includes(e.kind))return
   let good=false
   if(kind==='notes')good=e.note!==undefined&&e.note%12===v[step]%12
   if(kind==='contour')good=(e.note!==undefined?Number(e.note>=60):e.side)===v[step]
   if(kind==='dynamics')good=e.velocity!==undefined&&Number(e.velocity>=64)===Number(v[step]>=64)
   if(!good){p('[data-status]').textContent='Try the next signal again.';return}
   step++
  }
  draw()
  if(step===ls.length){
   playing=false;p('[data-status]').textContent=gate===2?'Expedition complete!':'Gate cleared!'
   p('[data-next]').hidden=gate===2;p('[data-begin]').hidden=gate!==2
  }else p('[data-status]').textContent=step+' of '+ls.length+' signals complete.'
 }
 select.onchange=()=>{
  original.reset();route=Number(select.value)
  q('[data-original]').hidden=!!route;panel.hidden=!route
  q('[data-description]').textContent=route?routes[route-1][2]:'Four stops through the stars.'
  reset()
 }
 p('[data-begin]').onclick=()=>{
  clear();if(gate===2&&step===labels(challenge()).length)reset()
  step=0;times=[];draw();p('[data-begin]').hidden=true;p('[data-next]').hidden=true
  const duration=demo()||0
  p('[data-status]').textContent='Listen to the example…'
  timers.push(setTimeout(()=>{playing=true;p('[data-status]').textContent='Your turn!'},duration*1000+150))
 }
 p('[data-hear]').onclick=()=>{clear();demo();p('[data-begin]').hidden=false;p('[data-status]').textContent='Example played. Start the gate when ready.'}
 p('[data-reset]').onclick=reset
 p('[data-next]').onclick=()=>{clear();gate++;step=0;times=[];draw();p('[data-next]').hidden=true;p('[data-begin]').hidden=false;p('[data-status]').textContent='Ready for the next gate?'}
 q('[data-description]').textContent='Four stops through the stars.'
 return {reset(){original.reset();reset()},input}
}
