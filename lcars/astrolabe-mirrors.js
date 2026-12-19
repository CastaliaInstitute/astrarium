import {drawSiteScience} from './saucer-science.js?v=1'
import {bindFaeHold} from './fae-hold.js?v=journey1'
const stations = {
  flight: ['Flight', 'flightDisplay', 'status'],
  navigation: ['Navigation', 'miniMapCanvas', 'plottedCourse'],
  warp: ['Warp', null, 'warpStatus'],
  science: ['Science', 'scienceReadout', 'objectName']
}
const pages=['Explore','Fly','Drive','Map','Navigation','Science','Radio','Globe']
const stationFor={Fly:'flight',Drive:'flight',Map:'navigation',Navigation:'navigation',Globe:'navigation',Explore:'warp',Science:'science',Radio:'science'}
let boards=[],seen=0
window.addEventListener('astrolabe-state',e=>{boards=e.detail;seen=Date.now()})
const get = id => document.getElementById(id)
const size = 466

const openBoard=new Map()
const images=new Map()
function picture(path){
  if(!images.has(path)){
    const image=new Image()
    image.src=new URL(path,import.meta.url)
    images.set(path,image)
  }
  return images.get(path)
}
const photos=new Map([['Pisa','site395'],['Borobudur','site592'],['Machu Picchu','machu274'],['Tikal','tikal64']])

const localDials=[
  {page:'Globe',role:'Conductor'},
  {page:'Explore',role:'Navigator'}
]

function deviceCards(online){
  const panel=get('crewDials')
  // A collapsed details element can still report child rectangles in WebView.
  // Leave the four independent mirror canvases live, but skip the extra cards.
  if(!panel || panel.closest('details:not([open])'))return
  const cards=online.concat(localDials.filter(dial=>!online.some(b=>b.page===dial.page)))
  const ids=cards.map(b=>b.id||b.page).join(',')
  if(panel.dataset.ids!==ids){
    panel.dataset.ids=ids
    panel.replaceChildren(...cards.map(board=>{
      const button=document.createElement('button')
      button.type='button'
      button.innerHTML='<canvas width="466" height="466"></canvas><span></span>'
      button.onclick=()=>{
        if(!board.id)return openBoard.get(stationFor[board.page])(null,board.page)
        const current=boards.find(b=>b.id===board.id)
        if(current && Date.now()-seen<5500)openBoard.get(stationFor[current.page]||'flight')?.(current.id)
      }
      return button
    }))
  }
  if(!panel.offsetWidth)return
  cards.forEach((board,i)=>{
    const button=panel.children[i]
    const station=stationFor[board.page]||'flight'
    const label=[board.role,board.page,board.id||'PWA'].join(' · ')
    if(button.lastChild.textContent!==label)button.lastChild.textContent=label
    preview(button.firstChild.getContext('2d'),station,stations[station],board.id?board:null,board.page)
  })
}

function expedition(){
  if(get('xib-flight')?.hidden===false)return 'flight'
  if(get('xib-bar')?.hidden===false)return 'story'
  return ''
}

function expeditionFace(ctx,text,mode){
  const flight=mode==='flight'
  const menu=get('xib-site')
  const label=flight?get('xib-route').textContent:get('xib-title').textContent
  const action=get(flight?'xib-advance':'xib-next').textContent
  const entry=flight&&action==='Enter Xibalba'
  const house=get('xib-step').textContent.match(/HOUSE 0(\d)/)
  const step=flight?menu.selectedIndex+1:house?Number(house[1]):label==='Daybreak'?6:0
  const count=flight?menu.length:6
  const accent=entry?'#ffd298':'#82efdc'
  ctx.lineWidth=9
  const arc=1.5*Math.PI/count
  for(let i=0;i<count;i++){
    ctx.beginPath()
    ctx.arc(233,233,189,.75*Math.PI+i*arc,.75*Math.PI+(i+1)*arc-.035)
    ctx.strokeStyle=i<step?accent:'#244059'
    ctx.stroke()
  }
  const name=label.split(' · illustrative')[0].replace(/^[1-4] · /,'').replace(' (approx.)','')
  text(flight?(entry?'CENOTE':get('xib-hold').textContent==='Resume'?'HOLDING':'CHICHÉN ITZÁ'):'XIBALBA',151,27,accent)
  text(name,226,42)
  text(entry?'Hold to warp':action,289,30,accent)
  text(flight?'ROUTE  '+step+' / '+count:house?'HOUSE  '+step+' / 6':'FAE',352,23)
}

