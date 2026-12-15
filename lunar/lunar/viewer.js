import {createLunarRover} from '../models/lunar-rover.js'
import * as THREE from '../vendor/three.module.js'

// East-positive selenographic coordinates. Luna 9's location is approximate.
const sites = [
  ['Luna 9',1966,7.08,-64.37,'Ocean of Storms','The Soviet lander made the first soft landing on the Moon and sent back panoramas from the surface. Its exact location remains uncertain.'],
  ['Surveyor 1',1966,-2.4745,-43.3398,'Flamsteed crater region','The first US soft landing returned thousands of images to help engineers prepare for Apollo.'],
  ['Luna 13',1966,18.87,-62.05,'Ocean of Storms','At this approximate site, Luna 13 pressed a probe into the soil to test how much weight the surface could support.'],
  ['Surveyor 3',1967,-3.0162,-23.418,'Ocean of Storms','A mechanical scoop dug trenches here. Two years later the Apollo 12 crew walked over to inspect the lander.'],
  ['Surveyor 5',1967,1.4551,23.1942,'Sea of Tranquility','The first chemical analysis performed on lunar soil found a composition similar to basalt on Earth.'],
  ['Surveyor 6',1967,.4743,-1.4275,'Central Bay','The spacecraft fired its engines, hopped sideways and photographed its original footprints.'],
  ['Surveyor 7',1968,-40.9811,-11.5127,'Tycho highlands','The final Surveyor explored the blanket of debris thrown out when Tycho crater formed.'],
  ['Apollo 11',1969,.6741,23.473,'Sea of Tranquility','Neil Armstrong and Buzz Aldrin took the first steps on the Moon while Michael Collins orbited overhead.'],
  ['Apollo 12',1969,-3.0124,-23.4216,'Ocean of Storms','Pete Conrad and Alan Bean walked to Surveyor 3 and brought parts of the robotic lander back to Earth.'],
  ['Luna 16',1970,-.5137,56.3638,'Sea of Fertility','A drill collected lunar soil for the first robotic sample return from the Moon.'],
  ['Luna 17',1970,38.2376,-35.0016,'Sea of Rains','Lunokhod 1 rolled down a ramp onto the plains, becoming the first remotely controlled rover to travel across the Moon.'],
  ['Apollo 14',1971,-3.6453,-17.4714,'Fra Mauro','Alan Shepard and Edgar Mitchell collected rocks near Cone crater to investigate the impact that formed the Imbrium basin.'],
  ['Apollo 15',1971,26.1322,3.6339,'Hadley–Apennine','David Scott and James Irwin drove the first crewed lunar rover along the edge of Hadley Rille.'],
  ['Luna 20',1972,3.7863,56.6242,'Apollonius highlands','The return capsule carried highland material back to Earth for comparison with the dark plains sampled by Luna 16.'],
  ['Apollo 16',1972,-8.973,15.5002,'Descartes highlands','John Young and Charles Duke found rocks welded together by impacts where scientists had expected volcanic material.'],
  ['Apollo 17',1972,20.1908,30.7717,'Taurus–Littrow','Geologist Harrison Schmitt spotted orange soil near Shorty crater. The samples he and Gene Cernan collected contained volcanic glass.'],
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

let timer, frame, playing = false
const play = get('play')
function pause() {
  clearTimeout(timer)
  cancelAnimationFrame(frame)
  playing = false
  play.textContent = 'Continue tour'
}
function visit(index) {
  menu.selectedIndex = index
  select(false)
  const [,,y,x] = sites[index]
  const start = performance.now()
  const from = {lat,lon,zoom}
  const delta = THREE.MathUtils.euclideanModulo(x-lon+180,360)-180
  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 2300
  function fly(now) {
    const t = duration ? Math.min(1,(now-start)/duration) : 1
    const u = t*t*(3-2*t)
    lat = from.lat+(y-from.lat)*u
    lon = from.lon+delta*u
    zoom = 1+(from.zoom-1)*Math.max(0,1-2*u)+2.6*Math.max(0,2*u-1)
    draw()
    if (t<1) frame = requestAnimationFrame(fly)
    else if (index+1<sites.length) timer = setTimeout(()=>visit(index+1),12000)
    else {
      playing = false
      play.textContent = 'Replay tour'
    }
  }
  fly(start)
}
play.onclick = () => {
  if (playing) return pause()
  if (inspecting) toggleRover()
  playing = true
  get('pins').checked = true
  get('sun').value = 36
  const index = play.textContent==='Replay tour' ? 0 : menu.selectedIndex
  play.textContent = 'Pause tour'
  visit(index)
}
function step(direction) {
  menu.selectedIndex = (menu.selectedIndex+direction+sites.length)%sites.length
  select()
}
get('prev').onclick = () => step(-1)
get('next').onclick = () => step(1)
function select(center=true) {
  get('progress').textContent = 'Landing '+(menu.selectedIndex+1)+' / '+sites.length
  if (center) pause()
  const [,,y,x,place,story] = sites[menu.selectedIndex]
  get('place').textContent = place
  get('story').textContent = story
  get('coords').textContent = Math.abs(y)+'°'+(y<0?'S':'N')+'  '+Math.abs(x)+'°'+(x<0?'W':'E')
  if (center) {
    if (inspecting) toggleRover()
    lat = y
    lon = x
    zoom = 2.4
  }
  draw()
}
menu.selectedIndex = 0
select(false)
menu.onchange = get('focus').onclick = () => select()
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

async function init() {
  renderer = new THREE.WebGLRenderer({antialias:true,alpha:true})
  const canvas = renderer.domElement
  stage.prepend(canvas)
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))
  new ResizeObserver(() => {
    renderer.setSize(stage.clientWidth,stage.clientHeight)
    draw()
  }).observe(stage)
  let drag
  canvas.onpointerdown = e => {
    pause()
    canvas.setPointerCapture(e.pointerId)
    drag = e
  }
  canvas.onpointermove = e => {
    if (!drag || drag.pointerId !== e.pointerId) return
    const speed = 145/(zoom*Math.min(stage.clientHeight,stage.clientWidth))
    lon -= (e.clientX-drag.clientX)*speed
    lat = THREE.MathUtils.clamp(lat+(e.clientY-drag.clientY)*speed,-90,90)
    drag = e
    draw()
  }
  canvas.onlostpointercapture = () => { drag = null }
  canvas.onwheel = e => {
    e.preventDefault()
    scale(Math.exp(-e.deltaY*.0015))
  }
  const loader = new THREE.TextureLoader()
  const [map,normalMap,displacementMap] = await Promise.all(
    ['moon.jpg','slopes.webp','height.png'].map(file => loader.loadAsync(new URL(file,import.meta.url).href)))
  map.colorSpace = THREE.SRGBColorSpace
  const relief = 22/1737.4
  moon = new THREE.Mesh(new THREE.SphereGeometry(1,720,360),
    new THREE.MeshStandardMaterial({map,normalMap,displacementMap,
      displacementScale:relief, displacementBias:-relief/2,roughness:1}))
  scene.add(moon)
  draw()
  get('status').hidden = true
  play.disabled = false
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !location.search.includes('manual')) play.click()
}
init().catch(error => {
  console.error(error)
  get('status').textContent = 'Unable to load terrain. Check WebGL 2 support and reload.'
})
