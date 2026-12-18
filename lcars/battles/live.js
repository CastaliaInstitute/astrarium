import * as T from '../vendor/three.module.js'

// Image coordinates are measured from the center in half-heights, Y up.
// The angular separation between two fixed rays survives camera rotation.
// Fit a perspective lens first, then rotate the two ray frames together.
export function matchView(model,live,rotation,start,crop){
  const rays=(points,t)=>points.map(({x,y})=>new T.Vector3(t*x,t*y,-1).normalize())
  const span=([a,b])=>a.angleTo(b)
  const basis=([a,b])=>{
    const normal=new T.Vector3().crossVectors(a,b).normalize()
    const along=new T.Vector3().crossVectors(normal,a)
    return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(a,along,normal))
  }
  const reference=rays(model,start)
  const angle=span(reference)
  if(angle<.09 || live[0].distanceTo(live[1])<.18)return null
  const residual=t=>span(rays(live,t))-angle
  // Two points on the same side of the frame can admit two lenses.
  // Reject ambiguous fits and turns that would invert the horizon.
  const low=.15*crop,high=1.25*crop
  let previous=low,error=residual(low),fit
  for(let i=1;i<=48;i++){
    const next=low+(high-low)*i/48,value=residual(next)
    if((error<0)!==(value<0)){
      if(fit)return null
      let left=previous,right=next
      for(let j=0;j<32;j++){
        const middle=(left+right)/2
        if((residual(middle)<0)===(error<0))left=middle
        else right=middle
      }
      fit=(left+right)/2
    }
    previous=next
    error=value
  }
  if(!fit)return null
  const q=rotation.clone().multiply(basis(reference)).multiply(basis(rays(live,fit)).invert())
  const {x:pitch,y:yaw,z:roll}=new T.Euler().setFromQuaternion(q,'YXZ')
  if(Math.abs(pitch)>1.43 || Math.abs(roll)>.54 || !Number.isFinite(yaw+pitch+roll))return null
  return {yaw,pitch,roll,lens:fit/crop}
}

