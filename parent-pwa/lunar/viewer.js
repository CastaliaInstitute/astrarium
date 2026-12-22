import {equipment} from './locations.js'
import {arrivalAltitude,fastFlight,planTrip,driveSpeed,parking,direction,separation,routeGeometry} from './navigation.js?v=417'
import {elevationSource} from './regolith.js?v=416'
import {grids} from './site-grids.js?v=416'
import {isApollo} from './apollo-trails.js'
import {surfaceScene} from './surface.js?v=417'
import {createLunarRover} from '../models/lunar-rover.js?v=417'
import * as THREE from '../vendor/three.module.js'

// East-positive selenographic coordinates. Luna 9's location is approximate.
const sites = [
  ['Luna 9',1966,7.08,-64.37,'Ocean of Storms','The Soviet lander made the first soft landing on the Moon and sent back panoramas from the surface. Its exact location remains uncertain.'],
  ['Surveyor 1',1966,-2.4745,-43.3398,'Flamsteed crater region','The first US soft landing returned thousands of images to help engineers prepare for Apollo.'],
  ['Luna 13',1966,18.87,-62.05,'Ocean of Storms','At this approximate site, Luna 13 pressed a probe into the soil to test how much weight the surface could support.'],
  ['Surveyor 3',1967,-3.0162,-23.418,'Ocean of Storms','A mechanical scoop dug trenches here. Two years later the Apollo 12 crew walked over to inspect the lander.'],
  ['Surveyor 5',1967,1.4551,23.1943,'Sea of Tranquility','The first chemical analysis performed on lunar soil found a composition similar to basalt on Earth.'],
  ['Surveyor 6',1967,0.4742,-1.4275,'Central Bay','The spacecraft fired its engines, hopped sideways and photographed its original footprints.'],
  ['Surveyor 7',1968,-40.9812,-11.5127,'Tycho highlands','The final Surveyor explored the blanket of debris thrown out when Tycho crater formed.'],
  ['Apollo 11',1969,0.67416,23.47314,'Sea of Tranquility','Neil Armstrong and Buzz Aldrin took the first steps on the Moon while Michael Collins orbited overhead.'],
  ['Apollo 12',1969,-3.0128,-23.4219,'Ocean of Storms','Pete Conrad and Alan Bean walked to Surveyor 3 and brought parts of the robotic lander back to Earth.'],
  ['Luna 16',1970,-0.5137,56.3638,'Sea of Fertility','A drill collected lunar soil for the first robotic sample return from the Moon.'],
  ['Luna 17',1970,38.23764,-35.00163,'Sea of Rains','Lunokhod 1 rolled down a ramp onto the plains, becoming the first remotely controlled rover to travel across the Moon.'],
  ['Apollo 14',1971,-3.64589,-17.47194,'Fra Mauro','Alan Shepard and Edgar Mitchell collected rocks near Cone crater to investigate the impact that formed the Imbrium basin.'],
  ['Apollo 15',1971,26.13239,3.6333,'Hadley–Apennine','David Scott and James Irwin drove the first crewed lunar rover along the edge of Hadley Rille.'],
  ['Luna 20',1972,3.7863,56.6242,'Apollonius highlands','The return capsule carried highland material back to Earth for comparison with the dark plains sampled by Luna 16.'],
  ['Apollo 16',1972,-8.9734,15.5011,'Descartes highlands','John Young and Charles Duke found rocks welded together by impacts where scientists had expected volcanic material.'],
  ['Apollo 17',1972,20.1911,30.7723,'Taurus–Littrow','Geologist Harrison Schmitt spotted orange soil near Shorty crater. The samples he and Gene Cernan collected contained volcanic glass.'],
  ['Luna 21',1973,25.9994,30.4076,'Le Monnier crater','The Lunokhod 2 rover drove across the crater floor and explored a long fracture in the terrain.'],
  ['Luna 23',1974,12.6667,62.1511,'Sea of Crises','A hard landing damaged the sampling equipment. The lander sent signals home but could not return a sample.'],
  ['Luna 24',1976,12.7142,62.2129,'Sea of Crises','Just a few kilometres from Luna 23, a drill recovered a deep core of layered lunar soil.'],
  ['Chang’e 3',2013,44.1214,-19.5117,'Sea of Rains','China’s first lunar lander deployed Yutu, a six-wheeled rover carrying radar to look beneath the surface.'],
  ['Chang’e 4',2019,-45.4562,177.5885,'Von Kármán crater','China made the first soft landing on the far side. The Queqiao relay satellite carried signals between Earth and the lander.'],
  ['Chang’e 5',2020,43.0576,-51.9161,'Near Mons Rümker','The basalt samples returned from this plain revealed that lava still flowed here about two billion years ago.'],
  ['Chandrayaan-3',2023,-69.3741,32.32,'Shiv Shakti Point','India’s Vikram lander deployed the Pragyan rover to investigate the chemistry of the southern highlands.'],
  ['SLIM',2024,-13.316,25.251,'Shioli crater','Japan demonstrated precision navigation using crater images. Despite landing upside down, SLIM later regained power and studied nearby rocks.'],
  ['IM-1 Odysseus',2024,-80.13,1.44,'Near Malapert A','The first commercial soft landing on the Moon ended with the spacecraft tilted on its side. It still transmitted images and science data.'],
  ['Chang’e 6',2024,-41.6385,-153.9852,'Apollo basin','A scoop and drill gathered the first samples ever brought to Earth from the far side of the Moon.'],
  ['Blue Ghost 1',2025,18.5623,61.8103,'Sea of Crises','Firefly’s lander operated through a lunar day and photographed sunset over the volcanic plain.'],
  ['IM-2 Athena',2025,-84.7906,29.1957,'Mons Mouton plateau','Athena came to rest on its side inside a small crater. Limited sunlight cut the mission short after touchdown.']
]
const get = id => document.getElementById(id)
const stage = document.querySelector('main')
const menu = get('missions')
const rad = Math.PI / 180
const scene = new THREE.Scene()
const camera = new THREE.OrthographicCamera(-1,1,1,-1,.1,10)
camera.position.z = 4
const light = new THREE.DirectionalLight(0xfffaf4, 4)
scene.add(light,new THREE.AmbientLight(0xb8d2ff,.055))
let renderer, moon, zoom = 1, lat = 0, lon = 0
const markers = sites.map(([name,year,y,x],index) => {
  get("warpSite").add(new Option(name,index))
  menu.add(new Option(year+'  ·  '+name,index))
  const button = document.createElement('button')
  button.className = name.startsWith('Apollo') ? 'pin crew' : 'pin'
  button.title = name
  button.setAttribute('aria-label',name)
  button.onclick = () => { menu.selectedIndex = index; select() }
  stage.append(button)
  const point = new THREE.Vector3().setFromSphericalCoords(1, (90-y)*rad, (90+x)*rad)
  button.hidden = true
  return {button,point}
})

