const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
const align=(q,ref)=>dot(q,ref)<0?q.map(v=>-v):q
export function strokeTracker(send,report){
 let top,span,last,armed=false,down=false,peak=1,previous=-Infinity
 function reset(){
  top=span=last=null;down=armed=false;previous=-Infinity
  report('Raise the wand and press its button.')
 }
 function sample(data,now=performance.now()){
  if(data.byteLength<8)return
  const q=[0,2,4,6].map(i=>data.getInt16(i,true))
  const norm=Math.hypot(...q)
  if(norm<100)return
  last=q.map(v=>v/norm)
  if(!span)return
  // Project the normalized quaternion onto the calibrated stroke. This
  // tolerates either hand and the two equivalent signs of a quaternion.
  const position=dot(align(last,top).map((v,i)=>v-top[i]),span)/dot(span,span)
  if(position<=.38){armed=true;peak=Math.min(peak,position)}
  if(position>=.69&&armed){
   armed=false
   if(now-previous>=240){
    previous=now
    send(84,Math.round(127*Math.min(1,Math.max(.22,position-peak))))
   }
   peak=1
  }
 }
 function button(value){
  const pressed=value===1
  if(pressed&&!down){
   if(!last)report('Waiting for wand movement.')
   else if(!top){top=last;report('Lower the wand and press again.')}
   else if(!span){
    const delta=align(last,top).map((v,i)=>v-top[i])
    if(Math.hypot(...delta)<.075)report('Tilt a little farther down and press again.')
    else{span=delta;report('Ready. Lift the tip, then conduct down. Press the wand button to restart the phrase.')}
   }else send(85,127)
  }
  down=pressed
 }
 return {reset,sample,button}
}

// Four even downbeats, then four quicker ones. Each stroke changes the
// transport for both the score and the camera. Coast back if playing stops.
export function installWand(root,active,clock=()=>performance.now()){
  const prompt=document.createElement('output')
  prompt.style.cssText='position:absolute;top:32%;left:50%;transform:translateX(-50%);background:#061725ed;color:#ffdf95;font:600 16px system-ui;max-width:72%;padding:6px 14px;border-radius:12px;pointer-events:none;z-index:9'
  prompt.hidden=true
  root.append(prompt)
  let timer,times=[],target=0,pace=1,last=-Infinity,ready=false
  function say(text){
    clearTimeout(timer)
    prompt.textContent=text
    prompt.hidden=false
    timer=setTimeout(()=>{prompt.hidden=true},4500)
  }
  function reset(){
    times=[];strengths=[];target=0;pace=1;level=1;last=-Infinity
  }
  let beats=4,interval=650,level=1,gesture='Four steady beats',dynamic=false,strengths=[]
  function setScore(theme){
    reset()
    beats=theme.meter===3?3:theme.meter===2?2:4
    interval=60000/(theme.pulse||theme.bpm||92)
    gesture=theme.gesture||('Count to '+beats)
    dynamic=theme.meter===0||theme.meter===1||interval>=900||/grow|stretch|slow|float|long/i.test(gesture)
    if(ready&&theme.mode!=='quiet'&&theme.mode!=='guided')say(gesture+' · '+(dynamic?'Start gently':'Steady beat'))
  }
  function stroke(note,velocity=96){
    if(note===85){reset();say(gesture+' · Lift and sweep down');return}
    if(!active())return
    window.NautilusNavigationKeys?.beat?.()
    const now=clock()
    if(now-last>2400 || times.length===beats*2)reset()
    if(times.length&&!dynamic){
      const observed=now-last
      pace=Math.max(.7,Math.min(1.4,interval/observed))
    }
    level=.55+.65*velocity/127
    last=now
    times.push(now);strengths.push(velocity)
    const n=times.length
    if(n===beats){
      target=(times[n-1]-times[0])/(n-1)
      const even=times.slice(1).every((t,i)=>Math.abs(t-times[i]-target)<target*.28)
      say(dynamic?'Now make bigger sweeps':(even?'Steady! ':'')+'Now '+beats+' quicker beats')
    }else if(n===beats*2){
      const faster=(times[n-1]-times[beats])/(beats-1)<target*.92
      const sum=a=>a.reduce((x,y)=>x+y,0)
      const louder=sum(strengths.slice(beats))>sum(strengths.slice(0,beats))+beats*6
      say(dynamic?(louder?'You made a crescendo!':'Try smaller sweeps first'):
        faster?'You sped up the music!':'Try again · Start slowly, then speed up')
    }else say((dynamic?(n<=beats?'Soft':'Louder'):(n<=beats?gesture:'Quicker'))+' · '+((n-1)%beats+1)+' of '+beats)
  }
  const tracker=strokeTracker(stroke,text=>{
    ready=text.startsWith('Ready.')
    say(ready?'Ready · Conduct four steady downbeats':text)
  })
  window.addEventListener('astrarium-kano',e=>{
    const {kind,bytes}=e.detail||{}
    if(kind==='connected'){reset();tracker.reset()}
    if(kind==='disconnected'){reset();tracker.reset();say('Wand disconnected')}
    if(kind==='button' && bytes?.length)tracker.button(bytes[0])
    if(kind==='quaternion' && Array.isArray(bytes) && (!ready||active()))
      tracker.sample(new DataView(Uint8Array.from(bytes).buffer),clock())
  })
  function response(value){
    const fade=Math.min(1,Math.max(0,(clock()-last-1300)/900))
    return value+(1-value)*fade
  }
  return {reset,setScore,tap:()=>stroke(84,times.length<beats?55:110),expression:()=>response(level),tempo:()=>response(pace)}
}
