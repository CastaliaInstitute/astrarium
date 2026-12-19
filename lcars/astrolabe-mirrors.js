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

// Keep periodic canvas uploads out of the first drawer paint. Defer each
// scheduled update at most once, even during rapid remote input.
let drawerChanged=-Infinity
if(window.NautilusGL){
  const observer=new MutationObserver(()=>{drawerChanged=performance.now()})
  for(const drawer of document.querySelectorAll('.ship-display'))
    observer.observe(drawer,{attributeFilter:['open']})
}
function refreshWhenQuiet(refresh){
  const wait=150-(performance.now()-drawerChanged)
  if(wait>0)setTimeout(refresh,wait)
  else refresh()
}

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
function vessel(ctx,x,y,angle){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle)
  ctx.lineWidth=5;ctx.strokeStyle='#041122';ctx.lineJoin='round'
  const oval=(a,b,w,h,color)=>{
    ctx.beginPath();ctx.ellipse(a,b,w,h,0,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();ctx.stroke()
  }
  ctx.beginPath();ctx.moveTo(0,-52);ctx.lineTo(-13,-30);ctx.lineTo(13,-30);ctx.closePath()
  ctx.fillStyle='#8ffff6';ctx.fill();ctx.stroke()
  oval(0,0,21,32,'#ff3448')
  oval(-20,21,9,15,'#ff455b');oval(20,21,9,15,'#ff455b')
  ctx.lineWidth=3;oval(0,-6,12,17,'#65e9ff')
  ctx.restore()
}
function viewFrame(ctx,points,clipped){
  ctx.save();ctx.lineJoin='round'
  ctx.beginPath()
  for(const [x,y] of points)ctx.lineTo(x,y)
  ctx.closePath()
  ctx.strokeStyle='#03111de0';ctx.lineWidth=11;ctx.stroke()
  if(clipped)ctx.setLineDash([15,9])
  ctx.strokeStyle='#71fff3';ctx.lineWidth=5;ctx.stroke()
  ctx.restore()
}
function artChart(ctx,art){
  const {rect,loc,nose}=art.frame
  const image=art.art,k=233/Math.min(image.naturalWidth,image.naturalHeight)
  const xy=([x,y])=>[x*image.naturalWidth*k,y*image.naturalHeight*k]
  const points=rect.map(xy),[x,y]=xy(loc),[nx,ny]=xy(nose)
  const radius=Math.max(...points.map(([a,b])=>Math.hypot(a,b)))
  // Keep the four corners visible when a wide frustum overflows the bezel.
  const fit=Math.min(1,211/Math.max(1,radius))
  const marker=Math.min(fit,171/Math.max(1,Math.hypot(x,y)))
  const off=rect.some(p=>p[2]<=0)
  if(!off)viewFrame(ctx,points.map(([a,b])=>[233+a*fit,233+b*fit]),fit<1)
  vessel(ctx,233+x*marker,233+y*marker,Math.atan2(nx-x,y-ny))
}

