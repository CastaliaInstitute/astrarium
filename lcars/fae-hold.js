// Tap opens the station. Hold commits travel only if the same destination
// is still available after 700 ms, and never consumes a drag or release.
export function bindFaeHold(button,drawer){
  let id=null,timer,origin,suppress=false
  function cancel(){
    clearTimeout(timer)
    id=null
    button.classList.remove('fae-charging')
  }
  button.addEventListener('pointerdown',event=>{
    suppress=false
    const name=drawer.dataset.fae
    if(!name||!event.isPrimary||event.button!==0)return
    cancel()
    id=event.pointerId
    origin=[event.clientX,event.clientY]
    button.classList.add('fae-charging')
    button.setPointerCapture(id)
    timer=setTimeout(()=>{
      if(name!==drawer.dataset.fae||document.hidden){cancel();return}
      suppress=true
      cancel()
      drawer.dispatchEvent(new CustomEvent('fae-travel',{detail:name}))
    },700)
  })
  button.addEventListener('pointermove',e=>{
    if(id===e.pointerId&&Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>10){
      suppress=true
      cancel()
    }
  })
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    button.addEventListener(type,e=>{if(id===e.pointerId)cancel()})
  }
  window.addEventListener('blur',cancel)
  document.addEventListener('visibilitychange',cancel)
  button.addEventListener('contextmenu',e=>{if(drawer.dataset.fae||suppress)e.preventDefault()})
  button.addEventListener('click',e=>{
    if(!suppress||!e.detail)return
    suppress=false
    e.stopImmediatePropagation()
    e.preventDefault()
  },true)
}
