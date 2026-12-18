import {readHeading} from './heading.js'
import {chronology,moments,sharedField} from './chronology.js'
// One pixel registration for both the terrain shader and the north-up map.
// Coordinates of the two source images start at their top left.
export const width=85590*.08,depth=111030*.08
export const affine=[.961873715,-.0188215423,.0331013686,1.25736574,457.583783,249.089044]
const [a,b,c,d,e,f]=affine
export function project(lat,lon){
  return {x:(lon+77.24)*85590,z:(39.82-lat)*111030}
}
export function surveyPoint(u,v){
  const det=a*d-b*c
  const px=(d*(u-e)-c*(v-f))/det
  const py=(a*(v-f)-b*(u-e))/det
  return {x:(px/3072-.5)*width,z:(py/3072-.5)*depth}
}
export function surveyPixel(x,z){
  const px=(x/width+.5)*3072,py=(z/depth+.5)*3072
  return [a*px+c*py+e,b*px+d*py+f]
}
export const surveyGLSL='mat2('+affine.slice(0,4).join(',')+')*p+vec2('+affine.slice(4).join(',')+')'

function registerSurvey(paper){
  const origin=surveyPoint(0,0),east=surveyPoint(1,0),south=surveyPoint(0,1)
  paper.setAttribute('transform','matrix('+[east.x-origin.x,east.z-origin.z,
    south.x-origin.x,south.z-origin.z,origin.x,origin.z].join(' ')+')')
}

// The marker follows the actual shot, including excursions away from the
// named stop. Distances compare stop centers, never inferred troop routes.
export function storyLocator(stops,chapters,schedule){
  const root=document.getElementById('storyLocator')
  const toggle=root.querySelector('button'),panel=document.getElementById('chapterMap')
  const eye=document.getElementById('chapterEye'),previous=document.getElementById('previousStop')
  const pins=document.getElementById('chapterStops'),leg=document.getElementById('chapterLeg')
  const paper=panel.querySelector('image')
  registerSurvey(paper)
  for(const {x,z} of stops){
    const pin=document.createElementNS('http://www.w3.org/2000/svg','circle')
    pin.setAttribute('cx',x)
    pin.setAttribute('cy',z)
    pin.setAttribute('r',91)
    pins.append(pin)
  }
  toggle.onclick=()=>{
    panel.hidden=!panel.hidden
    toggle.setAttribute('aria-expanded',String(!panel.hidden))
    if(!panel.hidden && !paper.hasAttribute('href'))paper.setAttribute('href','./warren.jpg')
    if(panel.hidden)toggle.textContent='Story map'
    schedule()
  }
  const directions=['N','NE','E','SE','S','SW','W','NW']
  let last=-1
  return (index,camera,yaw)=>{
    if(root.hidden!==(index<0))root.hidden=index<0
    if(index<0 || panel.hidden)return
    const place=chapters[index][1],stop=stops[place]
    const bearing=(-yaw*180/Math.PI%360+360)%360
    const heading=directions[Math.round(bearing/45)%8]
    const label=stop.name+' · '+heading
    if(toggle.textContent!==label)toggle.textContent=label
    eye.setAttribute('transform','translate('+camera.x+' '+camera.z+') rotate('+bearing+')')
    if(last===index)return
    last=index
    const prior=index?stops[chapters[index-1][1]]:null
    const changed=prior && prior!==stop
    previous.style.display=changed?'':'none'
    leg.classList.toggle('hasPrior',!!changed)
    if(changed){
      previous.setAttribute('cx',prior.x)
      previous.setAttribute('cy',prior.z)
      const metres=Math.hypot(stop.x-prior.x,stop.z-prior.z)
      const length=metres>=1000?(metres/1000).toFixed(1)+' km':Math.round(metres/10)*10+' m'
      leg.textContent=length+' from '+prior.name
    }else leg.textContent=index?'Same stop · Jul '+chapters[index][0]:'First stop · Jul 1'
  }
}

