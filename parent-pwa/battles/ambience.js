import {ridgeSmoke} from './chronology.js'
import {legs,hoofPath,period} from './draft.js'

// Nonmusical environmental effects. Generate locally after explicit opt-in.
export function noiseBuffer(ctx,impact=false){
  const rate=ctx.sampleRate,n=Math.round(rate*(impact?.19:11))
  const buffer=ctx.createBuffer(impact?1:2,n,rate)
  let seed=1863
  const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648-1)
  const pole=hz=>1-Math.exp(-2*Math.PI*hz/rate)
  const high=pole(2800),low=pole(290),base=pole(63),slow=pole(.46)
  for(let channel=0;channel<buffer.numberOfChannels;channel++){
    const samples=buffer.getChannelData(channel)
    let fine=0,body=0,rumble=0,gust=0
    for(let i=0;i<n;i++){
      const air=noise(),t=i/rate
      fine+=high*(air-fine)
      body+=low*(fine-body)
      rumble+=base*(body-rumble)
      gust+=slow*(noise()-gust)
      const edge=Math.min(1,i/128,(n-1-i)/128)
      const value=impact?
        ((body-rumble)*3.4*Math.exp(-28*t)+fine*.58*Math.exp(-87*t)+rumble*1.4*Math.exp(-18*t)):
        (body-rumble+.065*fine)*Math.max(.17,Math.min(1,.54+gust*44))
      samples[i]=edge*Math.tanh(value)
    }
  }
  return buffer
}

// Crossings of the actual hoof landing phase. Seeking must never play a
// backlog of impacts or replay the last contact when a scene is paused.
export function contacts(previous,now){
  if(previous===null || now<=previous || now-previous>.25)return []
  return legs.filter(l=>Math.floor(now/period+l.phase)>Math.floor(previous/period+l.phase))
}

// A short heel impact followed by a softer scrape. Both components are
// filtered noise. The grass version has less high-frequency energy.
export function footBuffer(ctx,grass){
  const rate=ctx.sampleRate,n=Math.round(.23*rate)
  const buffer=ctx.createBuffer(1,n,rate),samples=buffer.getChannelData(0)
  let seed=grass?113:159,thud=0,grit=0
  const pole=hz=>1-Math.exp(-2*Math.PI*hz/rate)
  const a=pole(grass?170:245),b=pole(grass?1250:3400)
  for(let i=0;i<n;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const t=i/rate,value=seed/2147483648-1
    thud+=a*(value-thud)
    grit+=b*(value-grit)
    const envelope=Math.exp(-32*t)+.42*Math.exp(-(((t-.073)/.032)**2))
    const scrape=Math.exp(-(((t-.096)/.052)**2))
    samples[i]=Math.min(1,i/90,(n-i-1)/90)*Math.tanh(thud*3*envelope+(grit-thud)*.26*scrape)
  }
  return buffer
}

// Short, unpitched leather impacts against stone. The toe follows
// the heel, with a little grit moving as the load settles.
export function stoneStep(ctx){
  const rate=ctx.sampleRate
  const buffer=ctx.createBuffer(1,Math.round(.18*rate),rate)
  const data=buffer.getChannelData(0)
  let seed=71863,low=0,high=0
  const body=1-Math.exp(-2*Math.PI*390/rate),edge=1-Math.exp(-2*Math.PI*4900/rate)
  for(let i=0;i<data.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const t=i/rate,noise=seed/2147483648-1
    low+=body*(noise-low)
    high+=edge*(noise-high)
    const strike=Math.exp(-54*t)+.43*Math.exp(-(((t-.041)/.011)**2))
    const grit=.16*Math.exp(-(((t-.076)/.033)**2))
    data[i]=Math.min(1,i/(rate*.0007),(data.length-1-i)/(rate*.006))*
      Math.tanh(3.1*low*strike+(high-low)*(.83*strike+grit))
  }
  return buffer
}

function distantNoise(ctx){
  const rate=ctx.sampleRate
  const buffer=ctx.createBuffer(1,Math.round(rate*1.6),rate)
  const samples=buffer.getChannelData(0)
  const pole=1-Math.exp(-2*Math.PI*166/rate)
  let seed=703,air=0,low=0,blast=0
  for(let i=0;i<samples.length;i++){
    const t=i/rate
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    const noise=seed/2147483648-1
    blast+=(noise-blast)*(1-Math.exp(-26000/rate))
    air+=pole*(noise-air)
    low+=pole*.42*(air-low)
    const envelope=(1-Math.exp(-60*t))*Math.exp(-3.1*t)*(1-t/1.6)
    const attack=(blast-air)*Math.exp(-52*t)*Math.min(1,t*1900)
    samples[i]=Math.tanh((air+4*low)*envelope+.85*attack)
  }
  return buffer
}

