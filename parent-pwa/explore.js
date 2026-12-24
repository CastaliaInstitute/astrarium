import { coastStops, loadCoasts } from './earth-coasts.js'
import { coastMaterial } from './coast-globe.js'
import { createRealityHud } from './saucer-reality.js?v=explore1'
import { meteorDimension } from './meteor-dimension.js'
import { summitDepth, offsets, seaDrop } from './models/landmarks/great-meteor.js'
import { insulaChart } from './fae-chart.js'
import * as T from './vendor/three.module.js'
import { GLTFLoader } from './vendor/GLTFLoader.js'
import { DRACOLoader } from './vendor/DRACOLoader.js'
import { faeSites } from './saucer-landmark-catalog.js?v=364'
import { equipment } from './lunar/locations.js'

const $ = selector => document.querySelector(selector)
const canvas = $('#view'), input = $('input'), results = $('#results')
const hud=createRealityHud($('#world'))
const recent=new Set()
const drawers=[...document.querySelectorAll('details')]
function closeDrawers(except){
  for(const drawer of drawers) if(drawer!==except) drawer.open=false
}
for(const drawer of drawers) drawer.ontoggle=()=>{
  if(drawer.open){closeDrawers(drawer);results.replaceChildren()}
}
$('#recenter').onclick=()=>visit(selected)
const renderer = new T.WebGLRenderer({canvas, antialias:true})
const scene = new T.Scene(), camera = new T.PerspectiveCamera(48,1,.001,1500)
const V = T.Vector3, rad = Math.PI/180
const unit = (lat,lon) => new V().setFromSphericalCoords(1,(90-lat)*rad,lon*rad)
const entries = [], bodies = [], textures = new T.TextureLoader()
const gold = '#ffc064', mint = '#58ffcf', ice = '#add2ff'
const normalize = s => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
function register(item) {
  item.key = normalize([item.name,item.kind,item.info,item.tags].join(' '))
  entries.push(item)
  return item
}
function warn(name) {
  $('#warning').append(name+' unavailable. ')
}
function world(name,x,y,r,file,info) {
  const pos = new V(x,y,0)
  const body = register({name,pos,r,kind:'Solar system',color:ice,info})
  bodies.push(body)
  const map = textures.load(file,draw,undefined,()=>warn(name+' imagery'))
  map.colorSpace = T.SRGBColorSpace
  const mesh = new T.Mesh(new T.SphereGeometry(r,128,80),new T.MeshStandardMaterial({map}))
  mesh.rotation.y = -Math.PI/2
  mesh.position.copy(pos)
  scene.add(mesh)
  body.mesh=mesh
  return body
}
scene.add(new T.AmbientLight(0xffffff,1.55))
const light = new T.DirectionalLight(0xfff4e8,2.25)
light.position.set(-4,5,4)
scene.add(light)
const earth = world('Earth',0,0,1,'sky/planets/earth-blue-marble.jpg','Amber points mark UNESCO World Heritage sites. Violet points mark Fae islands. Mint points mark fossil collections, including dinosaurs.')
const moon = world('Moon',1.64,.45,.273,'lunar/half-moon.jpg','Explore Apollo, Luna and Chang’e equipment on the lunar surface.')
for(const [i,name] of ['Mercury','Venus','Mars','Jupiter','Saturn','Uranus','Neptune'].entries()){
  world(name,(i-2.5)*7,Math.sin(i*3)*6,[.38,.95,.53,2,1.7,1.2,1.15][i],
    'sky/planets/'+name.toLowerCase()+'.jpg','Planetary imagery from NASA / JPL.')
}

function points(list,color,size) {
  const geometry = new T.BufferGeometry().setFromPoints(list.map(e=>e.pos))
  scene.add(new T.Points(geometry,new T.PointsMaterial({color,size,sizeAttenuation:false})))
  draw()
}
function sites(body,kind,color,rows) {
  const list = []
  for(const {name,coords,info,tags,model,site} of rows){
    if(!coords?.every(Number.isFinite) || coords.length!==2) continue
    const normal = unit(...coords)
    const pos = body.pos.clone().addScaledVector(normal,body.r*1.0001)
    list.push(register({body,name,normal,pos,kind,color,tags,model,site,
      info:info+' · '+coords.map(n=>n.toFixed(3)+'°').join(', ')}))
  }
  points(list,color,rows[0]?.site?10:body===moon?5:2)
}
async function load(file,label,add){
  try{
    const response = await fetch(file)
    if(!response.ok) throw Error(response.status)
    add(await response.json())
    if(document.activeElement===input) search()
  }catch(error){console.error(error);warn(label)}
}

