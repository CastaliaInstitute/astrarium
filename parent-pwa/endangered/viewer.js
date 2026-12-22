import * as T from '../vendor/three.module.js'
import {GLTFLoader} from '../vendor/GLTFLoader.js'

const files = ['tiger','orangutan','whale-shark','hectors-dolphin','vaquita','ferret','hawksbill','amazon-dolphin','forest-elephant','black-rhino','red-panda']
const canvas = document.querySelector('canvas')
const pause = document.querySelector('#pause')
const link = document.querySelector('#download')
const message = document.querySelector('#message')
const renderer = new T.WebGLRenderer({canvas, antialias:true, alpha:true})
renderer.setPixelRatio(Math.min(2,devicePixelRatio))
canvas.parentElement.hidden=false
const scene = new T.Scene()
const camera = new T.OrthographicCamera(-2,2,1,-1,.1,50)
camera.position.set(0,1.6,7)
camera.lookAt(0,0,0)
const light = new T.DirectionalLight(0xffebd0,2)
light.position.set(3,5,4)
scene.add(light,new T.HemisphereLight(0xfffaff,0xffe2d5,1.8))
const turn = new T.Group()
scene.add(turn)
let mixer, ticket=0, width=0, paused=matchMedia('(prefers-reduced-motion: reduce)').matches
function updateButton(){ pause.textContent=paused?'Play':'Pause' }
updateButton()
pause.onclick=()=>{ paused=!paused; updateButton() }
let start
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId); start=e.clientX}
canvas.onpointermove=e=>{
  if(!canvas.hasPointerCapture(e.pointerId)) return
  turn.rotation.y+=(e.clientX-start)*.015
  start=e.clientX
}
canvas.onkeydown=e=>{
  if(['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault()
    turn.rotation.y+=e.key==='ArrowLeft'?-.25:.25
  }
}
function dispose(group){
  group.traverse(obj=>{
    if(obj.isMesh){ obj.geometry.dispose(); obj.material.dispose(); obj.skeleton?.dispose() }
  })
}
async function show(){
  const id=++ticket
  const file=files[Number(document.body.dataset.species)]
  link.href='./models/'+file+'.glb'
  message.textContent='Loading…'
  canvas.setAttribute('aria-label',document.querySelector('h2').textContent+' • rotate with arrow keys')
  mixer=null
  dispose(turn)
  turn.clear()
  try{
    const asset=await new GLTFLoader().loadAsync(link.href)
    if(id!==ticket){ dispose(asset.scene); return }
    const box=new T.Box3().setFromObject(asset.scene)
    const size=box.getSize(new T.Vector3())
    asset.scene.position.sub(box.getCenter(new T.Vector3()))
    turn.add(asset.scene)
    turn.scale.setScalar(Math.min(3.25/size.x,1.52/size.y,1.8/size.z))
    turn.rotation.y=-.35
    mixer=new T.AnimationMixer(asset.scene)
    mixer.clipAction(asset.animations[0]).play()
    message.textContent='Drag to rotate'
  }catch(error){
    if(id===ticket) message.textContent='Preview unavailable'
    console.error(error)
  }
}
new MutationObserver(show).observe(document.body,{attributes:true,attributeFilter:['data-species']})
show()
let last=0
renderer.setAnimationLoop(now=>{
  if(width!==canvas.clientWidth){
    width=canvas.clientWidth
    renderer.setSize(width,width*.55,false)
    camera.left=-1.82
    camera.right=1.82
    camera.updateProjectionMatrix()
  }
  if(!paused) mixer?.update(Math.min(.05,(now-last)/1000))
  last=now
  renderer.render(scene,camera)
})