let rover, inspecting = false, savedView
function toggleRover() {
  if (!rover) {
    rover = createLunarRover()
    rover.scale.setScalar(.255)
    scene.add(rover)
  }
  inspecting = !inspecting
  if (inspecting) {
    savedView = {lat,lon,zoom}
    lat = 14
    lon = 32
    zoom = 1
  } else {
    ({lat,lon,zoom} = savedView)
  }
  get('rover').textContent = inspecting ? 'Moon' : 'Rover'
  document.querySelector('h1').textContent = inspecting ? 'Nautilus' : 'The Moon'
  get('concept').hidden = !inspecting
  draw()
}
get('rover').onclick = () => { pause(); toggleRover() }

function draw() {
  if (!moon) return
  if (driving) return wake()
  const w = stage.clientWidth, h = stage.clientHeight
  const radius = Math.min(w*.46,h*.40)*zoom
  camera.right = w/(2*radius)
  camera.left = -camera.right
  camera.top = h/(2*radius)
  camera.bottom = -camera.top
  camera.updateProjectionMatrix()
  moon.rotation.set(lat*rad,(-90-lon)*rad,0,'XYZ')
  const angle = get('sun').value*rad
  light.position.set(Math.sin(angle),.15,Math.cos(angle))
  moon.visible = !inspecting
  if (rover) {
    rover.visible = inspecting
    rover.rotation.set(lat*rad,-lon*rad,0,'XYZ')
  }
  if (inspecting) light.position.y = 1
  scene.children.find(obj => obj.isAmbientLight).intensity = inspecting ? 1.45 : .055
  renderer.render(scene,camera)
  markers.forEach(({button,point},i) => {
    const p = point.clone().applyQuaternion(moon.quaternion)
    const x = w/2+p.x*radius, y = h/2-p.y*radius
    button.hidden = inspecting || !get('pins').checked || p.z <= 0 || x<0 || x>w || y<0 || y>h-52
    button.style.left = x+'px'
    button.style.top = y+'px'
    button.classList.toggle('active',i===menu.selectedIndex)
  })
}