// Camera radius is measured from the body's centre. A flight first pulls
// clear of both surfaces so travelling to the far side never cuts through it.
const center = new V(), orbit = new T.Spherical(4,1.25,.22)
let focus = earth, selected = earth, flight, frame
function draw(){ if(!frame) frame=requestAnimationFrame(render) }
function fit(){return 1/Math.sin(Math.atan(.35*Math.min(camera.aspect,1)))}
const models=new Map()
const loader=new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('./vendor/draco/'))
const exhibit=new T.Group()
scene.add(exhibit)
async function illustrate(item){
  exhibit.clear()
  if(!item.model) return
  const file='./dinosaurs/'+item.model+'-reconstruction.glb'
  if(!models.has(file)) models.set(file,loader.loadAsync(file))
  try{
    const {scene:model}=await models.get(file)
    if(selected!==item) return
    const bounds=new T.Box3().setFromObject(model)
    const size=bounds.getSize(new V())
    const holder=new T.Group()
    holder.add(model)
    holder.position.sub(bounds.getCenter(new V()))
    exhibit.add(holder)
    exhibit.scale.setScalar(.043*Math.min(1,camera.aspect)/size.length())
    exhibit.position.copy(item.pos).addScaledVector(item.normal,.023)
    exhibit.lookAt(item.pos.clone().add(item.normal))
    exhibit.rotateY(.95)
    draw()
  }catch(error){models.delete(file);warn('Reconstruction')}
}
function visit(item,instant=false){
  closeDrawers()
  recent.delete(item)
  recent.add(item)
  if(recent.size>8) recent.delete(recent.values().next().value)
  $('#recent').replaceChildren(...Array.from(recent).reverse().map(destination=>{
    const button=document.createElement('button')
    button.textContent=destination.name
    button.onclick=()=>visit(destination)
    return button
  }))
  if(!instant) $('#readout span').textContent=item.info.slice(0,100)+(item.info.length>100?'…':'')
  selected=item
  illustrate(item)
  focus=item.body || item
  const r=focus.r
  // The summit marker is north of the contour's centre. Leave room for the HUD.
  const island=item.site?.id==='atlantis'
  const direction=island ? unit(item.site.latitude-.1,item.site.longitude) : item.normal || unit(17,12)
  const end=new T.Spherical().setFromVector3(direction)
  end.radius=r*(island ? 1+Math.max(innerWidth<960 ? .033 : .020,.014/camera.aspect) : item.body?1.105:fit())
  end.theta=orbit.theta+Math.atan2(Math.sin(end.theta-orbit.theta),Math.cos(end.theta-orbit.theta))
  const travel=center.distanceTo(focus.pos)
  flight={start:performance.now(),from:center.clone(),before:orbit.clone(),end,
    lift:travel>.001?Math.max(orbit.radius,end.radius,travel*.75,4):0}
  if(instant){center.copy(focus.pos);orbit.copy(end);flight=null}
  $('#kind').textContent=item.kind.toUpperCase()
  $('#kind').style.color=item.color
  $('h1').textContent=item.name
  $('#details').textContent=item.info+(item.model?" · Illustrative reconstruction":"")
  dimension.control.hidden=focus!==earth
  if(island && !new URLSearchParams(location.search).has('dimension')) dimension.select('fae')
  const inspect=$('#inspect')
  inspect.hidden=!item.site
  if(item.site) inspect.href=item.site.visit
  if(focus===earth) showDimension()
  input.value=''
  input.blur()
  results.replaceChildren()
  draw()
}
function animate(now){
  const {start,from,before,end,lift}=flight
  const t=T.MathUtils.clamp((now-start)/1250,0,1)
  const ease=x=>T.MathUtils.smoothstep(x,0,1)
  const u=lift?ease((t-.25)*2):ease(t)
  center.lerpVectors(from,focus.pos,u)
  for(const k of ['theta','phi','radius']) orbit[k]=T.MathUtils.lerp(before[k],end[k],u)
  if(lift) orbit.radius=t<.5?T.MathUtils.lerp(before.radius,lift,ease(t*4)):
    T.MathUtils.lerp(lift,end.radius,ease((t-.75)*4))
  if(t===1) flight=null
  else draw()
}
const screen=new V(), delta=new V()
function render(now){
  frame=null
  if(flight) animate(now)
  camera.position.setFromSpherical(orbit).add(center)
  camera.lookAt(center)
  const longitude=T.MathUtils.euclideanModulo(orbit.theta/rad+180,360)-180
  if(focus===earth && selected.site?.id!=='atlantis'){
    const lat=90-orbit.phi/rad
    $('#meteorVisit').href='./saucer-world.html?camera=follow&msl=14000&fromLat='+lat.toFixed(5)+'&fromLon='+longitude.toFixed(5)+'&dimension='+dimension.mode
  }
  hud.instruments({
    heading:longitude*rad,phase:flight?'Warp travel':selected.kind,
    navigation:selected.site?.id==='atlantis' && !dimension.fae ? 'Great Meteor Seamount' : selected.name,orbit:{latitude:90-orbit.phi/rad,longitude,zoom:fit()*focus.r/orbit.radius}
  })
  renderer.render(scene,camera)
  const labels=$('#labels')
  labels.replaceChildren()
  const occupied=[]
  function project(item){
    item.visible=false
    if(item===selected.body && selected.site && orbit.radius<1.1) return
    if(item.normal && delta.subVectors(camera.position,item.pos).dot(item.normal)<=0) return
    screen.copy(item.pos).project(camera)
    if(Math.abs(screen.x)>1 || Math.abs(screen.y)>1 || Math.abs(screen.z)>1) return
    if(!item.body){
      const length=delta.subVectors(item.pos,camera.position).length()
      const ray=new T.Ray(camera.position,delta.normalize())
      if(bodies.some(b=>b!==item && camera.position.distanceTo(b.pos)<length &&
        ray.distanceSqToPoint(b.pos)<b.r*b.r)) return
    }
    item.x=(screen.x+1)*innerWidth/2
    item.y=(1-screen.y)*innerHeight/2
    item.visible=true
    if(item.body && item!==selected && orbit.radius>item.body.r*1.45) return
    if(selected.model && selected.visible && item!==selected && Math.abs(item.x-selected.x)<175 && Math.abs(item.y-selected.y)<135) return
    if(occupied.length>=12 || occupied.some(p=>Math.abs(item.x-p.x)<150 && Math.abs(item.y-p.y)<27)) return
    const label=document.createElement('span')
    label.style.cssText='left:'+(item.x+6)+'px;top:'+(item.y+(item.model && item===selected?60:-10))+'px;color:'+item.color
    label.textContent=(item===selected?'◉ ':'')+(item.site?.id==='atlantis' && !dimension.fae ? 'Great Meteor Seamount' : item.name.slice(0,36))
    label.style.maxWidth=Math.min(230,innerWidth-item.x-14)+'px'
    if(item.x>innerWidth*.65){
      label.style.left=(item.x-6)+'px'
      label.style.transform='translateX(-100%)'
      label.style.maxWidth=Math.min(230,item.x-14)+'px'
    }
    labels.append(label)
    occupied.push(item)
  }
  project(selected)
  for(const item of entries) if(item!==selected) project(item)
}
function resize(){
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth,innerHeight)
  draw()
}
window.addEventListener('resize',resize)
resize()
const dimension=meteorDimension(showDimension)
const todayMaterial=earth.mesh.material
let prehistoric,loading
function updateEarth(){
  if(dimension.mode==='reality'){
    earth.mesh.material=todayMaterial
  }else if(prehistoric){
    earth.mesh.material=prehistoric
  }else if(!loading){
    $('#warning').textContent='Loading NOAA coastlines…'
    loading=loadCoasts().then(grid=>{
      prehistoric=coastMaterial(grid,renderer.capabilities.maxTextureSize)
      $('#warning').textContent=''
      updateEarth()
      draw()
    }).catch(()=>{
      loading=undefined
      dimension.select('reality')
      $('#warning').textContent='NOAA coastlines unavailable. Showing today.'
    })
  }
}
const charts=new Map()
function changeChart(){
  if(!charts.has(dimension.mode)){
    const chart=insulaChart(dimension.mode)
    charts.set(dimension.mode,chart)
    scene.add(chart)
  }
  for(const [mode,chart] of charts) chart.visible=mode===dimension.mode
}
changeChart()
function showDimension(){
  const {mode,fae}=dimension
  changeChart()
  updateEarth()
  draw()
  const island=selected.site?.id==='atlantis'
  $('#meteorVisit').textContent=island ? 'Explore ↗' : 'Fly here ↗'
  $('#coastStops').value=selected.coast||''
  if(!island){
    $('#readout span').textContent=mode==='reality' ? 'Today · Choose 9600 BCE to reveal exposed shelves' :
      '9600 BCE · Sea level −55 m · Gold shows exposed seabed'
    if(selected===earth || selected.coast){
      $('#kind').textContent=mode==='reality' ? 'EARTH · TODAY' : 'EARTH · c. 9600 BCE'
      $('#details').textContent=mode==='reality' ? selected.info :
        'NOAA ETOPO 2022 · Modern relief sampled every 3 arcminutes with sea level lowered by 55 m. Ice cover, sediment and regional land movement are not reconstructed.'
    }
    return
  }
  $('h1').textContent=fae ? selected.name : 'Great Meteor Seamount'
  $('#kind').textContent=fae ? 'EARTH · FAE · c. 9600 BCE' : mode==='past' ? 'EARTH · REALITY · c. 9600 BCE' : 'EARTH · REALITY · TODAY'
  $('#kind').style.color=fae ? selected.color : mint
  const sea=mode==='past' ? `With sea level about ${seaDrop} m lower, the` : 'The'
  $('#details').textContent=fae ? selected.info :
    `${sea} seabed is ${summitDepth(mode)} m deep at 30° N, 28.5° W. Gold marks the ${offsets.fae-offsets[mode]} m contour that becomes Atlantis’s coast in Fae. NOAA ETOPO 2022.`
  $('#readout span').textContent=$('#details').textContent
  $('#inspect').href=selected.site.visit+'&dimension='+mode
  $('#meteorVisit').href=$('#inspect').href
  $('#readout span').textContent=fae ? 'Insula Atlantis · Sea level −55 m · Fae uplift +400 m' :
    `Great Meteor · ${summitDepth(mode)} m deep · Sea level ${mode==='past'?'−55 m':'today'}`
  draw()
}
sites(earth,'Earth · Fae · Fantasy','#dfadff',faeSites.map(site=>({
  site,name:site.name,coords:[site.latitude,site.longitude],info:site.info,tags:'fæ faerie'
})))
for(const [coast,name,lat,lon] of coastStops){
  const normal=unit(lat,lon)
  register({coast,name,kind:'Earth · Coastlines',tags:'shelf sea level 9600 BCE',color:gold,
    body:earth,normal,pos:normal.clone().multiplyScalar(1.0001),
    info:'Compare present and prehistoric shorelines near '+lat+'°, '+lon+'°.'})
  $('#coastStops').add(new Option(name,coast))
}
$('#coastStops').onchange=event=>{
  const item=entries.find(e=>e.coast===event.target.value)
  if(item) visit(item)
}
const requestedSite=new URLSearchParams(location.search).get('site')
visit(requestedSite==='moon' ? moon : entries.find(item=>item.site?.id===requestedSite || item.coast===requestedSite) || earth,true)
sites(moon,'Moon · equipment',gold,Object.entries(equipment).flatMap(([mission,parts])=>
  Object.entries(parts).map(([part,coords])=>({name:mission+' '+part,coords,info:'Lunar surface hardware'}))))