// Keep the camera feed in a local video plane, separate from the WebGL
// renderer. No frame pixels are read back, stored or sent to a server.
export function cameraCompare(canvas,camera,schedule,angles,apply,pauseMotion){
  const button=document.getElementById('liveCamera')
  const video=document.getElementById('liveFeed')
  const controls=document.getElementById('liveControls')
  const mix=document.getElementById('liveMix')
  const status=document.getElementById('liveStatus')
  const devices=navigator.mediaDevices
  const available=window.isSecureContext && navigator.maxTouchPoints && devices?.getUserMedia
  let session,notice
  function message(text){
    clearTimeout(notice)
    status.textContent=text
    status.hidden=!text
    if(text)notice=setTimeout(()=>message(''),5200)
  }
  function allowed(){
    return !button.hidden && !document.hidden && !document.querySelector('dialog[open]')
  }
  function release(stream){
    for(const track of stream.getTracks())track.stop()
  }
  function stop(reason=''){
    cancelMatch()
    undo.hidden=true
    const last=session
    session=null
    if(last){
      clearTimeout(last.timer)
      if(last.stream)release(last.stream)
      video.pause()
      video.srcObject=null
      video.hidden=controls.hidden=true
      canvas.style.removeProperty('opacity')
      document.body.classList.remove('live')
      button.textContent='Live camera'
      button.setAttribute('aria-pressed','false')
      camera.fov=last.fov
      schedule()
    }
    message(reason)
  }
  // With object-fit:cover the visible sensor height shrinks in a wide
  // viewport. Normalize by the short edge so a 90° sensor rotation
  // preserves a manually matched lens even when width and height swap.
  function crop(){
    const w=video.videoWidth,h=video.videoHeight
    return w && h?Math.min(h,w/camera.aspect)/Math.min(w,h):1
  }
  const tangent=()=>Math.tan(camera.fov*Math.PI/360)
  video.onresize=()=>{if(session?.lens)schedule()}
  function blend(){
    canvas.style.opacity=mix.valueAsNumber/100
    mix.setAttribute('aria-valuetext',mix.value+'% reconstruction, '+(100-mix.valueAsNumber)+'% live camera')
  }
  const align=document.getElementById('alignView'),undo=document.getElementById('undoView')
  const panel=document.getElementById('alignment'),hint=document.getElementById('alignHint')
  const marker=document.getElementById('alignPoint')
  let match
  function cancelMatch(){
    if(!match)return
    mix.value=match.mix
    match=null
    panel.hidden=true
    document.body.classList.remove('matching')
    blend()
  }
  function promptPoint(){
    const i=match.points.length
    marker.hidden=i%2===0
    mix.value=i<2?'100':'0'
    blend()
    hint.textContent=[
      '1863 · Tap a fixed landmark visible today.',
      '1863 · Tap a second landmark farther away on screen.',
      'Live · Hold still. Tap the first landmark again.',
      'Live · Tap the second landmark again.'
    ][i]
  }
  align.onclick=()=>{
    if(!session?.lens || match || !allowed())return
    pauseMotion()
    message('')
    match={points:[],mix:mix.value,width:canvas.clientWidth,height:canvas.clientHeight,
      rotation:camera.quaternion.clone(),tangent:tangent()}
    document.body.classList.add('matching')
    panel.hidden=false
    promptPoint()
    document.getElementById('cancelAlign').focus({preventScroll:true})
  }
  function leave(){
    cancelMatch()
    align.focus({preventScroll:true})
  }
  document.getElementById('cancelAlign').onclick=leave
  panel.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();leave()}}
  panel.onclick=e=>{
    if(!match || e.target!==panel)return
    resized()
    if(!match)return
    const r=panel.getBoundingClientRect()
    const x=e.clientX-r.left,y=e.clientY-r.top
    const p=new T.Vector2((2*x-r.width)/r.height,1-2*y/r.height)
    const points=match.points
    if(points.length%2 && points.at(-1).distanceTo(p)<.18){
      hint.textContent='Choose a point farther from the first marker.'
      return
    }
    points.push(p)
    if(points.length<4){
      marker.style.left=x+'px'
      marker.style.top=y+'px'
      promptPoint()
      return
    }
    const next=matchView(points.slice(0,2),points.slice(2),match.rotation,match.tangent,crop())
    leave()
    if(!next)return message('Could not align. Choose two widely spaced landmarks in the same order.')
    session.before={...angles(),roll:session.roll,lens:session.lens,mix:mix.value}
    session.roll=next.roll
    session.lens=next.lens
    apply(next)
    mix.value='50'
    blend()
    undo.hidden=false
    message('Approximate match. Check both landmarks with the slider.')
  }
  undo.onclick=()=>{
    if(!session?.before)return
    pauseMotion()
    const prior=session.before
    session.roll=prior.roll
    session.lens=prior.lens
    session.before=null
    apply(prior)
    mix.value=prior.mix
    blend()
    undo.hidden=true
    align.focus({preventScroll:true})
    message('Previous alignment restored.')
  }
  function resized(){
    if(match && (match.width!==canvas.clientWidth || match.height!==canvas.clientHeight)){
      cancelMatch()
      message('View resized. Start alignment again.')
    }
  }
  new ResizeObserver(resized).observe(canvas)
  mix.oninput=blend
  button.onclick=async()=>{
    if(session)return stop()
    if(!allowed())return
    const current=session={fov:camera.fov,roll:0}
    button.textContent='Cancel camera'
    button.setAttribute('aria-pressed','true')
    try{
      // Never fall back to a selfie camera. No microphone is requested.
      const stream=await devices.getUserMedia({audio:false,video:{
        facingMode:{exact:'environment'},width:{ideal:1280},height:{ideal:720}
      }})
      if(current!==session || !allowed()){
        release(stream)
        if(current===session)stop()
        return
      }
      current.stream=stream
      const track=stream.getVideoTracks()[0]
      if(!track || track.readyState==='ended')throw Error()
      track.onended=()=>{if(current===session)stop('Camera disconnected.')}
      current.timer=setTimeout(()=>stop('Camera did not start. Try again.'),10000)
      video.hidden=false
      video.srcObject=stream
      video.muted=true
      await video.play()
      if(current!==session)return
      clearTimeout(current.timer)
      if(!allowed())return stop()
      current.lens=tangent()/crop()
      document.body.classList.add('live')
      button.textContent='Stop camera'
      controls.hidden=false
      mix.value='50'
      blend()
      message('Stay still. Drag and pinch, or choose Align to match two landmarks.')
    }catch(error){
      if(current===session)stop(error.name==='NotAllowedError'?
        'Camera access declined. You can keep exploring in Walk.':
        'Rear camera unavailable. You can keep exploring in Walk.')
    }
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  window.addEventListener('pagehide',()=>stop())
  new MutationObserver(()=>{if(session && !allowed())stop()})
    .observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']})
  return {
    stop,
    get roll(){return session?.roll??0},
    get active(){return !!session && !controls.hidden},
    zoom(factor){
      session.lens=Math.max(.15,Math.min(1.25,session.lens*factor))
      schedule()
    },
    show(visible){
      button.hidden=!available || !visible
      if(button.hidden && session)stop()
      else if(session?.lens)camera.fov=2*Math.atan(session.lens*crop())*180/Math.PI
    }
  }
}
