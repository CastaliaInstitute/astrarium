import {prepareInstruments} from './saucer-instruments.js'
import {composeSiteTheme,playThemeVoice} from './nautilus-site-themes.js'

// Both sound and cursor follow the native route clock, including warp and holds.
export function createRide(root){
  const panel=document.createElement('div')
  const staff=document.createElement('canvas')
  staff.width=720
  staff.height=100
  staff.style.cssText='position:static!important;display:block!important;width:100%!important;height:auto!important;transform:none!important'
  panel.style.cssText='display:none;position:absolute;top:19%;left:50%;transform:translateX(-50%);width:min(390px,62vw);pointer-events:none;background:#061725de;border-radius:14px;z-index:5'
  panel.append(staff)
  root.append(panel)
  let theme,melody,events,ctx,audio,layer,next,last,previous
  function silence(){
    if(audio)audio.close().catch(()=>{})
    audio=layer=null
  }
  function start(site){
    silence()
    previous=0
    theme=composeSiteTheme(site)
    events=theme.events.slice().sort((a,b)=>a.at-b.at)
    melody=events.filter(e=>e.channel===0)
    next=0
    last=-1
    // Sample the lead at 64 positions for the bounded native bridge. Keep
    // every original onset and duration in the sound and notation below.
    if(!melody.length)return ""
    let i=0
    return Array.from({length:64},(_,slot)=>{
      while(i+1<melody.length && melody[i+1].at<=theme.duration*slot/64)i++
      return slot*2+':'+Math.min(96,Math.max(36,melody[i].n))
    }).join(',')
  }
  function update(u,held,music,tempo=1,show=true,expression=1){
    if(!melody.length){panel.style.display='none';return 1}
    if(theme.mode==='quiet')show=false
    if(u<previous){silence();last=-1}
    previous=u
    const display=held||!show?'none':'block'
    if(panel.style.display!==display)panel.style.display=display
    const time=u*theme.duration
    if(held || !music || !window.AudioContext){
      silence()
      if(held)return u
    }else{
      if(!audio){
        audio=new AudioContext()
        prepareInstruments(audio,theme)
        if(audio.state==='suspended')audio.resume().catch(()=>{})
        const gain=audio.createGain()
        gain.gain.value=.7
        gain.connect(audio.destination)
        if(window.astralTap)window.astralTap(gain,audio)
        layer={theme,gain}
        next=0
      }
      const level=(theme.mode==='quiet'?.32:.75)*expression
      if(layer.gain.gain.setTargetAtTime)layer.gain.gain.setTargetAtTime(level,audio.currentTime,.045)
      // Schedule only a short distance ahead so drum hits can change the pace.
      while(next<events.length && events[next].at<=time+.06*tempo){
        const event=events[next++]
        const remaining=event.duration-Math.max(0,time-event.at)
        if(remaining<=0)continue
        const duration=Math.min(5,remaining/tempo)
        playThemeVoice(audio,layer,{...event,duration},audio.currentTime+Math.max(0,event.at-time)/tempo)
      }
    }
    const wake=Math.min(1,u+.05*tempo/theme.duration)
    if(!show)return wake
    let beat=Math.max(0,last)
    while(beat+1<melody.length && melody[beat+1].at<=time)beat++
    if(beat===last)return wake
    last=beat
    const page=16*Math.floor(beat/16)
    const notes=melody.slice(page,page+16).map(e=>e.n)
    ctx=ctx||staff.getContext('2d')
    ctx.clearRect(0,0,720,100)
    ctx.font='bold 21px system-ui'
    ctx.fillStyle='#fff2ce'
    ctx.fillText(theme.name,20,25,445)
    ctx.fillStyle='#7ae8ed'
    ctx.fillText(theme.gesture||'Follow the beat',478,25,223)
    ctx.fillStyle='#6895a8'
    for(let i=0;i<5;i++)ctx.fillRect(20,41+i*11,680,1)
    const bottom=Math.min(...notes),span=Math.max(10,Math.max(...notes)-bottom)
    notes.forEach((n,i)=>{
      const degree=(n-bottom)*7/span
      const x=40+i*42.5,y=84-degree*5.5
      ctx.fillStyle=i+page===beat?'#ffc363':i+page<beat?'#5edbdf':'#c4d6df'
      ctx.beginPath()
      ctx.ellipse(x,y,i+page===beat?13:9,i+page===beat?10:6,-.3,0,Math.PI*2)
      ctx.fill()
      ctx.fillRect(x+7,y-20,2,20)
    })
    return wake
  }
  return {start,update,get theme(){return theme},get duration(){return theme.duration},stop(){panel.style.display='none';silence()}}
}