load('heritage/catalog.json','UNESCO',rows=>sites(earth,'UNESCO World Heritage',gold,
  rows.map(s=>({name:s.name,coords:s.location,info:[s.countries.join(', '),s.category,s.year,s.criteria].join(' · ')}))))
load('heritage/national-parks.json','Parks',rows=>sites(earth,'National Parks & Monuments',gold,
  rows.map(s=>({name:s.name,coords:s.location,
    info:[s.designation,'Established '+s.year,s.feature].filter(Boolean).join(' · ')}))))
load('dinosaurs/collections.json','Fossils',data=>sites(earth,'Fossil collection',mint,
  data.collections.map(c=>{
    const taxa=[...new Set(c.occurrences.map(o=>o.taxon))]
    const genus=taxa[0].split(' ')[0].toLowerCase()
    const model=genus==='tyrannosaurus'?'tyrannosaurus-rex':
      ['diplodocus','ichthyosaurus','mosasaurus','plesiosaurus','spinosaurus','stegosaurus','velociraptor'].includes(genus)?genus:null
    return {model,name:taxa[0]+' · '+c.name,coords:[c.lat,c.lon],tags:c.occurrences.map(o=>o.group).join(' '),
      info:[c.country,c.earlyInterval,taxa.join(', '),'Paleobiology Database (CC BY 4.0)'].filter(Boolean).join(' · ')}
  })))
