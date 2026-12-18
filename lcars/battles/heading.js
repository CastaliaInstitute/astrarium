// Sample the direction of the top of a flat screen. Relative alpha
// has an arbitrary origin and cannot align a north-up battlefield.
export function screenHeading(event,rotation){
  const {alpha,beta,gamma,webkitCompassHeading:heading,webkitCompassAccuracy:accuracy}=event
  if(!Number.isFinite(beta) || !Number.isFinite(gamma) || Math.abs(beta)>20 || Math.abs(gamma)>20)return null
  if(Number.isFinite(heading)){
    if(heading<0 || heading>360 || (Number.isFinite(accuracy) && (accuracy<0 || accuracy>30)))return null
    return (heading+rotation+360)%360
  }
  if(!event.absolute || !Number.isFinite(alpha) || alpha<0 || alpha>360)return null
  return (360-alpha+rotation+360)%360
}

export async function readHeading(signal){
  const Sensor=window.DeviceOrientationEvent
  if(!window.isSecureContext || !Sensor)throw Error('Compass unavailable. Drag the arrow to aim.')
  if(typeof Sensor.requestPermission==='function'){
    // Request from the button click, before any timer or other async work.
    const granted=await Sensor.requestPermission(true).catch(()=>null)
    if(granted!=='granted')throw Error('Compass permission unavailable. Drag the arrow to aim.')
  }
  if(signal.aborted)throw Error('Compass cancelled.')
  return new Promise((resolve,reject)=>{
    const samples=[]
    let timeout
    function finish(angle){
      clearTimeout(timeout)
      signal.removeEventListener('abort',cancel)
      window.removeEventListener('deviceorientationabsolute',sample)
      window.removeEventListener('deviceorientation',sample)
      if(angle===null)reject(Error('No steady compass reading. Keep the phone flat or aim manually.'))
      else resolve(angle)
    }
    function cancel(){finish(null)}
    function sample(event){
      const rotation=screen.orientation?.angle??window.orientation??0
      const heading=screenHeading(event,rotation)
      if(heading===null){if(event.absolute || Number.isFinite(event.webkitCompassHeading))samples.length=0;return}
      samples.push(heading)
      if(samples.length<5)return
      // Average across north without treating 359° and 1° as opposites.
      const offsets=samples.map(n=>(n-samples[0]+540)%360-180)
      if(Math.max(...offsets)-Math.min(...offsets)>8){samples.shift();return}
      finish((samples[0]+offsets.reduce((a,b)=>a+b,0)/samples.length+360)%360)
    }
    timeout=setTimeout(cancel,6000)
    signal.addEventListener('abort',cancel,{once:true})
    window.addEventListener('deviceorientationabsolute',sample)
    window.addEventListener('deviceorientation',sample)
  })
}

// W3C device orientation, intrinsic Z-X'-Y''. Project the back of the
// handset (-Z) onto the horizontal plane. Rotating the display between
// portrait and landscape does not change this physical direction.
export function lookAngles({alpha,beta,gamma}){
  if(![alpha,beta,gamma].every(Number.isFinite) ||
    alpha<0 || alpha>360 || Math.abs(beta)>180 || Math.abs(gamma)>90)return null
  const rad=Math.PI/180,a=alpha*rad,b=beta*rad,g=gamma*rad
  const across=Math.sin(g),forward=Math.sin(b)*Math.cos(g)
  const horizontal=Math.hypot(across,forward)
  // Yaw is undefined when the back of the phone points straight up/down.
  if(horizontal<.18)return null
  return {yaw:a+Math.atan2(across,forward),pitch:Math.atan2(-Math.cos(b)*Math.cos(g),horizontal)}
}

export function phoneLook(button,status,apply){
  const Sensor=window.DeviceOrientationEvent
  const available=!!(window.isSecureContext && Sensor && navigator.maxTouchPoints)
  let session,notice
  function tell(text,brief=false){
    clearTimeout(notice)
    status.textContent=text
    status.hidden=!text
    if(brief)notice=setTimeout(()=>tell(''),3700)
  }
  function stop(reason=''){
    if(session){
      clearTimeout(session.timeout)
      cancelAnimationFrame(session.frame)
      window.removeEventListener('deviceorientation',session.sample)
      session=null
      button.textContent='Motion'
      button.setAttribute('aria-pressed','false')
    }
    tell(reason,!!reason)
  }
  function allowed(){
    return !button.hidden && !document.hidden && !document.querySelector('dialog[open]')
  }
  button.onclick=async()=>{
    if(session)return stop()
    if(!allowed())return
    const current=session={dx:0,dy:0,frame:0}
    button.textContent='Cancel'
    button.setAttribute('aria-pressed','true')
    tell('Hold the screen upright and face the view you chose.')
    try{
      if(typeof Sensor.requestPermission==='function' && await Sensor.requestPermission()!=='granted')
        throw Error()
    }catch{
      if(session===current)stop('Motion access unavailable. Drag to look around.')
      return
    }
    if(current!==session)return
    if(!allowed())return stop()
    function render(){
      if(current!==session)return
      if(!allowed())return stop()
      current.frame=0
      apply(current.dx,current.dy)
      current.dx=current.dy=0
    }
    current.sample=event=>{
      if(!allowed())return stop()
      // A null reading is not a change of posture. Keep the last good
      // reference across a temporarily unavailable sensor sample.
      if(![event.alpha,event.beta,event.gamma].every(Number.isFinite))return
      const next=lookAngles(event)
      if(!next){
        current.previous=null
        if(button.textContent!=='Cancel')button.textContent='Cancel'
        if(!current.flat)tell('Hold your phone upright to look around.')
        current.flat=true
        return
      }
      clearTimeout(current.timeout)
      current.flat=false
      const last=current.previous
      current.previous=next
      if(!last){
        button.textContent='Stop motion'
        tell('Turn or tilt your phone. Drag to return to touch.',true)
        return
      }
      const delta=next.yaw-last.yaw
      current.dx+=Math.atan2(Math.sin(delta),Math.cos(delta))
      current.dy+=next.pitch-last.pitch
      // Accumulate sub-pixel movement instead of rendering stationary noise.
      if(!current.frame && Math.hypot(current.dx,current.dy)>.0008)
        current.frame=requestAnimationFrame(render)
    }
    window.addEventListener('deviceorientation',current.sample)
    // Only time out the first reading. Some devices send no events
    // between movements while the visitor is holding a view steady.
    current.timeout=setTimeout(()=>stop('No motion reading. Drag to look around.'),8000)
  }
  const dismiss=()=>stop()
  window.addEventListener('pagehide',dismiss)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  new MutationObserver(()=>{if(session && !allowed())stop()})
    .observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']})
  return {stop,show(visible){
    button.hidden=!available || !visible
    if(button.hidden && session)stop()
  }}
}