// North-up chart. Keep both endpoints inside the circular safe area.
let chartKey,chart
function drawNavigation(ctx,state){
  const {latitude:lat,longitude:lon,heading,earthTarget:t,chart:key,aerialMap}=state
  if(!t||![lat,lon,t.latitude,t.longitude,heading].every(Number.isFinite))return false
  const wrap=x=>((x+540)%360)-180
  const rad=Math.PI/180
  const cos=Math.max(.01,Math.cos((lat+t.latitude)*rad/2))
  const dx=wrap(t.longitude-lon)*cos,dy=lat-t.latitude
  const distance=12742000*Math.asin(Math.min(1,Math.sqrt(Math.sin(dy*rad/2)**2+
    Math.cos(lat*rad)*Math.cos(t.latitude*rad)*Math.sin((lon-t.longitude)*rad/2)**2)))
  if(key!==chartKey){chartKey=key;chart=null}
  if(key&&!chart){
    const data=window.NautilusGL?.navigationChart?.(key)
    if(data){
      const [y,x,width,jpeg]=data.split('|')
      const image=new Image()
      image.src='data:image/jpeg;base64,'+jpeg
      chart={image,lat:+y,lon:+x,width:+width/111195}
    }
  }
  const local=chart?.image.naturalWidth?chart:null
  const scale=466/Math.max(Math.hypot(dx,dy)*2.32,local?local.width*(key.startsWith('path') ? .18 : .72):key?.startsWith('path')?1:.012)
  const x=233-dx*scale/2,y=233-dy*scale/2
  const tx=466-x,ty=466-y
  const earth=picture('./sky/planets/earth-blue-marble.jpg')
  ctx.save()
  ctx.beginPath();ctx.arc(233,233,233,0,Math.PI*2);ctx.clip()
  if(earth.naturalWidth){
    const width=360*cos*scale
    for(const shift of [-1,0,1])
      ctx.drawImage(earth,x-(lon+180)*cos*scale+shift*width,y-(90-lat)*scale,width,180*scale)
  }
  if(local){
    const side=local.width*scale
    ctx.drawImage(local.image,x+wrap(local.lon-lon)*cos*scale-side/2,y+(lat-local.lat)*scale-side/2,side,side)
  }else if(aerialMap?.image?.width){
    const a=aerialMap
    ctx.drawImage(a.image,x+wrap(a.west-lon)*cos*scale,y+(lat-a.north)*scale,
      (a.east-a.west)*cos*scale,(a.north-a.south)*scale)
  }
  ctx.fillStyle='#02132442';ctx.fillRect(0,0,466,466)
  ctx.strokeStyle='#dcfaff35';ctx.lineWidth=2
  ctx.beginPath()
  for(let i=33;i<466;i+=100){ctx.moveTo(i,0);ctx.lineTo(i,466);ctx.moveTo(0,i);ctx.lineTo(466,i)}
  ctx.stroke()
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty)
  ctx.strokeStyle='#062030';ctx.lineWidth=14;ctx.stroke()
  ctx.strokeStyle='#83ffff';ctx.lineWidth=7;ctx.setLineDash([17,9]);ctx.stroke();ctx.setLineDash([])
  ctx.strokeStyle='#131c29';ctx.lineWidth=7;ctx.fillStyle='#ffad39'
  ctx.beginPath();ctx.arc(tx,ty,29,0,Math.PI*2);ctx.fill();ctx.stroke()
  ctx.beginPath();ctx.arc(tx,ty,12,0,Math.PI*2);ctx.fillStyle='#142233';ctx.fill()
  ctx.save();ctx.translate(x,y);ctx.rotate(heading)
  ctx.beginPath();ctx.moveTo(0,-34);ctx.lineTo(25,25);ctx.lineTo(0,16);ctx.lineTo(-25,25);ctx.closePath()
  ctx.fillStyle='#64ffff';ctx.fill();ctx.stroke();ctx.restore()
  ctx.textAlign='center'
  ctx.lineJoin='round'
  ctx.strokeStyle='#051727'
  ctx.lineWidth=8
  const label=(text,y,maxWidth,font,color)=>{
    ctx.font=font
    ctx.strokeText(text,233,y,maxWidth)
    ctx.fillStyle=color
    ctx.fillText(text,233,y,maxWidth)
  }
  const title=t.name||t.title||'Destination'
  label(title.length>17?title.slice(0,16)+'…':title,79,258,'bold 35px sans-serif','#ffce86')
  const range=distance<1000?Math.round(distance)+' m':(distance/1000).toFixed(distance<10000?1:0)+' km'
  label(range,411,248,'bold 42px sans-serif','#e2ffff')
  ctx.restore()
  return true
}