load('named-stars.json','Stars',({stars})=>{
  const list=stars.filter(s=>s.distanceLy>0).map(s=>register({name:s.name,kind:'Star',color:ice,r:.2,
    pos:unit(s.dec,s.ra).multiplyScalar(35+25*Math.log10(s.distanceLy)),
    info:s.distanceLy.toLocaleString(undefined,{maximumFractionDigits:2})+' light-years from Earth'}))
  const sphere=new T.SphereGeometry(.09,32,20)
  const glow=new T.MeshBasicMaterial({color:0xfff2ce})
  for(const star of list){
    const mesh=new T.Mesh(sphere,glow)
    mesh.position.copy(star.pos)
    scene.add(mesh)
  }
  points(list,ice,6)
})

fetch('sky/gaia-dr3-bright.f32').then(r=>r.arrayBuffer()).then(buffer=>{
  const data=new Float32Array(buffer), sky=[]
  for(let i=0;i<data.length;i+=5){
    sky.push({pos:unit(data[i+1]/rad,data[i]/rad).multiplyScalar(650)})
  }
  points(sky,0x788bad,1)
}).catch(()=>warn('Gaia sky'))

function search(){
  closeDrawers()
  const q=normalize(input.value.trim()).replace(/^dinosaurs$/, 'dinosaur')
  const hits=q==='unesco' ? entries.filter(e=>e.kind==='UNESCO World Heritage') :
    q==='dinosaur' ? entries.filter(e=>e.kind==='Fossil collection' && e.tags.includes('dinosaur')) :
    ['fae','fæ','faerie'].includes(q) ? entries.filter(e=>e.site) : q?entries.filter(e=>e.key.includes(q)).sort((a,b)=>a.key.indexOf(q)-b.key.indexOf(q)):
    ['Earth','Moon','Insula Atlantis','Saurian Safari','Tyrannosaurus rex','Machu Picchu','Apollo 11','Sirius','Jupiter'].map(n=>entries.find(e=>e.name.includes(n))).filter(Boolean)
  results.replaceChildren()
  for(const item of hits.slice(0,40)){
    const button=document.createElement('button')
    const caption=document.createElement('small')
    caption.textContent=item.kind
    caption.style.color=item.color
    button.append(caption,item.name)
    button.onclick=()=>visit(item)
    results.append(button)
  }
  if(!hits.length) results.textContent='No matches'
}
input.onfocus=input.oninput=search
const initialQuery=new URLSearchParams(location.search).get('q')
if(initialQuery){
  input.value=initialQuery
  input.focus()
}
input.onkeydown=e=>{
  if(e.key==='Enter') results.querySelector('button')?.click()
  if(e.key==='Escape'){results.replaceChildren();input.blur()}
}
function zoom(factor){
  if(flight) return
  orbit.radius=focus.r+T.MathUtils.clamp((orbit.radius-focus.r)*factor,Math.max((focus===earth ? .004 : .045)*focus.r,focus.kind==="Star" ? .1 : 0),380)
  draw()
}
const [plus,minus,home]=document.querySelectorAll('nav button')
plus.onclick=()=>zoom(.65)
minus.onclick=()=>zoom(1/.65)
home.onclick=()=>visit(earth)
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.002))}
const fingers=new Map()
let tap
const distance=()=>[...fingers.values()][0].distanceTo([...fingers.values()][1])
canvas.onpointerdown=e=>{
  results.replaceChildren()
  closeDrawers()
  canvas.setPointerCapture(e.pointerId)
  const p=new T.Vector2(e.clientX,e.clientY)
  fingers.set(e.pointerId,p)
  tap=fingers.size===1?p.clone():null
}
canvas.onpointermove=e=>{
  const p=fingers.get(e.pointerId)
  if(!p || flight) return
  const old=fingers.size===2?distance():0
  const dx=e.clientX-p.x,dy=e.clientY-p.y
  p.set(e.clientX,e.clientY)
  if(tap && tap.distanceTo(p)>5) tap=null
  if(old) zoom(old/Math.max(1,distance()))
  else {
    const speed=Math.min(1,orbit.radius/focus.r-1)*3/innerHeight
    orbit.theta-=dx*speed
    orbit.phi=T.MathUtils.clamp(orbit.phi+dy*speed,.001,Math.PI-.001)
    draw()
  }
}
canvas.onpointercancel=e=>{fingers.delete(e.pointerId);tap=null}
canvas.onpointerup=e=>{
  fingers.delete(e.pointerId)
  if(!tap || flight) return
  let nearest=16,hit
  for(const item of entries){
    if(!item.visible) continue
    const d=Math.hypot(item.x-e.clientX,item.y-e.clientY)
    if(d<nearest){nearest=d;hit=item}
  }
  if(hit) visit(hit)
}