let surface, driving=false, paused=false, lastTime, elapsed, length, duration, orbit=0
let inspection=null,trip,directionHeld=0,complete=false
const play=get('play')
const formatDistance=metres=>metres<1000 ? Math.round(metres)+' m' : (metres/1000).toFixed(2)+' km'
function leg(from,to) {
  orbit=0
  inspection=null
  const initial=from===null
  const airborne=initial ? arrivalAltitude(stage.clientWidth/stage.clientHeight) : surface.altitude()
  menu.selectedIndex=to
  length=surface.route(from,to)
  trip=fastFlight(planTrip(length,initial,airborne,surface.elevation))
  trip.opening=initial
  duration=trip.total
  elapsed=0
  complete=false
  select(false)
  lastTime=performance.now()
}
function start(from=null,to=menu.selectedIndex) {
  if(!surface) return
  directionHeld=0
  if(inspecting) toggleRover()
  driving=true
  paused=false
  orbit=0
  document.body.classList.add('driving')
  document.querySelector('h1').textContent='Nautilus'
  markers.forEach(({button})=>button.hidden=true)
  play.textContent='Pause'
  leg(from,to)
  wake()
}
function stop() {
  cancelAnimationFrame(frame)
  document.body.classList.remove('inspecting')
  inspection=null
  driving=false
  directionHeld=0
  document.body.classList.remove('driving')
  document.querySelector('h1').textContent='The Moon'
  play.textContent='Fly & drive'
}
function pause() {
  if(!driving) return
  paused=true
  play.textContent='Resume'
}
let frame
function tick(now) {
  if(!driving) return
  // Keep shader compilation and slow first paints from skipping the lunar disk.
  const dt=Math.min(elapsed<4 && trip.opening ? .2 : Infinity,Math.max(0,(now-lastTime)/1000))
  lastTime=now
  if(directionHeld) elapsed=THREE.MathUtils.clamp(elapsed+dt*directionHeld,trip.duration,duration)
  else if(!paused) elapsed+=dt
  const {distance,flight}=trip.sample(elapsed)
  const remaining=Math.max(0,length-distance)
  const [y,x,air,grains]=surface.draw(renderer,stage.clientWidth,stage.clientHeight,distance,orbit,flight,dt,inspection)
  if(get('navigationDrawer').open) drawMap(y,x)
  get('jump').disabled=Boolean(flight)||air>0
  const arrived=elapsed>=duration
  document.body.classList.toggle('inspecting',Boolean(inspection))
  get('detailZoom').hidden=!inspection
  get('inspect').hidden=!arrived
  get('nearby').disabled=!arrived
  get('boots').hidden=!arrived || !isApollo(sites[menu.selectedIndex][0])
  get('boots').textContent=inspection?.boots?'Lander':'Bootprints'
  get('inspect').textContent=inspection?'Return to Nautilus':'Inspect lander'
  get('closeup').disabled=!arrived
  get('closeup').textContent=inspection?'Return to Nautilus':'Inspect at landing site'
  const destination=sites[menu.selectedIndex][0]
  const phase=inspection?.boots?'Crew trail':inspection?'Inspecting':flight ? flight.phase :
    air>.12 ? 'Airborne' : arrived ? 'On site' : 'Driving'
  get('phase').textContent=phase+' · '+destination+(flight?' · '+Math.round(flight.rate)+'×':'')
  const eta=Math.max(0,Math.ceil(duration-elapsed))
  const clock=eta>=60 ? Math.floor(eta/60)+'m '+eta%60+'s' : eta+'s'
  get('telemetry').textContent=inspection?'Drag to orbit · Scroll or use + / − to zoom':flight ?
    formatDistance(flight.height)+' up · '+(flight.height>160000?'':formatDistance(remaining)+' to site · ')+clock :
    air>.12 ? air.toFixed(2)+' m clearance · lunar gravity' :
    formatDistance(remaining)+' to site · '+(arrived?'Parked':(paused&&!directionHeld?'Paused':driveSpeed+' m/s'))
  get('track').value=trip.end>0?distance/trip.end:1
  get('position').textContent=y.toFixed(5)+'° / '+x.toFixed(5)+'°'
  get('backward').disabled=get('forward').disabled=Boolean(flight)
  if(elapsed>=duration+8 && !paused) {
    if(menu.selectedIndex===sites.length-1) {
      complete=true
      pause()
      play.textContent='Replay'
    } else leg(surface.position(),menu.selectedIndex+1)
  }
  if(!paused || directionHeld || air>0 || grains>0) frame=requestAnimationFrame(tick)
}
function wake() {
  cancelAnimationFrame(frame)
  lastTime=performance.now()
  frame=requestAnimationFrame(tick)
}
play.onclick=()=>{
  inspection=null
  if(!driving || complete) {closePanels();return start(null,complete?0:menu.selectedIndex)}
  if(!paused) return pause()
  play.textContent='Pause'
  paused=false
  wake()
}
function hold(sign) {
  if(!driving || get('forward').disabled) return
  inspection=null
  if(sign===1 && elapsed>=duration && menu.selectedIndex+1<sites.length) {
    leg(surface.position(),menu.selectedIndex+1)
    if(trip.duration>0){
      paused=false
      play.textContent='Pause'
      wake()
      return
    }
  }
  pause()
  complete=false
  directionHeld=sign
  wake()
}
function release() { directionHeld=0 }
for(const [id,sign] of [['backward',-1],['forward',1]]) {
  const button=get(id)
  button.onpointerdown=e=>{button.setPointerCapture(e.pointerId);hold(sign)}
  button.onlostpointercapture=release
}
window.addEventListener('keydown',e=>{
  if(!driving || e.target.matches('select,input') || !['ArrowUp','ArrowDown'].includes(e.key)) return
  e.preventDefault()
  renderer.domElement.focus({preventScroll:true})
  if(!e.repeat) hold(e.key==='ArrowUp'?1:-1)
})
window.addEventListener('keyup',e=>{if(['ArrowUp','ArrowDown'].includes(e.key)) release()})
window.addEventListener('blur',release)
function step(direction) {
  const i=menu.selectedIndex
  const next=(i+direction+sites.length)%sites.length
  if(driving) return start(surface.position(),next)
  menu.selectedIndex=next
  select()
}
get('prev').onclick = () => step(-1)
get('next').onclick = () => step(1)
function select(center=true) {
  get('progress').textContent = 'Landing '+(menu.selectedIndex+1)+' / '+sites.length
  if (center && driving) stop()
  const [,,y,x,place,story] = sites[menu.selectedIndex]
  get('vehicle').textContent=driving ? surface.description() : sites[menu.selectedIndex][0]
  const grid=grids[sites[menu.selectedIndex][0]]
  get('survey').textContent='Landing site · '+grid[4].toLocaleString()+' m relative to the lunar mean radius · '+(grid[3]===512?'SLDEM2015 · 62.5 m grid':'LOLA · 125 m grid')
  get('evaNote').hidden=!isApollo(sites[menu.selectedIndex][0])
  const target=sites[menu.selectedIndex]
  const close=sites.map((site,i)=>({site,i,d:separation(direction(target),direction(site))}))
    .filter(entry=>entry.i!==menu.selectedIndex && entry.d<2400).sort((a,b)=>a.d-b.d)[0]
  get('nearby').hidden=!close
  if(close) {
    get('nearby').textContent=close.site[0]+' · '+formatDistance(close.d)+' between sites'
    get('nearby').onclick=()=>{closePanels();start(driving?surface.position():routeGeometry(direction(target),close.site).point(parking),close.i)}
  }
  get('equipment').textContent=Object.entries(equipment[target[0]]||{}).map(([key,coord])=>
    key+' · '+formatDistance(separation(direction(target),direction([0,0,...coord])))+' from lander').join(' / ')
  get('place').textContent = place
  get('story').textContent = story
  get('coords').textContent = (['Luna 9','Luna 13'].includes(sites[menu.selectedIndex][0])?'Approximate · ':'')+Math.abs(y)+'°'+(y<0?'S':'N')+'  '+Math.abs(x)+'°'+(x<0?'W':'E')
  if (center) {
    if (inspecting) toggleRover()
    lat = y
    lon = x
    zoom = 2.4
  }
  if(!driving) {get('nearby').disabled=false;draw();drawMap(y,x)}
}
menu.selectedIndex = 0
select(false)
menu.onchange = () => driving ? start(surface.position(),menu.selectedIndex) : select()
get('focus').onclick = get('globe').onclick = () => select()
get('sun').oninput = get('pins').onchange = draw
function overview(longitude) {
  pause()
  if (inspecting) toggleRover()
  lat = 0
  lon = longitude
  zoom = 1
  draw()
}
get('near').onclick = () => overview(0)
get('far').onclick = () => overview(180)
function scale(factor) {
  pause()
  zoom = THREE.MathUtils.clamp(zoom*factor,.75,10)
  draw()
}
get('plus').onclick = () => scale(1.4)
get('minus').onclick = () => scale(1/1.4)