// Intersect the four viewing rays with the local ground plane. Bound
// horizon rays at the visible chart edge and mark a clipped frame dashed.
function groundFrame(ctx,state,x,y,scale){
  const raw=state.chart&&window.NautilusGL?.cameraFootprint?.()
  const view=raw?JSON.parse(raw):state.view
  if(!view||view.length!==7||!view.every(Number.isFinite))return
  const [east,north,height,yaw,tilt,fov,aspect]=view
  if(height<=0||!aspect)return
  const half=Math.tan(fov*Math.PI/360),s=Math.sin(tilt),c=Math.cos(tilt)
  const sin=Math.sin(yaw),cos=Math.cos(yaw),unit=scale/111195
  let clipped=false
  const points=[[-1,1],[1,1],[1,-1],[-1,-1]].map(([u,v])=>{
    const down=s-v*half*c
    if(down<=.05)clipped=true
    const d=height/Math.max(.05,down),forward=d*(c+v*half*s),right=d*u*aspect*half
    return [x+unit*(east+sin*forward+cos*right),y-unit*(north+cos*forward-sin*right)]
  })
  const radius=Math.max(...points.map(([a,b])=>Math.hypot(a-233,b-233)))
  const fit=Math.min(1,213/Math.max(1,radius))
  viewFrame(ctx,points.map(([a,b])=>[233+(a-233)*fit,233+(b-233)*fit]),clipped||fit<1)
}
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
  const scale=466/Math.max(Math.hypot(dx,dy)*2.32,local?local.width*(key.startsWith('path') ? .18 : .72):key?.startsWith('path')?1:state.localOnly?Math.max(.00085,(state.view?.[2]||0)*2.4/111195):.012)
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
  if(!state.localOnly){
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(tx,ty)
  ctx.strokeStyle='#062030';ctx.lineWidth=14;ctx.stroke()
  ctx.strokeStyle='#83ffff';ctx.lineWidth=7;ctx.setLineDash([17,9]);ctx.stroke();ctx.setLineDash([])
  ctx.strokeStyle='#131c29';ctx.lineWidth=7;ctx.fillStyle='#ffad39'
  ctx.beginPath();ctx.arc(tx,ty,29,0,Math.PI*2);ctx.fill();ctx.stroke()
  ctx.beginPath();ctx.arc(tx,ty,12,0,Math.PI*2);ctx.fillStyle='#142233';ctx.fill()
  }
  groundFrame(ctx,state,x,y,scale)
  vessel(ctx,x,y,heading)
  ctx.textAlign='center'
  ctx.lineJoin='round'
  ctx.strokeStyle='#051727'
  ctx.lineWidth=8
  if(state.localOnly){ctx.restore();return true}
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

// All mirrors share the same 466 px dial, including the crew cards.
const dialMarks=new Path2D()
dialMarks.arc(233,233,222,0,Math.PI*2)
for(let i=0;i<60;i++){
  const angle=i*Math.PI/30,x=Math.sin(angle),y=-Math.cos(angle)
  const inner=219-(i%5?5:14)
  dialMarks.moveTo(233+219*x,233+219*y)
  dialMarks.lineTo(233+inner*x,233+inner*y)
}