export function setupMap(stops,travel,walk,blocked,boxes,sceneViews){
  const sheet=document.querySelector('#battlefield')
  const frame=sheet.querySelector('.mapFrame')
  const [paper,aerial]=frame.querySelectorAll('image')
  let left=-3380,top=-3260,size=6760
  const percent=n=>100*n/size+'%'
  function place(node,{x,z}){
    node.style.left=percent(x-left)
    node.style.top=percent(z-top)
  }
  registerSurvey(paper)
  for(const [attr,n] of Object.entries({x:-width/2,y:-depth/2,width,height:depth}))
    aerial.setAttribute(attr,n)
  const svg=frame.querySelector('svg'),scale=frame.querySelector('.scaleBar')
  const zoomIn=sheet.querySelector('#mapCloser'),zoomOut=sheet.querySelector('#mapWider')
  const spot=sheet.querySelector('.mapCenter')
  const levels=[[6760,1000],[1400,250],[500,100],[175,25],[65,10]]
  let level=0,photoMode=false
  const ns='http://www.w3.org/2000/svg'
  const detail=document.createElementNS(ns,'g')
  detail.classList.add('photoInsets')
  svg.append(detail)
  // Reuse the six north-up tiles from the terrain surface. A nested SVG
  // crops the selected atlas cell without resampling the original export.
  for(const [i,stop] of stops.slice(0,6).entries()){
    const clip=document.createElementNS(ns,'svg')
    const image=document.createElementNS(ns,'image')
    for(const [key,value] of Object.entries({
      x:stop.x-256.77,y:stop.z-333.09,width:513.54,height:666.18,
      viewBox:[i%3*1024,Math.floor(i/3)*1024,1024,1024].join(' '),
      preserveAspectRatio:'none',overflow:'hidden'
    }))clip.setAttribute(key,value)
    image.setAttribute('href','./insets.webp')
    image.setAttribute('width',3072)
    image.setAttribute('height',2048)
    clip.append(image)
    detail.append(clip)
  }
  const outline=sheet.querySelector('#footprints')
  const buildings=document.createElementNS(ns,'g')
  buildings.classList.add('mapBuildings')
  svg.append(buildings)
  for(const {x,z,w,d,yaw} of boxes){
    const rect=document.createElementNS(ns,'rect')
    for(const [key,value] of Object.entries({x:x-w,y:z-d,width:2*w,height:2*d}))
      rect.setAttribute(key,value)
    if(yaw) rect.setAttribute('transform','rotate('+(-yaw*180/Math.PI)+' '+x+' '+z+')')
    buildings.append(rect)
  }
  function showBuildings(){
    outline.hidden=marker.hidden || level<2
    buildings.style.display=!outline.hidden && outline.getAttribute('aria-pressed')==='true'?'':'none'
  }
  outline.onclick=()=>{
    outline.setAttribute('aria-pressed',outline.getAttribute('aria-pressed')!=='true')
    showBuildings()
  }
  function zoom(next){
    level=Math.max(0,Math.min(levels.length-1,next))
    const [span,metres]=levels[level]
    size=span
    left=level?point.x-size/2:-3380
    top=level?point.z-size/2:-3260
    svg.setAttribute('viewBox',[left,top,size,size].join(' '))
    scale.style.width=percent(metres)
    scale.textContent=metres===1000?'1 km':metres+' m'
    showBuildings()
    zoomOut.disabled=!level
    zoomIn.disabled=level===levels.length-1
    detail.style.display=photoMode && level?'':'none'
    place(spot,original)
    spot.hidden=original.x<left || original.x>left+size || original.z<top || original.z>top+size
    if(!marker.hidden) mark()
  }
  zoomIn.onclick=()=>zoom(level+1)
  zoomOut.onclick=()=>zoom(level-1)

  const pins=stops.map((stop,i)=>{
    const pin=document.createElement('button')
    pin.className='stopPin'+(i===1 || i===2 || i===5 || i===6?' west':'')
    pin.textContent=i===3?'Leister farm':i===5?'Brian farm':stop.name
    pin.dataset.site=i
    place(pin,stop)
    pin.onclick=()=>{
      if(!events.hidden)return preview(i,eventDay,sharedField(eventSite,i,eventDay)?period.value:undefined)
      sheet.close()
      travel(i)
    }
    frame.append(pin)
    return pin
  })
  const tabs=sheet.querySelectorAll('.mapChoice button')
  // The 1876 sheets share the overview extent. Load on demand and keep
  // the historical image below building outlines and walking controls.
  const positions=document.createElementNS(ns,'image')
  positions.setAttribute('x',-2220)
  positions.setAttribute('y',-3330)
  positions.setAttribute('width',5260)
  positions.setAttribute('height',5260*4/3)
  svg.insertBefore(positions,buildings)
  const source=sheet.querySelector('.mapSource'),key=sheet.querySelector('#troopKey')
  const labels=sheet.querySelector('#stopLabels')
  function showNames(){
    labels.hidden=key.hidden || !marker.hidden || !target.hidden
    frame.classList.toggle('compactPins',!labels.hidden && labels.getAttribute('aria-pressed')==='false')
  }
  labels.onclick=()=>{
    labels.setAttribute('aria-pressed',labels.getAttribute('aria-pressed')!=='true')
    showNames()
  }
  function dateSheet(){
    if(key.hidden)return
    const day=!marker.hidden && when.value?Number(when.value.split('/')[0]):events.hidden?original.day:eventDay
    const url='./positions-'+day+'.webp'
    if(positions.getAttribute('href')!==url)positions.setAttribute('href',url)
    source.textContent='July '+day+' · Bachelder, 1876 · Approximate, multiple times'
  }
  positions.onerror=()=>{
    if(!key.hidden)source.textContent='Troop map unavailable. Select Warren survey or 2024 aerial.'
  }
  function showLayer(index){
    const photo=index===2
    photoMode=photo
    key.hidden=index!==1
    showNames()
    positions.style.display=key.hidden?'none':''
    paper.style.visibility=key.hidden?'visible':'hidden'
    detail.style.display=photo && level?'':'none'
    aerial.style.opacity=photo?'1':'0'
    tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',i===index))
    if(!key.hidden)return dateSheet()
    source.textContent=photo?'2024 · NAIP aerial photography':'1870s · Warren survey, approximate alignment'
  }
  tabs.forEach((tab,i)=>tab.onclick=()=>showLayer(i))
  const choose=sheet.querySelector('#chooseWalk'),go=sheet.querySelector('#goWalk')
  const trip=sheet.querySelector('#walkDate'),when=sheet.querySelector('#walkMoment')
  when.onchange=dateSheet
  const descend=sheet.querySelector('#descendHere')
  let walkSite=-1
  function walkingOptions(){
    const distance=s=>Math.hypot(point.x-s.x,point.z-s.z)
    const nearest=stops.reduce((a,b)=>distance(a)<=distance(b)?a:b)
    const index=stops.indexOf(nearest)
    if(index===walkSite)return
    // Retain the selected date when the arrow crosses a scene boundary.
    // Preserve the period only when both locations share the same scene.
    const date=walkSite<0?original.day:Number(when.value.split('/')[0])
    const prior=walkSite<0?original.index:walkSite
    const id=walkSite<0?original.period:when.value.split('/')[1]
    const keep=index===prior || sharedField(index,prior,date)
    walkSite=index
    sheet.querySelector('#walkPlace').textContent=' · '+nearest.name
    when.replaceChildren()
    for(let d=1;d<=3;d++){
      const list=moments[index+'-'+d]??[{id:'featured'}]
      for(const period of list){
        const text='July '+d+(period.label?' · '+period.label:'')
        when.add(new Option(text,d+'/'+period.id))
      }
    }
    const selection=date+'/'+(keep && id?id:'featured')
    when.value=[...when.options].some(opt=>opt.value===selection)?selection:date+'/featured'
  }
  const marker=frame.querySelector('.walkPin'),status=sheet.querySelector('.mapStatus')
  let original,point,drag
  const events=sheet.querySelector('#eventPanel'),toggle=sheet.querySelector('#mapEvents')
  const dates=sheet.querySelectorAll('#eventDates button'),period=sheet.querySelector('#eventPeriod')
  const account=sheet.querySelector('#eventAccount'),visit=sheet.querySelector('#eventVisit')
  const view=sheet.querySelector('#eventView'),target=sheet.querySelector('#eventTarget')
  const note=sheet.querySelector('#eventTargetNote')
  let eventDay,eventSite,choices=[],summary
  function targetView(){
    const choice=choices.find(c=>c.id===view.value)
    sheet.querySelector('#eventPlace').textContent=choice?.place??stops[eventSite].name
    account.textContent=choice?.description??summary
    target.hidden=note.hidden=!choice
    for(const pin of pins)pin.hidden=!!choice
    showNames()
    if(choice){
      point=choice
      zoom(1)
      place(target,choice)
      visit.textContent='Visit '+choice.label
    }else{
      zoom(0)
      visit.textContent='Visit July '+eventDay+', 1863'
    }
  }
  view.onchange=targetView
  function preview(index,date,id){
    eventDay=date
    eventSite=index
    dateSheet()
    const list=moments[index+'-'+date]??[]
    const selected=list.find(m=>m.id===id)??list.find(m=>m.id==='featured')
    pins.forEach((pin,i)=>{
      pin.classList.toggle('preview',i===index)
      pin.setAttribute('aria-pressed',String(i===index))
    })
    dates.forEach((button,i)=>button.setAttribute('aria-pressed',String(i+1===date)))
    period.hidden=!list.length
    period.replaceChildren(...list.map(m=>new Option(m.label,m.id)))
    if(selected)period.value=selected.id
    summary=selected?.story??chronology[index][date-1]
    choices=sceneViews(index,date,selected)
    view.hidden=!choices.length
    view.replaceChildren(new Option('All stops · choose a scene',''),
      ...choices.map(c=>new Option(c.label,c.id)))
    targetView()
  }
  function browse(enabled){
    events.hidden=!enabled
    if(!enabled){
      if(!target.hidden){
        view.value=''
        targetView()
      }
      dateSheet()
    }
    sheet.classList.toggle('events',enabled)
    toggle.setAttribute('aria-expanded',String(enabled))
    toggle.textContent=enabled?'Back to map':'Explore events'
    choose.hidden=enabled
    if(enabled)preview(original.index,original.day,original.period)
    else for(const pin of pins){
      pin.classList.remove('preview')
      pin.removeAttribute('aria-pressed')
    }
  }
  toggle.onclick=()=>browse(events.hidden)
  dates.forEach((button,i)=>button.onclick=()=>preview(eventSite,i+1))
  period.onchange=()=>preview(eventSite,eventDay,period.value)
  visit.onclick=()=>{
    sheet.close()
    travel(eventSite,eventDay,period.value || 'featured',view.value)
  }
  const locator=sheet.querySelector('#fieldLocator'),locateButton=sheet.querySelector('#locateMe')
  const fixStatus=sheet.querySelector('#fixStatus')
  const aim=sheet.querySelector('#aimCompass'),aimStatus=sheet.querySelector('#aimStatus')
  let reading
  function stopCompass(){
    reading?.abort()
    reading=null
    aim.textContent='Aim with compass'
    aim.removeAttribute('aria-busy')
    aimStatus.textContent=''
    locateButton.disabled=false
  }
  aim.onclick=async()=>{
    if(reading){
      stopCompass()
      mark()
      return
    }
    const controller=new AbortController()
    reading=controller
    aim.textContent='Cancel compass'
    aim.setAttribute('aria-busy','true')
    aimStatus.textContent='Hold the phone flat. Point the top of the screen toward the view.'
    locateButton.disabled=go.disabled=descend.disabled=true
    let message
    try{
      const heading=await readHeading(controller.signal)
      if(controller.signal.aborted || !sheet.open || marker.hidden)return
      point.yaw=-heading*Math.PI/180
      point.compass=point.device=point.aimed=true
      message=accuracy.isConnected?'':'Approximate heading. Check the arrow.'
    }catch(error){
      message=error.message
    }finally{
      if(reading===controller){
        stopCompass()
        if(sheet.open && !marker.hidden){
          aimStatus.textContent=message??''
          mark()
        }
      }
    }
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && reading){stopCompass();mark()}
  })
  const accuracy=document.createElementNS(ns,'circle')
  accuracy.id='locationRadius'
  let requestId=0
  function resetLocator(){
    requestId++
    stopCompass()
    aim.disabled=false
    accuracy.remove()
    locateButton.disabled=false
    fixStatus.textContent='Optional readings. For compass, hold the phone flat and point the screen top toward the view.'
  }
  sheet.addEventListener('close',()=>{
    if(sheet.open)return
    resetLocator()
    point=drag=null
  })
  locateButton.onclick=()=>{
    const id=++requestId
    aimStatus.textContent=''
    accuracy.remove()
    const current=()=>sheet.open && !marker.hidden && id===requestId
    const report=message=>{
      if(!current())return
      aim.disabled=locateButton.disabled=false
      mark()
      fixStatus.textContent=message
    }
    if(!navigator.geolocation || !window.isSecureContext){
      report('Location unavailable. Use HTTPS or place the arrow manually.')
      return
    }
    aim.disabled=locateButton.disabled=go.disabled=descend.disabled=true
    fixStatus.textContent='Finding your position…'
    navigator.geolocation.getCurrentPosition(({coords})=>{
      if(!current())return
      const {x,z}=project(coords.latitude,coords.longitude)
      const r=coords.accuracy
      if(![x,z,r].every(Number.isFinite) || r<0){
        report('No reliable reading. Place the arrow manually.')
        return
      }
      if(x< -2950 || x>2950 || z< -3330 || z>3500){
        report('Outside the Gettysburg model. Place the arrow manually.')
        return
      }
      const distance=stop=>Math.hypot(x-stop.x,z-stop.z)
      const nearest=stops.reduce((a,b)=>distance(a)<distance(b)?a:b)
      const yaw=point.aimed?point.yaw:distance(nearest)>2?Math.atan2(x-nearest.x,z-nearest.z):0
      point={x,z,yaw,aimed:point.aimed,compass:point.compass,device:true}
      accuracy.setAttribute('cx',x)
      accuracy.setAttribute('cy',z)
      accuracy.setAttribute('r',r)
      svg.append(accuracy)
      showLayer(2)
      zoom(r<54?3:r<165?2:1)
      const away=Math.round(distance(nearest))
      report(away+' m from '+nearest.name+' · Accuracy radius '+Math.ceil(r)+' m. Camera coordinates stay out of links until reload.')
    },error=>{
      report(error.code===1?'Location permission denied. Place the arrow manually.':
        'Location unavailable. Try again or place the arrow manually.')
    },{enableHighAccuracy:true,timeout:12000,maximumAge:0})
  }
  function mark(){
    place(marker,point)
    marker.style.transform='translate(-50%,-50%) rotate('+(-point.yaw)+'rad)'
    const obstacle=blocked(point.x,point.z)
    walkingOptions()
    dateSheet()
    go.disabled=descend.disabled=locateButton.disabled || obstacle
    const bearing=(Math.round(-point.yaw*180/Math.PI)%360+360)%360
    status.textContent=obstacle?'Obstacle here. Choose open ground.':
      (39.82-point.z/111030).toFixed(5)+'° N · '+(77.24-point.x/85590).toFixed(5)+'° W · Facing '+bearing+'°'+(point.compass?' approx.':'')
  }
  function selecting(enabled){
    resetLocator()
    walkSite=-1
    trip.hidden=locator.hidden=!enabled
    drag=null
    toggle.hidden=enabled
    frame.classList.toggle('choosing',enabled)
    frame.tabIndex=enabled?0:-1
    choose.setAttribute('aria-pressed',enabled)
    choose.textContent=enabled?'Cancel':'Choose viewpoint'
    go.hidden=marker.hidden=zoomIn.hidden=zoomOut.hidden=!enabled
    showNames()
    sheet.querySelector('#mapHelp').textContent=enabled?
      'Tap to place. Drag to aim. Arrows move 5 m or 1 m with Shift. Q and E turn.':
      'Choose a stop or set a walking viewpoint. The blue ring marks the current view.'
    if(enabled){
      point={...original}
      if(point.x<left || point.x>2950 || point.z<top || point.z>top+size)
        Object.assign(point,{x:stops[point.index].x,z:stops[point.index].z})
      zoom(0)
      frame.focus({preventScroll:true})
    }else{
      zoom(0)
      dateSheet()
      status.textContent=original.label
    }
  }
  choose.onclick=()=>selecting(marker.hidden)
  function locate(x,z){
    // Do not overwrite a hand-placed viewpoint with a late device result.
    if(reading)stopCompass()
    else if(locateButton.disabled)resetLocator()
    point.x=Math.max(-2950,Math.min(2950,x))
    point.z=Math.max(-3330,Math.min(3500,z))
    if(level && !drag && (point.x<left || point.x>left+size || point.z<top || point.z>top+size))zoom(level)
    else mark()
  }
  frame.onpointerdown=e=>{
    if(marker.hidden || e.button!==0 || drag || e.target.closest('button'))return
    const b=frame.getBoundingClientRect()
    drag={x:e.clientX,z:e.clientY,id:e.pointerId}
    frame.setPointerCapture(e.pointerId)
    locate(left+(drag.x-b.left)*size/b.width,top+(drag.z-b.top)*size/b.height)
  }
  frame.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return
    const dx=e.clientX-drag.x,dz=e.clientY-drag.z
    if(Math.hypot(dx,dz)>6){
      point.aimed=true
      point.compass=false
      aimStatus.textContent=''
      point.yaw=Math.atan2(-dx,-dz)
      mark()
    }
  }
  frame.onpointerup=frame.onpointercancel=frame.onlostpointercapture=e=>{
    if(drag?.id===e.pointerId)drag=null
  }
  frame.onkeydown=e=>{
    if(marker.hidden || e.target!==frame)return
    if(['+','=','-'].includes(e.key)){
      e.preventDefault()
      zoom(level+(e.key==='-'?-1:1))
      return
    }
    const delta={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1],q:[0,0,1],e:[0,0,-1]}[e.key.toLowerCase()]
    if(!delta)return
    e.preventDefault()
    const step=e.shiftKey?1:5
    if(delta[2]){point.aimed=true;point.compass=false;aimStatus.textContent=''}
    point.yaw+=(delta[2]||0)*Math.PI/12
    locate(point.x+step*delta[0],point.z+step*delta[1])
  }
  function enter(fromAbove){
    if(go.disabled || marker.hidden)return
    const [date,id]=when.value.split('/')
    const target={...point,index:walkSite,day:Number(date),period:id,fromAbove}
    sheet.close()
    walk(target)
  }
  go.onclick=()=>enter(false)
  descend.onclick=()=>enter(true)
  return (site,day,x,z,photo,yaw,currentPeriod)=>{
    const inside=x>=-2950 && x<=2950 && z>=-3330 && z<=3500
    pins.forEach((pin,i)=>pin.setAttribute('aria-current',i===site?'location':'false'))
    const metres=Math.round(Math.hypot(x-stops[site].x,z-stops[site].z))
    sheet.querySelector('.mapStatus').textContent='July '+day+', 1863 · '+(inside?
      'View center '+metres+' m from '+stops[site].name:'View center outside map')
    original={x,z,yaw,index:site,label:status.textContent,day,period:currentPeriod}
    browse(false)
    selecting(false)
    showLayer(photo?2:0)
    sheet.showModal()
  }
}