const panels=[...document.querySelectorAll('.ship-display')]
function closePanels() { for(const panel of panels) panel.open=false }
for(const panel of panels) panel.addEventListener('toggle',()=>{
  if(panel.open && panel.id==='navigationDrawer' && driving) wake()
  if(panel.open) for(const other of panels) if(other!==panel) other.open=false
})
stage.addEventListener('pointerdown',closePanels)
document.addEventListener('keydown',e=>{if(e.key==='Escape') closePanels()})
const full=get('full')
if(!document.fullscreenEnabled) full.hidden=true
full.onclick=async()=>{
  if(document.fullscreenElement) await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
}
document.addEventListener('fullscreenchange',()=>full.textContent=document.fullscreenElement?'Exit full screen':'Full screen')
document.addEventListener('visibilitychange',()=>{
  if(!driving) return
  if(document.hidden){release();pause();cancelAnimationFrame(frame)}
  else wake()
})
get('replay').onclick=()=>{start();closePanels()}
get('warpNow').onclick=()=>{
  if(!surface) return
  const i=get('warpSite').selectedIndex
  start(null,i)
  elapsed=duration
  surface.reset(-parking)
  pause()
  closePanels()
}
function jump(){
  if(inspection || !driving || get('jump').disabled || !surface.jump()) return
  wake()
}
get('jump').onclick=jump
get('inspect').onclick=get('closeup').onclick=()=>{
  if(!driving || elapsed<duration) return
  pause()
  inspection=inspection ? null : {yaw:-.55,elevation:.36,zoom:1.04}
  get('detailZoom').hidden=!inspection
  closePanels()
  wake()
}
get('boots').onclick=()=>{
  pause()
  inspection=inspection?.boots ? {yaw:-.55,elevation:.36,zoom:1.04} :
    {boots:true,yaw:-.34,elevation:1.01,zoom:1.09}
  closePanels()
  wake()
}
function detailZoom(factor){
  if(!inspection) return
  inspection.zoom=THREE.MathUtils.clamp(inspection.zoom*factor,.7,2.4)
  wake()
}
get('detailIn').onclick=()=>detailZoom(1.2)
get('detailOut').onclick=()=>detailZoom(1/1.2)
window.addEventListener('keydown',e=>{
  if(e.key==='Escape' && inspection) get('inspect').click()
})
window.addEventListener('keydown',e=>{
  if(e.code!=='Space'||!driving||e.target.matches('select,input,summary')) return
  if(e.target.matches('button') && !['forward','backward','jump'].includes(e.target.id) && e.target.matches(':focus-visible')) return
  e.preventDefault()
  if(!e.repeat) jump()
})
let chartBase
function drawMap(y,x) {
  const canvas=get('chart')
  if(!moon) return
  if(!chartBase) {
    chartBase=document.createElement('canvas')
    chartBase.width=512
    chartBase.height=256
    const c=chartBase.getContext('2d')
    c.drawImage(moon.material.map.image,0,0,512,256)
    c.fillStyle='#07111b66'
    c.fillRect(0,0,512,256)
    c.fillStyle='#b7e6ff'
    for(const [,,lat,lon] of sites) c.fillRect(255+lon*512/360,127-lat*256/180,3,3)
  }
  const ctx=canvas.getContext('2d')
  ctx.drawImage(chartBase,0,0)
  const [,,a,b]=sites[menu.selectedIndex]
  ctx.strokeStyle='#ffcd67'
  ctx.lineWidth=2
  ctx.beginPath()
  ctx.arc(256+b*512/360,128-a*256/180,7,0,2*Math.PI)
  ctx.stroke()
  ctx.fillStyle='#7affee'
  ctx.beginPath()
  ctx.arc(256+x*512/360,128-y*256/180,4,0,2*Math.PI)
  ctx.fill()
}

