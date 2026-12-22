// A note is a short throttle impulse. All timing is in monotonic milliseconds.
// Never write to the manual throttle or retain a device's power on disconnect.
export function bindBeatEngine(enabled, onNote=()=>{}, now=()=>performance.now()){
  const ports=new Set(), envelopes=new Map()
  function release(){envelopes.clear()}
  function decay(hit,t){
    const age=Math.max(0,t-hit.time)
    return age>=1700 ? 0 : hit.level*Math.exp(-age/590)*(1-Math.max(0,age-1300)/400)
  }
  function accept(source,bytes,role){
    if(!bytes || bytes.length<3 || (bytes[0]&240)!==144 || !Number.isInteger(bytes[2]) ||
       bytes[2]<1 || bytes[2]>127 || document.hidden)return
    if(role && role!=='Drum pad' && role!=='Unassigned')return
    const velocity=bytes[2]/127
    const t=now()
    if(enabled()){
      window.NautilusNavigationKeys?.beat?.()
      const prior=envelopes.get(source)
      const impulse=.14+.62*velocity
      // A chord or simultaneous drum sensors count as a single strike.
      const level=prior && t-prior.time<45 ? Math.max(impulse,prior.level)
        : Math.min(1,impulse+(prior?decay(prior,t):0))
      envelopes.set(source,{level,time:t})
    }
    onNote(velocity)
  }
  function bridge(e){accept(e.source||'android',e.detail,e.role)}
  function unplug(e){envelopes.delete(e.detail||'android')}
  function receive(e){accept(e.currentTarget,e.data)}
  function connect(port){
    if(port.type!=='input')return
    if(port.state==='disconnected'){
      port.removeEventListener('midimessage',receive)
      ports.delete(port)
      envelopes.delete(port)
    }else if(!ports.has(port)){
      ports.add(port)
      port.addEventListener('midimessage',receive)
    }
  }
  function change(e){connect(e.port)}
  let access,closed=false
  async function attach(){
    if(!navigator.requestMIDIAccess)return
    try{
      const midi=await navigator.requestMIDIAccess()
      if(closed)return
      access=midi
      midi.addEventListener('statechange',change)
      for(const port of midi.inputs.values())connect(port)
    }catch{ /* The remote and the Android instrument bridge work without Web MIDI. */ }
  }
  function close(){
    closed=true
    access?.removeEventListener('statechange',change)
    for(const port of ports)port.removeEventListener('midimessage',receive)
    ports.clear()
    release()
    window.removeEventListener('astrarium-midi',bridge)
    window.removeEventListener('astrarium-midi-disconnect',unplug)
    window.removeEventListener('pagehide',hide)
    window.removeEventListener('blur',release)
    document.removeEventListener('visibilitychange',release)
  }
  window.addEventListener('astrarium-midi',bridge)
  window.addEventListener('astrarium-midi-disconnect',unplug)
  function hide(e){if(e.persisted)release();else close()}
  window.addEventListener('pagehide',hide)
  window.addEventListener('blur',release)
  document.addEventListener('visibilitychange',release)
  attach()
  return {release,close,power(base=0){
    if(!envelopes.size)return base
    if(!enabled() || document.hidden){release();return base}
    let boost=0
    const t=now()
    for(const [source,hit] of envelopes){
      const value=decay(hit,t)
      if(value===0)envelopes.delete(source)
      boost=Math.max(boost,value)
    }
    return base+(1-base)*boost
  }}
}

// The trip stays locked to the score. Integrate the extra thrust as a
// damped forward lead, then settle back onto the route at each landing.
export function episodeDrive(){
  let velocity=0,lead=0
  return (throttle,dt,remaining)=>{
    if(remaining<=0){velocity=lead=0;return 0}
    const step=Math.max(0,Math.min(dt,.1))
    velocity+=(15*(throttle-lead)-7*velocity)*step
    lead=Math.max(0,Math.min(1,lead+velocity*step))
    return lead*Math.min(1,remaining/1.5)
  }
}

// Flight windows use the director's authored time, not elapsed wall time.
// Leave story cues, including the final approach, on the original score.
export function flightRemaining(scene,seconds){
  if(scene?.place==='Sky')return Infinity
  if(scene?.kind!=='travel')return 0
  const t=scene.offset+seconds
  if(t>=35 && t<62)return 62-t
  if(t>=186 && t<208)return 208-t
  return 0
}