// A short broadband report and softer diffuse reflections. Keep the
// peak bounded even when several neighboring cues arrive together.
function report(ctx){
  const rate=ctx.sampleRate
  const buffer=ctx.createBuffer(1,Math.round(rate*.72),rate)
  const data=buffer.getChannelData(0)
  let seed=1701,body=0,air=0
  for(let i=0;i<data.length;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    const t=i/rate,n=seed/2147483648-1
    air+=(n-air)*(1-Math.exp(-19000/rate))
    body+=(air-body)*(1-Math.exp(-1900/rate))
    const snap=air*Math.exp(-93*t)+2.6*body*Math.exp(-21*t)
    const tail=body*(.34+.55*Math.exp(-(((t-.14)/.044)**2)))*Math.exp(-5*t)
    data[i]=Math.tanh(snap+tail)*Math.min(1,i/30,(data.length-i)/400)
  }
  return buffer
}

// Approximate acoustic shadow from the elevation grid. Cap the ray cost
// for long paths. Only sample while a report is actually sounding.
export function reportPath(from,to,right,height){
  const dx=from.x-to.x,dy=from.y-to.y,dz=from.z-to.z
  const distance=Math.hypot(dx,dy,dz)
  const n=Math.min(96,Math.ceil(Math.hypot(dx,dz)/8))
  let obstruction=0
  if(height)for(let i=1;i<n;i++){
    const f=i/n
    obstruction=Math.max(obstruction,height(to.x+dx*f,to.z+dz*f)-(to.y+dy*f))
  }
  const shade=Math.min(1,obstruction/4)
  return {
    distance,
    pan:Math.max(-1,Math.min(1,(dx*right[0]+dy*right[1]+dz*right[2])/Math.max(1,distance))),
    cutoff:(340+14660/(1+(distance/115)**1.55))*(1-.7*shade),
    transmission:1-.58*shade
  }
}

