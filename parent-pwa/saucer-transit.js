// Reality View owns both ends of the trip. Only compositor animations run
// while scene construction or GPU uploads block the main thread.
let trip, live=false, tunnelLayer
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
function tunnel(name){
  // Reuse the two raster surfaces across the complete heritage circuit.
  // Detached canvases can retain GPU textures until a WebView collection.
  if(tunnelLayer){
    tunnelLayer.lastElementChild.textContent='Warp  ·  '+name
    document.getElementById('world').append(tunnelLayer)
    for(const animation of tunnelLayer.motion)animation.play()
    tunnelLayer.animate([{opacity:0},{opacity:1}],{duration:700,fill:'forwards'})
    return tunnelLayer
  }
  const layer=tunnelLayer=document.createElement('div')
  layer.motion=[]
  layer.id='warpTransit'
  layer.style.cssText='position:absolute;inset:0;overflow:hidden;z-index:1000;background:radial-gradient(ellipse at center,#548fa6 0%,#102740 6%,#050b1d 33%,#010513 80%);pointer-events:auto'
  const stars=document.createElement('canvas')
  stars.width=960;stars.height=540
  const ctx=stars.getContext('2d')
  ctx.translate(480,270)
  for(let i=0;i<560;i++){
    const a=Math.random()*Math.PI*2,r=14+Math.random()**1.4*535
    ctx.rotate(a)
    ctx.fillStyle=['#9feffe','#5e9bfa','#f5f9ff','#ffda9c'][i%4]
    ctx.globalAlpha=.18+Math.random()*.75
    ctx.fillRect(r,0,r*(.025+Math.random()*.22),.4+r/480)
    ctx.rotate(-a)
  }
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches
  for(let i=0;i<(still?1:2);i++){
    const sheet=i?document.createElement('canvas'):stars
    if(i){sheet.width=960;sheet.height=540;sheet.getContext('2d').drawImage(stars,0,0)}
    sheet.style.cssText='position:absolute;inset:0;width:100%;height:100%'
    layer.append(sheet)
    if(!still)layer.motion.push(sheet.animate([{transform:'scale(.35)',opacity:0},{opacity:1,offset:.45},{transform:'scale(2.6)',opacity:0}],
      {duration:1550,delay:-775*i,iterations:Infinity,easing:'ease-in'}))
  }
  const label=document.createElement('div')
  label.setAttribute('role','status')
  label.style.cssText='position:absolute;bottom:14%;left:10%;width:80%;text-align:center;color:#ecfbff;font:600 clamp(14px,2vw,26px) system-ui;letter-spacing:.06em;text-shadow:0 2px 6px #001'
  label.textContent='Warp  ·  '+name
  layer.append(label)
  document.getElementById('world').append(layer)
  layer.animate([{opacity:0},{opacity:1}],{duration:700,fill:'forwards'})
  return layer
}
export const transit={
  get active(){return !!trip},
  get available(){return live&&!trip},
  // Hold the tour at its first waypoint until the ground below the
  // vehicle has rendered. Give a failed imagery service a bounded wait.
  terrain(ready){
    const t=trip
    if(!t?.loading||t.arrival)return false
    t.terrainStart??=performance.now()
    t.waiting=!ready&&performance.now()-t.terrainStart<45000
    return t.waiting
  },
  track(promise){
    const t=trip
    if(t?.loading&&!t.arrival){
      t.pending++
      const done=()=>{t.pending--}
      promise.then(done,done)
    }
    return promise
  },
  async go(name,load){
    const t=trip={start:performance.now(),layer:tunnel(name)}
    try{
      await wait(740)
      if(trip!==t)return
      t.pending=0
      t.loading=true
      t.loadStart=performance.now()
      await load()
      t.loaded=true
    }catch(error){this.finish(t);throw error}
  },
  frame(native=false){
    live=true
    const t=trip
    if(!t?.loading||t.arrival||(!native&&(!t.loaded||t.waiting||(t.pending&&performance.now()-t.loadStart<30000))))return
    t.arrival=performance.now()
    setTimeout(()=>this.finish(t),Math.max(120,1750-(t.arrival-t.start)))
  },
  finish(t){
    if(trip!==t||t.finishing)return
    t.finishing=performance.now()
    t.layer.animate([{opacity:1},{opacity:0}],{duration:950,fill:'forwards'})
    setTimeout(()=>{
      if(trip!==t)return
      for(const animation of t.layer.motion)animation.cancel()
      for(const animation of t.layer.getAnimations())animation.cancel()
      t.layer.remove()
      trip=null
    },1000)
  },
  // Dolly along the current view axis without changing the pilot's controls.
  camera(camera){
    if(!trip||matchMedia('(prefers-reduced-motion: reduce)').matches)return camera
    const t=trip,now=performance.now()
    const offset=t.finishing?Math.max(0,1-(now-t.finishing)/950)**2:
      t.loading?1:-(Math.min(1,(now-t.start)/700)**2)
    const view=camera.clone(false)
    view.translateZ(offset*Math.min(22,Math.max(.15,camera.near*12)))
    if(view.isPerspectiveCamera){
      view.zoom*=1-offset*.16
      view.updateProjectionMatrix()
    }
    view.updateMatrixWorld()
    return view
  }
}