function instrumentText(field){
  if(!field)return ''
  // Read the label and value without asking WebView to lay out the HUD.
  return Array.from(field.childNodes,node=>{
    const value=node.textContent.trim()
    return node.nodeName==='SMALL'?value.toUpperCase():value
  }).filter(Boolean).join(' ')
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
  ctx.stroke(dialMarks)
  const tour=get('world').planetFlight
  if(tour&&!manualPage&&!board){
    if(station==='navigation'){
      const map=tour.chart?.map
      if(map?.width){
        ctx.save();ctx.beginPath();ctx.arc(233,233,231,0,Math.PI*2);ctx.clip()
        const h=466/Math.max(.02,2*Math.min(tour.v,1-tour.v)),w=2*h
        for(let wrap=-1;wrap<=1;wrap++)ctx.drawImage(map,233+w*(wrap-tour.u),233-h*tour.v,w,h)
        ctx.restore()
      }
      text(tour.name,92,31,'white')
      text('▲',248,42,'#7cffff')
    }else if(station==='flight'){
      text('FLIGHT',90,27,'#ffd298')
      text(tour.location,230,44)
      text('Planetary datum',286,23,'#82efdc')
    }else if(station==='science'){
      text('SCIENCE',90,27,'#ffd298')
      text(tour.name,212,45)
      text(tour.label.split(' · ').pop(),280,21,'#82efdc')
    }else{
      text('HOLST',90,27,'#ffd298')
      text(Math.round(tour.fraction*100)+'%',220,50)
      text('Bar '+Math.max(1,tour.bar),278,26,'#82efdc')
    }
    return
  }
  const art=get('world').artFlight
  if(art&&!manualPage&&!board&&station!=='warp'){
    if(station==='navigation'){
      const image=art.art,side=Math.min(image.naturalWidth,image.naturalHeight)
      ctx.save()
      ctx.beginPath();ctx.arc(233,233,233,0,Math.PI*2);ctx.clip()
      ctx.drawImage(image,(image.naturalWidth-side)/2,(image.naturalHeight-side)/2,side,side,0,0,466,466)
      if(art.frame)artChart(ctx,art)
      ctx.restore()
      return
    }
    text(title.toUpperCase(),85,25,'#ffd298')
    if(station==='flight'){
      text(Math.round(art.progress*100)+'%',234,58)
      text('Art flight',285,26,'#82efdc')
    }else{
      ctx.drawImage(art.art,93,116,280,222)
      text(station==='science'?art.work.artist:art.work.title,376,23,'#82efdc')
    }
    return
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
    text(instrumentText(fields[0])||get('flightLayer').textContent,218,55)
    text(instrumentText(fields[1])||'Standby',268,25,'#82efdc')
    text(instrumentText(fields[2])||'',307,23,'#82efdc')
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
  close.dataset.drawerClose=station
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
    if(drawer.open && window.NautilusGL)mirror.focus({preventScroll:true})
    drawer.open=!drawer.open
    // LCARS assigns projector focus once the panel contents are ready.
    if(drawer.open && !window.NautilusGL)close.focus({preventScroll:true})
  }
  close.onclick=()=>{
    mirror.focus({preventScroll:true})
    drawer.open=false
  }
  if(station==='flight'){
    drawer.addEventListener('toggle',event=>{
      if(event.target.open && event.target.contains(get('crewDials')))
        deviceCards(Date.now()-seen<5500?boards:[])
    },true)
  }
  // Publish the accessible state before the first drawer paint.
  new MutationObserver(syncDrawer).observe(drawer,{attributeFilter:['open']})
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
  const updateMonitor=cockpitMonitor(station,drawer,label,()=>{
    for(const panel of document.querySelectorAll('.ship-display[open]'))if(panel!==drawer)panel.open=false
    drawer.open=true
    full.click()
  })
  get('world').addEventListener('paint-monitors',updateMonitor)
  let signature='',lastReading=null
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
    if(station==='navigation'&&get('world').artFlight){
      const art=get('world').artFlight
      art.repaint=()=>{
        if(get('world').artFlight===art&&!selector.value&&!board&&!document.hidden){
          preview(ctx,station,details,null,null)
          copy()
        }
      }
    }
    const exhibit=station==='science'&&!get('world').artFlight&&(!selector.value||manual==='Science')&&drawSiteScience(ctx,refresh)
    // Avoid uploading an unchanged 466px canvas. Manual and hardware
    // pages always repaint, as does the moving navigation chart.
    const tour=!exhibit&&!manual&&!board&&get('world').planetFlight
    let reading=null
    if(tour){
      if(station==='science')reading=tour.name+'|'+tour.label
      if(station==='flight')reading=tour.location
      if(station==='warp')reading=tour.bar+'|'+Math.round(tour.fraction*100)
    }
    if(!exhibit && (reading===null || reading!==lastReading))preview(ctx,station,details,board,manual)
    lastReading=reading
    mirror.dataset.source=exhibit?'collection':board?'usb':'preview'
    const route=station==='warp'&&!board&&!manual&&expedition()
    if(station==='warp'){
      const destination=drawer.dataset.fae
      mirror.classList.toggle('fae-ready',!!destination)
      mirror.title=destination?'Hold to warp to '+destination:route?'Warp · Open Xibalba controls':'Warp · Drag around the rim to scrub time, tap to open'
      mirror.setAttribute('aria-label',destination?mirror.title:route?'Warp travel · '+get(route==='flight'?'xib-route':'xib-title').textContent:label)
    }
    mirror.lastElementChild.textContent=exhibit?'Site collection':station==='warp'&&drawer.dataset.fae?'Hold · '+drawer.dataset.fae:route?'Xibalba controls':board?'USB · '+board.id:manual||''
    updateMonitor()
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
  if(window.NautilusGL)setTimeout(()=>setInterval(()=>refreshWhenQuiet(refresh),1000),Object.keys(stations).indexOf(station)*250)
  else setInterval(refresh,500)
}