async function init() {
  const mobile=navigator.maxTouchPoints>0 || matchMedia('(pointer:coarse)').matches
  try {
    renderer=new THREE.WebGLRenderer({antialias:!mobile,alpha:true})
  } catch {
    throw Error('WebGL 2 could not start on this device.')
  }
  const compact=mobile || renderer.capabilities.maxTextureSize<8192
  renderer.domElement.addEventListener('webglcontextlost',event=>{
    event.preventDefault()
    pause()
    showFailure(Error('Graphics memory or the WebGL connection was lost.'))
  })
  const canvas = renderer.domElement
  canvas.tabIndex=-1
  stage.prepend(canvas)
  renderer.setPixelRatio(Math.min(devicePixelRatio,compact?1.5:2))
  new ResizeObserver(() => {
    renderer.setSize(stage.clientWidth,stage.clientHeight)
    draw()
  }).observe(stage)
  let drag
  canvas.onpointerdown = e => {
    if(!driving) pause()
    canvas.setPointerCapture(e.pointerId)
    drag = e
  }
  canvas.onpointermove = e => {
    if (!drag || drag.pointerId !== e.pointerId) return
    if(inspection){
      inspection.yaw-=(e.clientX-drag.clientX)*.01
      inspection.elevation=THREE.MathUtils.clamp(inspection.elevation+(e.clientY-drag.clientY)*.008,.12,1.5)
      drag=e
      wake()
      return
    }
    if(driving) { if(elapsed>=trip.duration) orbit+=(e.clientX-drag.clientX)*.009; drag=e; wake(); return }
    const speed = 145/(zoom*Math.min(stage.clientHeight,stage.clientWidth))
    lon -= (e.clientX-drag.clientX)*speed
    lat = THREE.MathUtils.clamp(lat+(e.clientY-drag.clientY)*speed,-90,90)
    drag = e
    draw()
  }
  canvas.onlostpointercapture = () => { drag = null }
  canvas.onwheel = e => {
    if(inspection) {e.preventDefault();detailZoom(Math.exp(-e.deltaY*.0015));return}
    if(driving) return
    e.preventDefault()
    scale(Math.exp(-e.deltaY*.0015))
  }
  const loader = new THREE.TextureLoader()
  const soilLayer=loader.loadAsync(new URL('soil.png',import.meta.url).href).catch(()=>{
    // Keep the ride available when upgrading from an older offline cache.
    const neutral=new THREE.DataTexture(new Uint8Array([128,128,140,255]),1,1)
    neutral.needsUpdate=true
    return neutral
  })
  async function surveyData(){
    for(let attempt=0;attempt<2;attempt++){
      try{
        const url=new URL('sites.i16?v=416',import.meta.url)
        if(attempt) url.searchParams.set('retry',Date.now())
        const response=await fetch(url,{cache:attempt?'reload':'default'})
        if(!response.ok) throw Error('HTTP '+response.status)
        const samples=new Int16Array(await response.arrayBuffer())
        let expected=0
        for(const [name,,lat,lon] of sites){
          const [y,x,base,n,height]=grids[name]
          expected+=n*n
          if(y!==lat || x!==lon || samples[base+(n*n+n)/2]!==height) throw Error('Invalid grid '+name)
        }
        if(samples.length!==expected) throw Error('Incomplete survey')
        return samples
      }catch(error){
        if(attempt) throw Error('The landing-site survey could not be loaded. Check your connection and retry.')
      }
    }
  }
  async function texture(file,small=compact){
    const name=small?'half-'+file:file
    try{return await loader.loadAsync(new URL(name,import.meta.url).href)}
    catch{
      if(!small) return texture(file,true)
      try{return await loader.loadAsync(new URL(name+'?retry='+Date.now(),import.meta.url).href)}
      catch{throw Error('The lunar map '+name+' could not be loaded.')}
    }
  }
  async function reliefData(){
    const samples=await surveyData()
    for(const small of renderer.capabilities.maxTextureSize<5760?[true]:[false,true]){
      const source=await texture('global-lola.png',small)
      try{
        const survey=elevationSource(source.image,samples)
        // One byte per elevation instead of an RGBA texture and mip chain.
        const {global,width,rows:height}=survey
        const pixels=new Uint8Array(width*height)
        for(let y=0;y<height;y++){
          const row=y*(width+1)
          pixels.set(global.subarray(row,row+width),(height-1-y)*width)
        }
        const displacementMap=new THREE.DataTexture(pixels,width,height,THREE.RedFormat)
        displacementMap.magFilter=displacementMap.minFilter=THREE.LinearFilter
        displacementMap.needsUpdate=true
        return {survey,displacementMap}
      }catch(error){
        if(small) throw Error('There was not enough graphics memory to read the elevation map.')
      }finally{source.dispose()}
    }
  }
  const [{survey,displacementMap},map,normalMap,soil]=await Promise.all([
    reliefData(),texture('moon.jpg'),texture('slopes.webp'),soilLayer])
  soil.flipY=false
  soil.wrapS=soil.wrapT=THREE.RepeatWrapping
  soil.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
  map.colorSpace = THREE.SRGBColorSpace
  const relief = 22/1737.4
  moon = new THREE.Mesh(new THREE.SphereGeometry(1,compact?360:720,compact?180:360),
    new THREE.MeshStandardMaterial({map,normalMap,displacementMap,
      displacementScale:relief, displacementBias:-relief/2,roughness:1}))
  scene.add(moon)
  surface=surfaceScene({map,normalMap,displacementMap,soil,survey},sites,label=>{
    if(!driving) return
    get('vehicle').textContent=label
    if(paused) wake()
  })
  draw()
  get('status').hidden = true
  drawMap(0,0)
  play.disabled = false
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !location.search.includes('manual')) play.click()
  else get('flightDrawer').open=true
}
function showFailure(error){
  console.error(error)
  const status=get('status')
  status.hidden=false
  status.textContent=(error.message||'The lunar simulator could not start.')+' '
  const retry=document.createElement('button')
  retry.textContent='Retry'
  retry.style.pointerEvents='auto'
  retry.onclick=()=>location.reload()
  status.append(retry)
}
init().catch(showFailure)