function preview(ctx,station,[title,source,readout],board,manualPage) {
  const page=manualPage||board?.page||title
  const choices=board?.choices??Array.from(photos.keys())
  const values=board?.instruments||{}
  const location=board?.site||board?.globe?.short||get('sceneTitle')?.textContent||'Earth'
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
  const state=station==='navigation'&&!board&&(page==='Navigation'||page==='Map')&&get('miniMapCanvas')?.navigation
  if(state&&performance.now()-state.stamp<3000&&drawNavigation(ctx,state))return
  text(page.toUpperCase(),85,25,'#ffd298')
  const feed=get(source)
  const map=page==='Globe'||page==='Navigation'||page==='Map'
  if(board||manualPage||station==='navigation'){
    if(map){
      const scene=get('stationScene')
      const earth=picture('./sky/planets/earth-blue-marble.jpg')
      const {lat,lon}=board?.globe||{}
      const located=Number.isFinite(lat)&&Number.isFinite(lon)
      const globe=(board||page==='Globe')&&earth.naturalWidth
      const image=globe?earth:scene&&!scene.hidden?scene:get('miniMapCanvas')
      const w=image.naturalWidth||image.width,h=image.naturalHeight||image.height
      if(!w||!h)return
      ctx.save()
      ctx.beginPath();ctx.arc(233,233,233,0,Math.PI*2);ctx.clip()
      const width=466*w/h
      const left=233-width*(globe&&located ? .5+lon/360 : .5)
      ctx.drawImage(image,left,0,width,466)
      if(globe){
        if(left>0)ctx.drawImage(image,left-width,0,width,466)
        if(left+width<466)ctx.drawImage(image,left+width,0,width,466)
        if(located){
          ctx.beginPath();ctx.arc(233,233-lat*466/180,12,0,Math.PI*2)
          ctx.strokeStyle='#fff';ctx.lineWidth=4;ctx.stroke()
          ctx.fillStyle='#ff693a';ctx.fill()
        }
      }
      if(board){
        ctx.shadowColor='#001020';ctx.shadowBlur=6
        text(location.slice(0,20),83,30,'#ffce86')
        if(located)text(lat.toFixed(2)+'°  '+lon.toFixed(2)+'°',395,23)
        if(values.azimuth!=null)text('Heading '+values.azimuth+'°',421,18)
      }
      ctx.restore()
    }else if(page==='Explore' && Array.isArray(choices) && choices.length){
      text(board?.prompt||"Where shall we fly?",123,23)
      choices.slice(0,4).forEach((choice,i)=>{
        const x=67+i%2*170,y=144+Math.floor(i/2)*103
        const name=photos.get(choice)
        const img=name && picture('./heritage/story/'+name+'-1.jpg')
        ctx.fillStyle=['#32557b','#356965','#805541','#5c5181'][i]
        ctx.fillRect(x,y,162,96)
        if(img?.naturalWidth){
          const scale=Math.max(162/img.width,96/img.height)
          ctx.drawImage(img,(img.width-162/scale)/2,(img.height-96/scale)/2,162/scale,96/scale,x,y,162,96)
        }
        ctx.fillStyle='#041121dc'
        ctx.fillRect(x,y+64,162,32)
        ctx.fillStyle='#fff'
        ctx.font='600 19px system-ui'
        ctx.fillText(choice,x+81,y+87,152)
      })
    }else if(page==='Fly'||page==='Drive'){
      text(values.speed!=null?values.speed+' km/h':get('flightLayer').textContent,220,44)
      text(values.altitude>=0?values.altitude+' m':get('throttleValue').textContent,279,28,'#82efdc')
    }else{
      text(location.slice(0,26),194,28)
      const words=String(board?.detail||board?.prompt||get('sceneDescription')?.textContent||'Nautilus').match(/.{1,29}(?:\s|$)|.{1,29}/g)||[]
      words.slice(0,3).forEach((line,i)=>text(line,242+i*34,21,'#82efdc'))
    }
  }else if(station==='flight'&&!get('flightDrawer').open){
    ctx.beginPath()
    ctx.arc(233,233,188,.75*Math.PI,(.75+1.5*Number(get('power').value)/100)*Math.PI)
    ctx.lineWidth=10
    ctx.strokeStyle='#82efdc'
    ctx.stroke()
    text('THROTTLE  '+Math.round(get('power').value)+'%',145,21,'#82efdc')
    const fields=document.querySelectorAll('#realityHud>div')
    text(fields[0]?.innerText.replace(/\s+/g,' ')||get('flightLayer').textContent,218,55)
    text(fields[1]?.innerText.replace(/\s+/g,' ')||'Standby',268,25,'#82efdc')
    text(fields[2]?.innerText.replace(/\s+/g,' ')||'',307,23,'#82efdc')
  }else if(feed&&!feed.hidden){
    const label=station==='flight'?get('flightLayer'):get('atlasStatus')
    text((label?.textContent||title).split(' · ')[0].slice(0,26),240,28)
    ctx.drawImage(feed,47,138,372,190)
  }else if(station==='warp'&&expedition()){
    expeditionFace(ctx,text,expedition())
  }else if(station==='warp'&&get('warpDrawer').dataset.fae){
    text('FAE',172,28,'#ffd298')
    text(get('warpDrawer').dataset.fae,245,46)
    text('Hold to warp',308,28,'#82efdc')
  }else if(station==='warp'){
    const fraction=Number(get('warpHorizon').value)/10000
    ctx.beginPath()
    ctx.arc(233,233,189,.75*Math.PI,(.75+fraction*1.5)*Math.PI)
    ctx.strokeStyle='#75e8d2'
    ctx.lineWidth=10
    ctx.stroke()
    text(get('warpDate').textContent||'Now',217,38)
    text('+'+Number(get('warpYears').value).toLocaleString()+' years',266,26,'#82efdc')
    text('TIME  ·  '+(get('warpSpeed').selectedOptions[0]?.textContent||'1×'),306,18)
  }else{
    const name=get('objectName').textContent||get('atlasStatus').textContent.split(' · ')[0]||'Nautilus'
    ctx.strokeStyle='#63c6da'
    for(const angle of [-1,0,1]){
      ctx.beginPath()
      ctx.ellipse(233,186,82,31,angle,0,Math.PI*2)
      ctx.stroke()
    }
    ctx.fillStyle='#ffd298'
    ctx.beginPath()
    ctx.arc(233,186,10,0,Math.PI*2)
    ctx.fill()
    text(name.slice(0,26),294,28)
    text(get('objectType').textContent||'Observation',328,22,'#82efdc')
  }
  const note=get(readout).textContent.trim()||get('atlasStatus').textContent||'Nautilus'
  text(board?board.role:note.slice(0,32),370,20,'#82efdc')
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
  const full=document.createElement('button')
  full.type='button'
  full.textContent='⛶'
  const link=document.createElement('a')
  const url=new URL(location.href)
  url.searchParams.set('display',station)
  link.href=url
  link.target='_blank'
  link.rel='noopener'
  link.textContent='↗'
  link.title='Open '+label+' on another screen'
  link.setAttribute('aria-label',link.title)
  function expand(open){
    drawer.classList.toggle('expanded',open)
    full.title=open?'Exit full screen':'Full screen'
    full.setAttribute('aria-label',full.title)
    full.setAttribute('aria-pressed',String(open))
  }
  expand(false)
  full.onclick=async()=>{
    if(document.fullscreenElement===drawer){await document.exitFullscreen();return}
    if(drawer.classList.contains('expanded')&&!drawer.requestFullscreen){expand(false);return}
    expand(true)
    try{await drawer.requestFullscreen?.()}catch{/* CSS fills the viewport on mobile. */}
  }
  document.addEventListener('fullscreenchange',()=>{
    if(document.fullscreenElement!==drawer)expand(false)
  })
  drawer.addEventListener('toggle',()=>{
    if(!drawer.open){
      if(document.fullscreenElement===drawer)document.exitFullscreen().catch(()=>{})
      expand(false)
    }
  })
  tools.append(label,zoom,full,link,close)
  if(new URLSearchParams(location.search).get('display')===station){
    drawer.open=true
    expand(true)
  }

  drawer.append(tools)
  drawer.classList.add('dialControlled')
  function syncDrawer(){
    mirror.setAttribute('aria-expanded',String(drawer.open))
    if(!drawer.open && (tools.contains(document.activeElement)||document.activeElement===summary))mirror.focus({preventScroll:true})
  }
  mirror.onclick=()=>{
    drawer.open=!drawer.open
    // LCARS assigns projector focus once the panel contents are ready.
    if(drawer.open && !window.NautilusGL)close.focus({preventScroll:true})
  }
  close.onclick=()=>{
    drawer.open=false
    mirror.focus({preventScroll:true})
  }
  if(window.NautilusGL && (station==='science'||station==='warp')){
    drawer.addEventListener('toggle',()=>{
      if(drawer.open && !drawer.contains(document.activeElement))close.focus({preventScroll:true})
    })
  }
  if(station==='flight'){
    drawer.addEventListener('toggle',event=>{
      if(event.target.open && event.target.contains(get('crewDials')))
        deviceCards(Date.now()-seen<5500?boards:[])
    },true)
  }
  drawer.addEventListener('toggle',syncDrawer)
  syncDrawer()

  function copy(){
    if(!dialog.open)return
    enlarged.firstElementChild.getContext('2d').drawImage(canvas,0,0)
    enlarged.lastElementChild.textContent=mirror.lastElementChild.textContent
  }
  const selector=document.createElement('select')
  selector.setAttribute('aria-label','Astrolabe page')
  selector.add(new Option('Automatic',''))
  for(const page of pages)selector.add(new Option(page,page))
  dialog.append(selector)
  if(station==='warp'){
    const scrub=target=>{
      let drag=null,changed=false
      target.style.touchAction='none'
      target.addEventListener('pointerdown',e=>{
        if(e.button!==0||expedition()||drawer.dataset.fae)return
        changed=false
        drag=[e.pointerId,e.clientX,e.clientY]
        target.setPointerCapture(e.pointerId)
      })
      target.addEventListener('pointermove',e=>{
        if(!drag||e.pointerId!==drag[0])return
        if(!changed && Math.hypot(e.clientX-drag[1],e.clientY-drag[2])<5)return
        changed=true
        const rect=target.getBoundingClientRect()
        const angle=Math.atan2(e.clientY-rect.top-rect.height/2,e.clientX-rect.left-rect.width/2)
        const fraction=(((angle/Math.PI+1.5)%2)-.25)/1.5
        document.dispatchEvent(new CustomEvent('warp-scrub',{detail:fraction}))
      })
      target.addEventListener('lostpointercapture',()=>{drag=null})
      target.addEventListener('click',e=>{
        if(changed){e.stopPropagation();e.preventDefault();changed=false}
      },true)
    }
    bindFaeHold(mirror,drawer)
    scrub(canvas)
    scrub(enlarged.firstElementChild)
    mirror.title='Warp · Drag around the rim to scrub time, tap to open'
    document.addEventListener('warp-time',()=>refresh())
  }
  let signature=''
  function refresh(){
    if(document.hidden)return
    const online=Date.now()-seen<5500?boards:[]
    if(station==='flight')deviceCards(online)
    const ids=online.map(b=>b.id).join(',')
    if(ids!==signature){
      signature=ids
      const value=selector.value
      while(selector.length>pages.length+1)selector.remove(selector.length-1)
      for(const board of online)selector.add(new Option('Astrolabe '+board.id,'board:'+board.id))
      selector.value=value
      if(selector.selectedIndex<0)selector.selectedIndex=0
    }
    const manual=pages.includes(selector.value)?selector.value:null
    const board=manual?null:online.find(b=>selector.value?'board:'+b.id===selector.value:stationFor[b.page]===station)
    const exhibit=station==='science'&&(!selector.value||manual==='Science')&&drawSiteScience(ctx,refresh)
    if(!exhibit)preview(ctx,station,details,board,manual)
    mirror.dataset.source=exhibit?'collection':board?'usb':'preview'
    const route=station==='warp'&&!board&&!manual&&expedition()
    if(station==='warp'){
      const destination=drawer.dataset.fae
      mirror.classList.toggle('fae-ready',!!destination)
      mirror.title=destination?'Hold to warp to '+destination:route?'Warp · Open Xibalba controls':'Warp · Drag around the rim to scrub time, tap to open'
      mirror.setAttribute('aria-label',destination?mirror.title:route?'Warp travel · '+get(route==='flight'?'xib-route':'xib-title').textContent:label)
    }
    mirror.lastElementChild.textContent=exhibit?'Site collection':station==='warp'&&drawer.dataset.fae?'Hold · '+drawer.dataset.fae:route?'Xibalba controls':board?'USB · '+board.id:manual||''
    copy()
  }
  openBoard.set(station,(id,page)=>{
    refresh()
    const previous=selector.value
    selector.value=page||'board:'+id
    if(page)dialog.addEventListener('close',()=>{
      if(selector.value===page){
        selector.value=previous
        if(selector.selectedIndex<0)selector.selectedIndex=0
        refresh()
      }
    },{once:true})
    refresh()
    zoom.click()
  })
  selector.onchange=refresh
  dialog.onclick=e=>{if(e.target===dialog||enlarged.contains(e.target))dialog.close()}
  if(!window.NautilusGL)drawer.addEventListener('toggle',refresh)
  refresh()
  // Spread canvas uploads across the second on low-memory projectors.
  if(window.NautilusGL)setTimeout(()=>setInterval(refresh,1000),Object.keys(stations).indexOf(station)*250)
  else setInterval(refresh,500)
}

// Move the same live instruments into the cockpit. Keep the center clear
// for the route controls and measure the dock when its content wraps.
const cockpitLens=document.querySelector('#sceneDock [data-lens="cockpit"]')
if(cockpitLens){
  const world=get('world'),dock=get('sceneDock')
  const syncLens=()=>world.classList.toggle('cockpitDials',cockpitLens.getAttribute('aria-pressed')==='true')
  new MutationObserver(syncLens).observe(cockpitLens,{attributeFilter:['aria-pressed']})
  new ResizeObserver(()=>{
    if(dock.offsetHeight)world.style.setProperty('--instrument-base',(dock.offsetHeight+16)+'px')
  }).observe(dock)
  syncLens()
}