// Move the same live instruments into the cockpit. Keep the center clear
// for the route controls and measure the dock when its content wraps.
const cockpitLens=document.querySelector('#sceneDock [data-lens="cockpit"]')
if(cockpitLens){
  const world=get('world'),dock=get('sceneDock')
  const syncLens=()=>{
    const cockpit=cockpitLens.getAttribute('aria-pressed')==='true'
    if(world.classList.toggle('cockpitDials',cockpit) && cockpit)world.dispatchEvent(new Event('paint-monitors'))
  }
  const isolate=()=>world.classList.toggle('stationOnly',!!world.querySelector('.ship-display.expanded[open]'))
  const observer=new MutationObserver(isolate)
  for(const drawer of world.querySelectorAll('.ship-display'))observer.observe(drawer,{attributeFilter:['class','open']})
  isolate()
  new MutationObserver(syncLens).observe(cockpitLens,{attributeFilter:['aria-pressed']})
  new ResizeObserver(()=>{
    if(dock.offsetHeight)world.style.setProperty('--instrument-base',(dock.offsetHeight+16)+'px')
  }).observe(dock)
  syncLens()
}

// One live preview per station, using the existing instrument refresh clock.
function cockpitMonitor(station,drawer,label,open){
  const monitor=document.createElement('button')
  monitor.type='button'
  monitor.className='cockpitMonitor'
  monitor.dataset.station=station
  monitor.setAttribute('aria-label',label+' full screen')
  monitor.setAttribute('aria-controls',drawer.id)
  monitor.innerHTML='<canvas width="384" height="216"></canvas>'
  monitor.onclick=open
  get('world').append(monitor)
  const c=monitor.firstChild.getContext('2d')
  const text=(str,y,size,color='#effaff')=>{
    c.fillStyle=color;c.font='600 '+size+'px system-ui';c.fillText(str,18,y,348)
  }
  return ()=>{
    if(!get('world').classList.contains('cockpitDials')||document.querySelector('.ship-display.expanded[open]'))return
    c.fillStyle='#071626';c.fillRect(0,0,384,216)
    const title=get('sceneTitle').textContent
    const read=id=>get(id)?.textContent.trim()||''
    const field=[...document.querySelectorAll('#realityHud > div')].map(e=>e.textContent.replace(/\s+/g,' '))
    const art=get('world').artFlight
    if(art&&station!=='warp'){
      if(station==='navigation'){
        const fit=Math.min(384/art.art.width,216/art.art.height)
        c.drawImage(art.art,(384-art.art.width*fit)/2,(216-art.art.height*fit)/2,art.art.width*fit,art.art.height*fit)
        c.fillStyle='#0b233adc';c.fillRect(0,172,384,44);text(title,201,21)
      }else if(station==='science'){
        text(art.work.artist,92,28);text(art.work.place,135,22,'#8fe8da');text(art.work.date,182,24)
      }else{
        text(read('sceneState'),116,35)
        c.fillStyle='#204059';c.fillRect(18,155,348,11)
        c.fillStyle='#86eddb';c.fillRect(18,155,348*art.progress,11)
      }
    }else if(station==='navigation'||station==='science'){
      const scene=get('stationScene')
      const src=station==='navigation'?(scene&&!scene.hidden?scene:get('miniMapCanvas')):
        drawer.querySelector('.plateImage img')||(!get('scienceReadout').hidden?get('scienceReadout'):null)
      if(src&&(src.naturalWidth||src.width)&&(src.naturalHeight||src.height)){
        const w=src.naturalWidth||src.width,h=src.naturalHeight||src.height,k=Math.min(384/w,216/h)
        c.drawImage(src,(384-w*k)/2,(216-h*k)/2,w*k,h*k)
      }else text(title||read('objectName')||'Nautilus',116,30)
      c.fillStyle='#031221d9';c.fillRect(0,168,384,48)
      text(station==='navigation'?title:drawer.querySelector('.plateInfo strong')?.textContent||read('objectType')||'Observation',199,20)
    }else{
      const flight=station==='flight'
      text(flight?field[0]||read('flightLayer'):read('warpDate')||'Now',100,42)
      text(flight?field[1]||read('status'):'+'+Number(get('warpYears').value).toLocaleString()+' years',147,24,'#89e8dc')
      text(flight?field[2]||read('instruments'):get('warpSpeed').selectedOptions[0]?.textContent||'1×',188,23)
    }
    c.fillStyle='#102a40ec';c.fillRect(0,0,384,44)
    text(label.toUpperCase(),30,21,'#ffc888')
  }
}
