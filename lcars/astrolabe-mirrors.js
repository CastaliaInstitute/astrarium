// Match the page identifiers in firmware/175c. The USB bridge only requests FRAME,
// never PAGE. A board can change station without being controlled by the browser.
const stations = {
  flight: ['Flight', 'flightDisplay', 'status'],
  navigation: ['Navigation', 'miniMapCanvas', 'plottedCourse'],
  warp: ['Explore', null, 'warpStatus'],
  science: ['Science', 'scienceReadout', 'objectName']
}
const local = location.hostname === '127.0.0.1'
const get = id => document.getElementById(id)
const size = 466

function unpack(ctx, raw) {
  const bytes = new DataView(raw)
  const frame = ctx.createImageData(size,size)
  for (let i=0; i<size*size; i++) {
    const n=bytes.getUint16(i*2,true)
    frame.data[4*i]=(n>>11)*255/31
    frame.data[4*i+1]=((n>>5)&63)*255/63
    frame.data[4*i+2]=(n&31)*255/31
    frame.data[4*i+3]=255
  }
  ctx.putImageData(frame,0,0)
}

function preview(ctx,station,[title,source,readout]) {
  const text=(s,y,px,color='#eaf4ff')=>{
    ctx.fillStyle=color
    ctx.font='600 '+px+'px system-ui'
    ctx.textAlign='center'
    ctx.fillText(s,233,y,334)
  }
  ctx.fillStyle='#081326'
  ctx.fillRect(0,0,size,size)
  ctx.strokeStyle='#426077'
  ctx.lineWidth=2
  ctx.beginPath()
  ctx.arc(233,233,222,0,Math.PI*2)
  ctx.stroke()
  for(let i=0;i<60;i++){
    const angle=i*Math.PI/30
    const tick=i%5?5:14
    ctx.beginPath()
    for(const r of [219,219-tick])ctx.lineTo(233+r*Math.sin(angle),233-r*Math.cos(angle))
    ctx.stroke()
  }
  text(title.toUpperCase(),85,25,'#ffd298')
  const feed=get(source)
  if(station==='flight'&&!get('flightDrawer').open){
    const fields=document.querySelectorAll('#realityHud>div')
    text(fields[0]?.innerText.replace(/\s+/g,' ')||get('flightLayer').textContent,218,55)
    text(fields[1]?.innerText.replace(/\s+/g,' ')||'Standby',268,25,'#82efdc')
    text(fields[2]?.innerText.replace(/\s+/g,' ')||'',307,23,'#82efdc')
  }else if(feed&&!feed.hidden){
    const label=station==='flight'?get('flightLayer'):get('atlasStatus')
    text((label?.textContent||title).split(' · ')[0].slice(0,26),240,28)
    ctx.drawImage(feed,47,138,372,190)
  }else if(station==='warp'){
    text(get('warpSpeed').selectedOptions[0]?.textContent || 'Standby',235,48)
    text('WARP',280,20,'#82efdc')
  }else{
    const name=get('objectName').textContent||get('atlasStatus').textContent.split(' · ')[0]||'Nautilus'
    text(name.slice(0,26),225,28)
    text(get('objectType').textContent||'Observation',267,22,'#82efdc')
  }
  const note=get(readout).textContent.trim()||get('atlasStatus').textContent||'Nautilus'
  text(note.slice(0,32),370,20,'#82efdc')
}

for(const [station,details] of Object.entries(stations)){
  const drawer=get(station+'Drawer')
  if(new URLSearchParams(location.search).has('projection'))continue
  const mirror=document.createElement('button')
  mirror.type='button'
  mirror.className='astrolabeMirror'
  mirror.setAttribute('aria-label','Enlarge '+details[0]+' Astrolabe')
  mirror.innerHTML='<canvas width="466" height="466"></canvas><span>Preview</span>'
  const canvas=mirror.firstElementChild
  const ctx=canvas.getContext('2d')
  mirror.dataset.station=station
  get('world').append(mirror)
  const dialog=document.createElement('dialog')
  dialog.className='astrolabeZoom'
  dialog.setAttribute('aria-label',details[0]+' Astrolabe')
  document.body.append(dialog)
  const enlarged=mirror.cloneNode(true)
  enlarged.setAttribute('aria-label','Close enlarged Astrolabe')
  dialog.append(enlarged)
  const summary=drawer.querySelector(':scope > summary')
  const label=summary.getAttribute('aria-label')
  mirror.setAttribute('aria-label',label)
  mirror.setAttribute('aria-controls',drawer.id)
  mirror.title=label
  const tools=document.createElement('div')
  tools.className='dialTools'
  const zoom=document.createElement('button')
  zoom.type='button'
  zoom.textContent='⤢'
  zoom.title='Enlarge '+details[0]+' Astrolabe'
  zoom.setAttribute('aria-label',zoom.title)
  zoom.onclick=()=>{dialog.showModal();copy()}
  const close=document.createElement('button')
  close.type='button'
  close.textContent='×'
  close.title='Close '+label
  close.setAttribute('aria-label',close.title)
  tools.append(label,zoom,close)
  drawer.append(tools)
  drawer.classList.add('dialControlled')
  function syncDrawer(){
    mirror.setAttribute('aria-expanded',String(drawer.open))
    if(!drawer.open && (tools.contains(document.activeElement)||document.activeElement===summary))mirror.focus({preventScroll:true})
  }
  mirror.onclick=()=>{
    drawer.open=!drawer.open
    if(drawer.open)close.focus({preventScroll:true})
  }
  close.onclick=()=>{
    drawer.open=false
    mirror.focus({preventScroll:true})
  }
  drawer.addEventListener('toggle',syncDrawer)
  syncDrawer()
  dialog.onclick=()=>dialog.close()
  function copy(){
    if(!dialog.open)return
    enlarged.firstElementChild.getContext('2d').drawImage(canvas,0,0)
    enlarged.lastElementChild.textContent=mirror.lastElementChild.textContent
  }
  let lastFrame=0, nextRead=0, pending=false
  async function read(){
    pending=true
    try{
      const response=await fetch('/api/crew-mirror',{method:'POST',body:station,cache:'no-store',signal:AbortSignal.timeout(3000)})
      if(response.status!==200)return
      const data=await response.arrayBuffer()
      if(data.byteLength!==size*size*2)return
      unpack(ctx,data)
      lastFrame=Date.now()
      mirror.dataset.source='usb'
      mirror.lastElementChild.textContent='USB · '+details[0]
      copy()
    }catch{/* The local host may have no USB bridge. */}
    finally{pending=false}
  }
  function refresh(){
    if(document.hidden)return
    const now=Date.now()
    if(local&&!pending&&now>=nextRead){nextRead=now+1000;read()}
    if(now-lastFrame>3500){
      preview(ctx,station,details)
      mirror.dataset.source='preview'
      mirror.lastElementChild.textContent='Nautilus preview'
      copy()
    }
  }
  drawer.addEventListener('toggle',refresh)
  refresh()
  setInterval(refresh,500)
}