export function environment(buttons,footsteps,volley=[],height){
  let crack
  let ctx,master,air,wind,impact,rumble,priorRidge,enabled=false,previous=null,priorSite,priorDay
  const steps=[],voices=new Set(),reports=new Map()
  const supported=typeof AudioContext==='function'
  function reflect(){
    for(const button of buttons){
      button.hidden=!supported
      button.textContent=enabled?'Sound on':'Sound off'
      button.setAttribute('aria-pressed',String(enabled))
    }
  }
  function mute(){
    previous=null
    for(const source of voices)source.stop()
    voices.clear()
    reports.clear()
    if(!ctx)return
    master.gain.cancelScheduledValues(ctx.currentTime)
    master.gain.setValueAtTime(0,ctx.currentTime)
  }
  function toggle(){
    if(!ctx){
      ctx=new AudioContext()
      master=ctx.createGain()
      master.gain.value=0
      master.connect(ctx.destination)
      air=ctx.createBiquadFilter()
      air.type='lowpass'
      air.connect(master)
      wind=ctx.createBufferSource()
      wind.buffer=noiseBuffer(ctx)
      wind.loop=true
      wind.connect(air)
      wind.start()
      impact=noiseBuffer(ctx,true)
      steps.push(footBuffer(ctx,false),footBuffer(ctx,true),stoneStep(ctx))
    }
    enabled=!enabled
    reflect()
    if(enabled)ctx.resume().catch(()=>{enabled=false;reflect();mute()})
    else{mute();ctx.suspend().catch(()=>{})}
  }
  for(const button of buttons)button.onclick=toggle
  document.addEventListener('visibilitychange',()=>{if(document.hidden)mute()})
  window.addEventListener('pagehide',mute)
  reflect()
  return (site,day,time,camera,anchor,amount,playing,ridge=null,continuous=false,offset=0)=>{
    if(!enabled)return
    if(!playing || amount<=0 || document.hidden){mute();return}
    // Slow rendered frames can span a report. Only the playback clock
    // opts in to a wider window. Drop stale events after a long stall.
    // Keep wind and active footfalls alive through the wall crossing.
    // Emitters still use the local time of the currently loaded scene.
    const now=time+offset
    const windowSeconds=continuous?.65:.25
    if(site!==priorSite || day!==priorDay || ridge!==priorRidge || now<previous || now-previous>windowSeconds && previous!==null)mute()
    const localPrevious=previous===null?null:previous-offset
    priorRidge=ridge
    priorSite=site
    priorDay=day
    const t=ctx.currentTime
    const ramp=(param,value)=>{param.cancelScheduledValues(t);param.setTargetAtTime(value,t,.045)}
    ramp(master.gain,.33*amount)
    ramp(air.frequency,[1100,2300,1350,950,610,1250,1530][site])
    function direct(voice,initial){
      const {distance,pan,cutoff,transmission}=reportPath(voice.origin,camera.position,camera.matrixWorld.elements,height)
      function apply(param,value){
        if(initial)param.value=value
        else ramp(param,value)
      }
      apply(voice.pan.pan,pan)
      apply(voice.filter.frequency,Math.min(ctx.sampleRate*.47,cutoff))
      apply(voice.gain.gain,transmission*voice.level/(1+distance/voice.range))
    }
    for(const voice of reports.values())direct(voice,false)
    function play(buffer,dx,dz,distance,volume,speed=1,origin,range){
      const source=ctx.createBufferSource(),gain=ctx.createGain(),pan=ctx.createStereoPanner()
      source.buffer=buffer
      source.playbackRate.value=speed
      gain.gain.value=volume
      const right=camera.matrixWorld.elements
      pan.pan.value=Math.max(-1,Math.min(1,(dx*right[0]+dz*right[2])/Math.max(1,distance)))
      if(origin){
        const filter=ctx.createBiquadFilter()
        filter.type='lowpass'
        filter.Q.value=-3
        const voice={origin,range,level:volume,filter,gain,pan}
        direct(voice,true)
        reports.set(source,voice)
        source.connect(filter).connect(gain)
      }else source.connect(gain)
      gain.connect(pan).connect(master)
      voices.add(source)
      source.onended=()=>{voices.delete(source);reports.delete(source)}
      source.start()
    }
    if(site===0 && day!==3){
      for(const leg of contacts(localPrevious,time)){
        const dx=anchor.x-8+leg.x-camera.position.x
        const dz=anchor.z+4.2+hoofPath(leg,time).z-camera.position.z
        const distance=Math.hypot(dx,anchor.y-camera.position.y,dz)
        if(distance<=45)play(impact,dx,dz,distance,(leg.front?1.5:1.18)/(1+.053*distance*distance))
      }
    }
    if(previous!==null && now>previous && voices.size<12){
      for(const cue of volley){
        const dx=cue.world.x-camera.position.x
        const dz=cue.world.z-camera.position.z
        const distance=Math.hypot(dx,dz,cue.world.y-camera.position.y)
        const arrival=cue.time+distance/343
        if(localPrevious<arrival && time>=arrival && voices.size<12){
          crack??=report(ctx)
          play(crack,dx,dz,distance,.29,.93+.11*Math.sin(cue.time*13),cue.world,32)
        }
      }
      if(ridge)for(const [start,north,east] of ridgeSmoke){
        const dx=ridge.x+east-camera.position.x,dz=ridge.z-north-camera.position.z
        const x=ridge.x+east,z=ridge.z-north
        const y=height?height(x,z)+1:camera.position.y
        const distance=Math.hypot(dx,dz,y-camera.position.y)
        const arrival=start+distance/343
        if(localPrevious<arrival && time>=arrival){
          rumble??=distantNoise(ctx)
          play(rumble,dx,dz,distance,.86,.94+.09*Math.sin(start),{x,y,z},90)
        }
      }
      const hits=[]
      if(now-previous<=.25)footsteps(localPrevious,(point,side,phase,surface)=>{
        const d=point.distanceTo(camera.position)
        if(d<13)hits.push({d,dx:point.x-camera.position.x,dz:point.z-camera.position.z,side,phase,surface})
      })
      hits.sort((a,b)=>a.d-b.d)
      // A dense marching column can fill every voice between frames.
      // Keep room for overlapping reports even before the first shot.
      const footLimit=volley.length || ridge?8:12
      const available=Math.max(0,Math.min(5,footLimit-(voices.size-reports.size),12-voices.size))
      for(const {d,dx,dz,side,phase,surface} of hits.slice(0,available)){
        const level=.82*(1-d/13)/(1+.13*d*d)
        play(steps[surface==='stone'?2:Number(site===2)],dx,dz,d,level,1+.065*Math.sin(phase)+side*.025)
      }
    }
    previous=now
  }
}
