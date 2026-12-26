import {order,titles,makeFlight} from './flight.js'
import {webPass} from './render.js'
import {setMusicSource} from '../music-dial.js?v=1'
import {Midi} from '../vendor/tonejs-midi-2.0.28.js'
const $=id=>document.getElementById(id)
const url=name=>new URL(name,import.meta.url).href
const read=async name=>{
  const response=await fetch(url(name))
  if(!response.ok)throw Error(name+' unavailable')
  return response
}
export function installPlanets({renderer,camera,vehicle,markLens,lenses,enter,leave,showNative,recordFrame}){
  const gl=window.NautilusGL
  const world=$('world'),dock=$('sceneDock')
  let active=false,epoch=0,index=0,playing=false,lens='follow',previous,flight,suite,pass,audio,blob,loaded=false
  let yaw=0,pitch=0,drag=null,lastHud=0,prior=null,held=false
  const controls=document.createElement('div')
  controls.id='planetControls'
  controls.hidden=true
  controls.innerHTML='<button type="button" data-act="play">Pause</button><button type="button" data-act="speed">1×</button><button type="button" data-act="sound">Music on</button><a download title="Download orchestral MIDI">MIDI</a><button type="button" aria-label="End planet tour" data-act="exit">×</button>'
  const style=document.createElement('style')
  style.textContent=`
  #planetControls:not([hidden]){display:flex;position:absolute;bottom:max(104px,15vh);left:50%;transform:translateX(-50%);background:#061424dc;border-radius:25px;border:1px solid #9ce1ee4a;z-index:6;gap:2px;padding:3px;white-space:nowrap}
  #planetControls button,#planetControls a{background:transparent;border:none;font:600 clamp(11px,1.3vw,15px) system-ui;color:#cce7ef;padding:8px 11px;border-radius:22px;text-decoration:none;cursor:pointer}
  #planetControls [data-act=play]{background:#ffbb77;color:#111726}
  #planetControls button:hover,#planetControls a:hover,#planetControls :focus{outline:2px solid #77ffe0}
  #world.planetTour #skyLabels,#world.planetTour #sceneDock nav,#world.planetTour #heritageControls,#world.planetTour #realityHud{display:none!important}
  /* Mobile cleanup: during a tour the center touch pilot (speed pill + warp/blastoff)
     is redundant — the tour toolbar replaces it, and tapping warp mid-tour would
     derail the flight. Corner dials duplicate what the song card already shows. */
  #world.planetTour .touch-pilot{display:none!important}
  #world.planetTour > .astrolabeMirror{display:none!important}
  #world.planetTour #planetControls:not([hidden]){bottom:calc(env(safe-area-inset-bottom) + 84px)}
  @media(max-height:540px){
    #world.planetTour #planetControls:not([hidden]){bottom:calc(env(safe-area-inset-bottom) + 74px)}
    #planetControls button,#planetControls a{padding:6px 9px;font-size:12px}
  }
  #world.planetTour:has(.ship-display[open]) #planetControls{visibility:hidden}
  @media(max-height:540px){#planetControls:not([hidden]){bottom:77px}}
  `
  document.head.append(style);world.append(controls)
  const control=k=>controls.querySelector('[data-act="'+k+'"]')
  let rate=1,muted=false
  let nextBatch=0,lastView='',opening=false
  const frames=new Float32Array(8*56)
  const bytes=new Uint8Array(frames.buffer)
  function updatePlay(){
    nextBatch=0;prior=null
    control('play').textContent=playing?'Pause':'Play'
    if(!playing||!loaded||held){
      audio?.pause()
      if((loaded||opening) && !pass && gl?.planetSequence){
        const pose=flight(index,flightTime(performance.now()),camera.aspect,lens,yaw,pitch)
        gl.planetFrame([...pose.packet,lens==='follow'?1:0].join(','))
      }
      return
    }
    const seq=epoch
    audio.playbackRate=rate
    audio.play().catch(e=>{
      if(seq!==epoch||e.name==='AbortError')return
      playing=false;control('play').textContent='Play'
      $('sceneDescription').textContent='Press Play to begin the orchestral flight'
    })
  }
  control('exit').onclick=()=>stop()
  control('speed').onclick=()=>{rate=rate===1?1.5:rate===1.5?2:1;control('speed').textContent=rate+'×';updatePlay()}
  control('sound').onclick=()=>{muted=!muted;if(audio)audio.muted=muted;control('sound').textContent=muted?'Music off':'Music on'}
  for(const button of lenses)button.addEventListener('click',e=>{
    if(!active)return
    e.stopImmediatePropagation()
    lens=button.dataset.lens;markLens(lens);yaw=pitch=0
  },true)
  const view=renderer.domElement
  view.addEventListener('pointerdown',e=>{
    if(!active||lens!=='free')return
    e.stopImmediatePropagation();view.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]
  },true)
  view.addEventListener('pointermove',e=>{
    if(!active||!drag||lens!=='free')return
    e.stopImmediatePropagation()
    yaw-=(e.clientX-drag[0])*.005
    pitch=Math.min(1.35,Math.max(-1.35,pitch-(e.clientY-drag[1])*.005))
    drag=[e.clientX,e.clientY]
  },true)
  for(const ev of ['pointerup','pointercancel'])view.addEventListener(ev,()=>drag=null,true)
  // Only keep one movement ahead. Retain the same user-activated player.
  let queued=null,coast=null
  // Carry the approach through the decoder change. Once the media clock
  // advances, absorb any lead gradually before the first surface cue.
  function flightTime(now){
    const time=audio.currentTime
    if(coast && (!playing||held))return time+coast.lead*Math.max(0,1-time/4)
    if(coast){
      const dt=Math.max(0,Math.min(100,now-coast.at))*.001*rate
      coast.at=now
      if(time===0){
        coast.lead=Math.min(1,coast.lead+dt)
        return coast.lead
      }
      if(time<4)return time+coast.lead*(1-time/4)
      coast=null
    }
    // The AAC render has a release tail after the final bar. Stretch
    // only the last part of the outbound leg, keeping all bar cues fixed.
    return releaseTime(time)
  }
  function releaseTime(time){
    const bars=suite[index].bars,end=bars[bars.length-1]
    const start=end-8
    return time>start && Number.isFinite(audio.duration) && audio.duration>end
      ?start+8*(time-start)/(audio.duration-start):time
  }
  function fetchScore(id,signal){
    return fetch(url(id+'.m4a'),{signal}).then(response=>{
      if(!response.ok)throw Error(id+' unavailable')
      return response.blob()
    })
  }
  // The dial uses its own small bitmap. Decode it before arrival, never
  // during a canvas refresh, and keep only the current and upcoming charts.
  const charts=new Map()
  function dropChart(id){
    const entry=charts.get(id)
    charts.delete(id)
    entry?.map?.close?.()
  }
  function prepareDial(i){
    const id=order[i+1]
    if(charts.has(id))return
    // The full Cassini texture belongs to the 3D scene. A full WebP decode blocks Chrome 83.
    const source=url('../sky/planets/'+id+'.jpg')
    const entry={source,map:null}
    charts.set(id,entry)
    const image=new Image()
    image.decoding='async'
    image.onload=async()=>{
      if(charts.get(id)!==entry)return
      let map=image
      if(window.createImageBitmap && image.naturalWidth>1024){
        try{map=await createImageBitmap(image,{resizeWidth:1024,resizeHeight:512,resizeQuality:'medium'})}
        catch{ /* Older WebViews can draw the decoded image directly. */ }
      }
      if(charts.get(id)===entry)entry.map=map
      else map.close?.()
    }
    image.src=source
  }
  function preloadNext(){
    if(queued||index>=suite.length-1)return
    const id=order[index+2],controller=new AbortController()
    queued={id,controller,bytes:fetchScore(id,controller.signal).catch(()=>null)}
    prepareDial(index+1)
    pass?.prefetch?.(index+2)
  }
  function releaseAudio(){
    for(const id of charts.keys())dropChart(id)
    queued?.controller.abort();queued=null
    if(audio){audio.onended=audio.onerror=null;audio.pause();audio.removeAttribute('src');audio.load();audio=null}
    if(blob)URL.revokeObjectURL(blob)
    blob=null
  }
  function publishMovement(id,n,seq,a){
    // Share the movement's score with the Music dial. The downloaded MIDI
    // matches the rendered audio, so the staff follows the same clock.
    read(id+'.mid').then(response=>response.arrayBuffer()).then(buffer=>{
      if(seq!==epoch||audio!==a)return
      const parsed=new Midi(buffer)
      setMusicSource({
        title:titles[n+1]+' · '+id[0].toUpperCase()+id.slice(1),subtitle:'Holst · The Planets',mode:'Holst suite',
        notes:parsed.tracks.flatMap(part=>part.notes.map(note=>({time:note.time,midi:note.midi,duration:note.duration,velocity:note.velocity,channel:part.channel,program:part.instrument.number}))),
        position:()=>audio?{elapsed:audio.currentTime,duration:audio.duration||0}:null,
        playing:()=>Boolean(audio&&playing&&!held&&loaded),
        toggle:()=>{playing=!playing;updatePlay()},
      })
    }).catch(()=>{})
  }
  function stop(){
    if(!active)return
    epoch++;active=playing=loaded=opening=false;drag=null
    setMusicSource(null)
    releaseAudio();pass?.dispose();pass=null
    if(gl?.planetFrame){gl.planetFrame('');showNative('')}
    world.classList.remove('planetTour');delete world.planetFlight
    controls.hidden=true;markLens(previous);leave()
  }
  function error(e){
    console.error('Planet tour',e)
    playing=false;loaded=opening=false;control('play').textContent='Retry'
    $('sceneDescription').textContent='Unable to load '+order[index+1]+'. Press Retry.'
  }
  // Start the native shader and chart upload alongside audio transfer.
  // Keep the musical clock at zero until the matching planet has drawn.
  async function prepareNative(n,seq){
    if(n>0||pass||!gl?.planetReady||!gl?.planetFrame)return
    const pose=flight(n,0,camera.aspect,lens,yaw,pitch)
    if(gl.planetFrame([...pose.packet,lens==='follow'?1:0].join(','))==='fallback')return
    const deadline=performance.now()+3000
    while(seq===epoch && performance.now()<deadline && !gl.planetReady(n+1)){
      await new Promise(resolve=>setTimeout(resolve,32))
    }
    if(seq===epoch && gl.planetSequence && gl.planetReady(n+1)){
      opening=true
      coast={at:performance.now(),lead:0}
      nextBatch=0
    }
  }
  async function movement(n,seq){
    if(seq!==epoch)return
    if(n===7){playing=false;control('play').textContent='Replay';$('sceneState').textContent='Suite complete';return}
    index=n;loaded=opening=false;lastHud=0;prior=null;coast=null
    const id=order[n+1]
    delete world.planetFlight
    for(const key of charts.keys())if(key!==id)dropChart(key)
    prepareDial(n)
    $('sceneState').textContent='Holst · '+(n+1)+' / 7'
    $('sceneTitle').textContent=id[0].toUpperCase()+id.slice(1)
    $('sceneDescription').textContent='Preparing '+titles[n+1]
    const a=audio||new Audio();audio=a;a.muted=muted;a.preload='auto'
    controls.querySelector('a').href=url(id+'.mid')
    const cached=queued?.id===id?queued.bytes:null
    queued=null
    const score=cached?cached.then(data=>data||(seq===epoch?fetchScore(id):null)):fetchScore(id)
    const [bytes]=await Promise.all([score,pass?.prepare(n+1),prepareNative(n,seq)])
    if(epoch!==seq)return
    const previousBlob=blob
    blob=URL.createObjectURL(bytes);a.src=blob
    if(previousBlob)URL.revokeObjectURL(previousBlob)
    a.onended=()=>movement(n+1,seq).catch(e=>{if(seq===epoch)error(e)})
    a.onerror=()=>{if(seq===epoch&&a===audio)error(new Error('Audio decode'))}
    if(n>0)coast={at:performance.now(),lead:0}
    opening=false
    loaded=true;updatePlay()
    publishMovement(id,n,seq,a)
  }
  control('play').onclick=()=>{
    if(['Retry','Replay'].includes(control('play').textContent)){start();return}
    playing=!playing;updatePlay()
  }
  async function start(){
    if(active)stop()
    const seq=++epoch
    for(const d of document.querySelectorAll('.ship-display[open]'))d.open=false
    previous=lenses.find(b=>b.getAttribute('aria-pressed')==='true')?.dataset.lens||'follow'
    active=playing=true;held=false;lens='follow';prior=null;yaw=pitch=0
    enter();markLens(lens);world.classList.add('planetTour')
    // Let Science release the previous site's gallery and decoded exhibits.
    $("scienceReadout").site=null
    dock.hidden=controls.hidden=false
    syncHold()
    $('sceneTitle').textContent='The Planets';$('sceneState').textContent='Orchestral flight'
    $('sceneDescription').textContent='Loading the Martian elevation model'
    control('play').textContent='Pause'
    try{
      const [mars,score]=await Promise.all(['mars.json','suite.json'].map(name=>read(name).then(r=>r.json())))
      if(seq!==epoch)return
      suite=score;flight=makeFlight(mars,suite)
      if(!gl?.planetFrame){
        const p=await webPass(renderer,camera,{...vehicle,lens:()=>lens})
        if(seq!==epoch){p.dispose();return}
        pass=p
      }
      await movement(0,seq)
    }catch(e){if(epoch===seq)error(e)}
  }
  function step(now){
    if(!loaded&&!opening)return
    if(held)return
    const viewKey=lens+'-'+yaw+'-'+pitch+'-'+camera.aspect
    const batch=!pass && gl?.planetSequence && playing && !held
    if(batch && viewKey===lastView && now<nextBatch)return
    const seconds=flightTime(now)
    if(!held && seconds>5 && audio.duration-seconds<45)preloadNext()
    if(held||prior===seconds+'-'+lens+'-'+yaw+'-'+pitch)return
    prior=seconds+'-'+lens+'-'+yaw+'-'+pitch
    const state=flight(index,seconds,camera.aspect,lens,yaw,pitch)
    if(pass){
      pass.draw(state.packet,0);recordFrame()
    }else{
      let status
      if(batch){
        const current=audio.currentTime
        const slope=coast && current>0 ? 1-coast.lead/4 : 1
        for(let j=0;j<8;j++){
          const dt=j*rate/30
          const t=coast ? seconds+slope*dt : releaseTime(current+dt)
          const pose=j===0?state:flight(index,t,camera.aspect,lens,yaw,pitch)
          frames.set(pose.packet,j*56)
          frames[j*56+55]=lens==='follow'?1:0
        }
        status=gl.planetSequence(btoa(String.fromCharCode(...bytes)))
        nextBatch=now+115
        lastView=viewKey
      }else status=gl.planetFrame([...state.packet,lens==='follow'?1:0].join(','))
      if(status==='fallback'){
        gl.planetFrame('')
        loaded=false
        audio.pause()
        const seq=epoch
        webPass(renderer,camera,{...vehicle,lens:()=>lens}).then(async p=>{
          if(seq!==epoch){p.dispose();return}
          pass=p;await p.prepare(index+1)
          if(seq===epoch){showNative('');loaded=true;prior=null;updatePlay()}
        }).catch(error)
        return
      }
      if(status)showNative(status)
    }
    if(now-lastHud<180)return
    lastHud=now
    const bar=suite[index].bars.findIndex(t=>t>audio.currentTime)
    const km=Math.round(state.km)
    const location=km>5000?Math.round(km/1000).toLocaleString()+'k km':(km>0?'+':'')+km+' km'
    $('sceneState').textContent='Holst · '+(index+1)+'/7 · '+(bar>0?'Bar '+bar:'Coda')
    $('sceneTitle').textContent=state.body.name+' · '+titles[index+1]
    $('sceneDescription').textContent=state.label+' · '+location+(index===0?' datum':'')
    world.planetFlight={u:state.u,v:state.v,name:state.body.name,label:state.label,fraction:seconds/state.duration,location,bar,chart:charts.get(order[index+1]),source:charts.get(order[index+1])?.source}
  }
  // Apply drawer state at the DOM change, without walking the HUD every frame.
  function syncHold(){
    if(!active)return
    const wait=document.hidden||!!world.querySelector('.ship-display[open]')
    if(wait===held)return
    held=wait
    controls.hidden=held
    updatePlay()
  }
  const drawerState=new MutationObserver(syncHold)
  for(const drawer of world.querySelectorAll('.ship-display'))
    drawerState.observe(drawer,{attributeFilter:['open']})
  document.addEventListener('visibilitychange',syncHold)
  document.addEventListener('planet-tour',start)
  document.addEventListener('heritage-tour',stop,true)
  document.addEventListener('click',e=>{
    if(active&&e.target.closest('.tourChoice,.artGrid button,#atlasHits button,#dockEarth,#atlasEarth,#dockSearch,#dockLayers'))stop()
  },true)
  window.addEventListener('keydown',e=>{
    if(!active||document.querySelector('.ship-display[open]'))return
    if(e.key==='Escape'){e.preventDefault();stop()}
    if(e.code==='Space'&&e.target===document.body){e.preventDefault();control('play').click()}
  },true)
  return {get active(){return active},step,stop}
}
