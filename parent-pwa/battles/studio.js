import {period,legs} from './draft.js'
import {contactMaterial} from './people.js'
import {gradeLine} from './earthworks.js'
import * as T from '../vendor/three.module.js'
import {equipmentModel} from './scenery.js'

const objects={
  canteen:['Model 1858 canteen','Turn the tin body to see the folded seam, three sling brackets and pewter spout. The proportions and wear are illustrative.',[2,1,'featured','canteen',3],.68,.48],
  trench:['Culp’s Hill earthworks','Compare the soldier with the logs and bank. The slope, depth and poses are illustrative.',[2,1,'featured','trench',3],1.03,.52],
  soldier:['Union infantryman','Turn the figure to see how the straps pass over the coat and support the pack. This is an illustrative uniform on an anonymous figure.',[1,0,'featured','person',4],-.68,.06],
  horse:['Horse and wagon','Drag Stride to see how the four hoofbeats move the harness and turn the wheels. Illustrative model.',[1,0,'morning','horse',5],1.33,.145],
  wagon:['Covered wagon','Remove the canvas to see the five wooden bows and the cords securing the fabric to the crates. The wagon and its load are illustrative.',[1,0,'morning','wagon',5],1.02,.31],
  team:['Artillery horse team','Turn the model to see three pairs of horses and the harness connecting them to the limber. Harness details are simplified. Choose See in scene to watch the drivers with the resting team.',[3,2,'midday','team',3.7],.91,.35],
  limber:['Artillery limber','A horse team drew this two-wheeled vehicle. Look for the ammunition chest, copper-covered lid and long wooden pole. This detached example is illustrative.',[3,2,'midday','limber',3.7],-1.12,.32],
  carriage:['Field artillery','Drag Recoil to follow the painted spokes and wooden trail. The motion is illustrative.',[3,2,'midday','carriage',2.4],2.22,.29],
  rifle:['Infantry rifle','The dark metal barrel extends beyond the wooden stock. The curved leather sling hangs beneath it. This simplified exterior represents a type of equipment, not an identified artifact.',[2,6,'featured','climber',5.8],.16,.13]
}

export function modelScene(name){
  return Object.hasOwn(objects,name)?objects[name][2]:null
}

export function setupModels(gallery,visit,sky){
  const query=id=>document.getElementById(id)
  const dialog=query('models'),frame=query('studio'),cover=query('uncover')
  const copy=query('copyModel'),address=query('modelAddress')
  let revision=0
  function clearLink(){
    revision++
    copy.textContent='Copy link'
    address.hidden=true
  }
  const bridle=query('bridle'),poll=new T.Vector3()
  let headView=false
  const stride=query('strideTime')
  stride.max=period
  stride.oninput=()=>{
    object.userData.stride(stride.valueAsNumber)
    query('strideReadout').value=stride.valueAsNumber.toFixed(2)+' s'
    change()
  }
  const recoil=query('recoilTime')
  function showRecoil(){
    const seconds=recoil.valueAsNumber
    query('recoilReadout').value=seconds.toFixed(2)+' s'
    object.userData.recoil(seconds)
  }
  recoil.oninput=()=>{showRecoil();change()}
  const pack=query('packDetail'),portrait=query('portrait'),gradeKey=query('gradeKey')
  const stances=query('sectionFigure').querySelectorAll('button')
  let defender,transition,lowering=0
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  function setStance(value,animate=false){
    for(const button of stances)button.setAttribute('aria-pressed',button.dataset.stance===value)
    const visible=defender.visible
    defender.visible=value!=='empty'
    transition=null
    if(defender.visible){
      const to=value==='crouch'?1:0
      if(animate && visible && !reduced.matches && lowering!==to)
        transition={from:lowering,to,start:performance.now(),duration:770*Math.sqrt(Math.abs(to-lowering))}
      else{
        lowering=to
        defender.userData.crouch(to)
      }
    }
    change()
  }
  for(const button of stances)button.onclick=()=>setStance(button.dataset.stance,true)
  let grade
  const stock=query('stockDetail'),barrelButton=query('rimDetail')
  let barrelView=false
  let targetY=0,targetX=0,packView=false
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.01,60)
  scene.environment=sky
  scene.environmentIntensity=.46
  scene.add(new T.HemisphereLight(0xf9f6ed,0xe3cebb,1.25))
  const key=new T.DirectionalLight(0xffebca,2.35)
  key.position.set(3,5,3)
  key.castShadow=true
  key.shadow.mapSize.set(1024,1024)
  key.shadow.normalBias=.006
  Object.assign(key.shadow.camera,{left:-3,right:3,top:3,bottom:-3,far:15})
  const rim=new T.DirectionalLight(0xc3deff,1.94)
  rim.position.set(-3,2,-3)
  const ground=new T.Mesh(new T.PlaneGeometry(18,18),new T.ShadowMaterial({opacity:.37}))
  ground.rotation.x=-Math.PI/2
  ground.receiveShadow=true
  // Wheel contact stays on the level display surface through recoil and
  // stride. A rotated instance bounding box can extend below that plane.
  const contacts=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),contactMaterial(),2+6*legs.length)
  contacts.frustumCulled=false
  contacts.renderOrder=1
  contacts.name='Display contact shadows'
  const hub=new T.Matrix4(),shade=new T.Matrix4()
  const sole=new T.Vector3()
  function placeContacts(){
    contacts.count=0
    const tires=object.getObjectByName('tire')
    if(!tires)return
    tires.updateWorldMatrix(true,false)
    const mark=(x,z,w,d)=>{
      shade.makeScale(w,1,d).setPosition(x,ground.position.y+.001,z)
      contacts.setMatrixAt(contacts.count++,shade)
    }
    for(let i=0;i<tires.count;i++){
      tires.getMatrixAt(i,hub)
      hub.premultiply(tires.matrixWorld)
      mark(hub.elements[12],hub.elements[14],.34,.72)
    }
    if(kind==='carriage')mark(object.position.x,hub.elements[14]+2.06,.74,.5)
    // Follow the bound hoof joints, including the moving wagon origin.
    // The center of the sole is offset from the ankle in the rest pose.
    if(kind==='horse' || kind==='team')object.traverse(body=>{
      if(!body.isSkinnedMesh || body.name!=='Horse')return
      for(const [i,leg] of legs.entries()){
        const joint=body.skeleton.getBoneByName('hoof'+i)
        sole.set(0,-.122,leg.hoof-leg.ankle)
        joint.localToWorld(sole)
        const lift=sole.y-object.position.y
        const weight=1-T.MathUtils.smoothstep(lift,0,.145)
        mark(sole.x,sole.z,.34*weight,.41*weight)
      }
    })
    contacts.instanceMatrix.needsUpdate=true
  }
  scene.add(key,rim,ground,contacts)
  let renderer,object,kind='wagon',yaw,pitch,zoom,radius,tick
  const pointers=new Map()
  const buttons=dialog.querySelectorAll('[data-kind]')
  function render(now){
    tick=0
    if(!renderer || !object || !frame.clientWidth)return
    if(transition){
      const {from,to,start,duration}=transition
      const t=reduced.matches?1:T.MathUtils.smootherstep(now-start,0,duration)
      lowering=T.MathUtils.lerp(from,to,t)
      defender.userData.crouch(lowering)
      if(t===1)transition=null
      else tick=requestAnimationFrame(render)
    }
    const size=renderer.getSize(new T.Vector2())
    if(size.x!==frame.clientWidth || size.y!==frame.clientHeight)
      renderer.setSize(frame.clientWidth,frame.clientHeight,false)
    camera.aspect=frame.clientWidth/frame.clientHeight
    camera.updateProjectionMatrix()
    // Reserve space for the corners of the cutaway when tilted.
    const sectionFit=grade?.visible?Math.min(1.51,camera.aspect*.91):Math.min(1.16,camera.aspect*.94)
    const fit=kind==='canteen'?Math.min(1.22,camera.aspect*1.12):kind==='trench'?sectionFit:kind==='soldier'?(packView?Math.min(2.66,2.85*camera.aspect):targetY?Math.min(4.65,4.8*camera.aspect):1.01):kind==='rifle'?(barrelView?Math.min(27,20*camera.aspect):targetX?Math.min(5.4,camera.aspect*2.23):Math.min(2.1,camera.aspect*.87)):
      kind==='team'?Math.min(1.67,camera.aspect*.88):
      kind==='horse'?Math.min(1.94,camera.aspect*.99):
      kind==='limber'?Math.min(1.59,camera.aspect*1.055):
      kind==='carriage'?Math.min(1.51,camera.aspect*1.16):Math.min(1.13,camera.aspect*1.03)
    const ideal=headView?Math.max(1.49,1.94/camera.aspect)/zoom:radius/Math.sin(camera.fov*Math.PI/360)/fit/zoom
    // Keep the lens clear when the far end swings toward the viewer.
    const endOn=Math.sin(yaw)*Math.cos(pitch)
    const clearance=barrelView?1.55*T.MathUtils.smoothstep(-endOn,.955,1):
      targetX?1.24*T.MathUtils.smoothstep(endOn,.90,1):0
    const distance=Math.max(ideal,clearance)
    camera.position.setFromSphericalCoords(distance,Math.PI/2-pitch,yaw)
    camera.position.x+=targetX
    // The cutaway's wide base projects below its center in an oblique
    // view. Frame the earth rather than tracking the moving head.
    const viewY=defender?-.12-.44*Math.sin(2*pitch):targetY
    camera.position.y+=viewY
    if(headView){
      // Keep the camera level while the horse moves beneath the bridle.
      const head=object.getObjectByName('Horse').skeleton.getBoneByName('head')
      head.localToWorld(poll.set(0,-.055,.256))
      camera.position.add(poll)
      camera.lookAt(poll)
    }else camera.lookAt(targetX,viewY,0)
    placeContacts()
    renderer.render(scene,camera)
  }
  function change(dx=0,dy=0,factor=1){
    clearLink()
    if(grade && (dx || dy)){
      grade.visible=false
      gradeKey.hidden=true
    }
    yaw+=dx
    pitch=T.MathUtils.clamp(pitch+dy,-1.49,1.49)
    zoom=T.MathUtils.clamp(zoom*factor,.65,kind==='rifle'?1.62:2.24)
    if(!tick)tick=requestAnimationFrame(render)
  }
  function reset(closeup=false,inspectPack=false,inspectBarrel=false){
    headView=false
    bridle.hidden=kind!=='horse'
    bridle.textContent='Bridle'
    bridle.setAttribute('aria-pressed',false)
    barrelView=inspectBarrel
    query('sectionFigure').hidden=kind!=='trench'
    if(defender)setStance('crouch')
    query('strideControl').hidden=kind!=='horse'
    if(kind==='horse'){
      stride.value='0'
      stride.oninput()
    }
    query('recoilControl').hidden=kind!=='carriage'
    if(kind==='carriage'){
      recoil.value='0'
      showRecoil()
    }
    packView=inspectPack
    pack.setAttribute('aria-pressed',packView)
    pack.textContent=packView?'Full length':'Pack'
    gradeKey.hidden=true
    if(grade)grade.visible=false
    const detail=closeup && kind==='rifle'
    barrelButton.setAttribute('aria-pressed',barrelView)
    barrelButton.textContent=barrelView?'Full rifle':'Barrel'
    targetX=barrelView?object.position.x+.814:detail?object.position.x-.36:0
    targetY=barrelView?object.position.y+.02:packView?object.userData.eyeHeight*.79+object.position.y:detail?object.position.y-.024:closeup?object.userData.eyeHeight+object.position.y-.027:0
    stock.setAttribute('aria-pressed',detail)
    stock.textContent=detail?'Full rifle':'Stock detail'
    query('modelNote').textContent=barrelView?
      'Rotate the barrel to catch the light along its worn rim. The finish and wear are illustrative.':packView?
      'Trace the leather straps from the brass buckles to the rolled blanket.':detail?
      'The grain curves across the wooden stock. Rotate the view to compare the worn wood, dark iron and leather. These finishes are illustrative.':objects[kind][1]
    portrait.textContent=closeup?'Full length':'Portrait'
    portrait.setAttribute('aria-pressed',closeup)
    yaw=barrelView?.87:packView?-3.04:objects[kind][3]
    pitch=barrelView?.30:packView?.12:objects[kind][4]
    zoom=1
    change()
  }
  function clear(){
    if(!object)return
    scene.remove(object)
    object.traverse(mesh=>{
      if(!mesh.material)return
      mesh.material.dispose()
      if(mesh.isInstancedMesh)mesh.dispose()
      else if(mesh.isSkinnedMesh)mesh.skeleton.dispose()
      else mesh.geometry.dispose()
    })
    transition=null
    defender=null
    object=null
  }
  function select(name){
    clear()
    kind=name
    for(const b of buttons)b.setAttribute('aria-pressed',b.dataset.kind===kind)
    const [title,note]=objects[kind]
    query('modelTitle').textContent=title
    query('modelNote').textContent=note
    query('sectionView').hidden=kind!=='trench'
    pack.hidden=portrait.hidden=kind!=='soldier'
    stock.hidden=barrelButton.hidden=kind!=='rifle'
    cover.hidden=kind!=='wagon'
    cover.setAttribute('aria-pressed','false')
    cover.textContent='Remove cover'
    object=equipmentModel(kind)
    grade=kind==='trench'?gradeLine():null
    if(grade){
      defender=equipmentModel('defender')
      // Frame for the taller pose and leave the camera still on change.
      defender.userData.crouch(0)
      object.add(grade,defender)
    }
    scene.add(object)
    const bounds=new T.Box3().setFromObject(object)
    // Frame the full travel so a fixed camera shows the displacement.
    if(kind==='carriage'){
      object.userData.recoil(Number(recoil.max))
      for(const mesh of object.children)mesh.computeBoundingBox()
      bounds.union(new T.Box3().setFromObject(object))
    }
    object.position.copy(bounds.getCenter(new T.Vector3())).negate()
    radius=bounds.getBoundingSphere(new T.Sphere()).radius
    // Fit the shadow map to the figure so the peak, nose and chin
    // cast shadows at millimetre scale. Keep the wider equipment framing.
    const span=kind==='soldier' || kind==='horse' || kind==='team'?radius*1.05:3
    const shadow=key.shadow
    Object.assign(shadow.camera,{left:-span,right:span,top:span,bottom:-span})
    shadow.camera.updateProjectionMatrix()
    shadow.normalBias=kind==='soldier'?.0014:.006
    shadow.radius=kind==='soldier'?3:1
    ground.visible=kind!=='rifle' && kind!=='canteen'
    ground.position.y=(object.getObjectByName('tire')?0:bounds.min.y)+object.position.y-.002
    reset()
  }
  function attach(canvas){
    canvas.tabIndex=0
    canvas.setAttribute('aria-label','Rotate 3D model')
    canvas.setAttribute('aria-describedby','modelHelp')
    canvas.onpointerdown=e=>{
      canvas.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId,[e.clientX,e.clientY])
    }
    canvas.onlostpointercapture=e=>pointers.delete(e.pointerId)
    canvas.onpointermove=e=>{
      const old=pointers.get(e.pointerId)
      if(!old)return
      const [x,y]=old
      pointers.set(e.pointerId,[e.clientX,e.clientY])
      if(pointers.size===1)change((x-e.clientX)*.009,(e.clientY-y)*.008)
      if(pointers.size===2){
        const [a,b]=[...pointers.entries()].find(([id])=>id!==e.pointerId)[1]
        change(0,0,Math.max(1,Math.hypot(a-e.clientX,b-e.clientY))/Math.max(1,Math.hypot(a-x,b-y)))
      }
    }
    canvas.onwheel=e=>{e.preventDefault();change(0,0,Math.exp(-e.deltaY*.0015))}
    canvas.onkeydown=e=>{
      const input={ArrowLeft:[-.18],ArrowRight:[.18],ArrowUp:[0,.15],ArrowDown:[0,-.15],'+':[0,0,1.2],'-':[0,0,1/1.2]}[e.key]
      if(input){e.preventDefault();change(...input)}
    }
  }
  const resize=new ResizeObserver(()=>{if(renderer)change()})
  query('modelsOpen').onclick=()=>{
    dialog.showModal()
    if(renderer){pointers.clear();select(kind);return}
    renderer=new T.WebGLRenderer({alpha:true,antialias:true})
    renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio,1.5),2))
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFShadowMap
    frame.append(renderer.domElement)
    attach(renderer.domElement)
    resize.observe(frame)
    select(kind)
  }
  dialog.onclose=()=>{
    if(dialog.open || !renderer)return
    const url=new URL(location.href)
    if(url.searchParams.has('model')){
      for(const key of ['model','inspect','modelView','section'])url.searchParams.delete(key)
      history.replaceState(history.state,'',url)
    }
    resize.disconnect()
    pointers.clear()
    clear()
    renderer.domElement.remove()
    key.shadow.dispose()
    key.shadow.map=null
    renderer.dispose()
    renderer.forceContextLoss()
    renderer=null
  }
  for(const b of buttons)b.onclick=()=>select(b.dataset.kind)
  query('modelReset').onclick=()=>reset()
  query('sectionView').onclick=()=>{
    grade.visible=true
    gradeKey.hidden=false
    yaw=Math.PI/2
    pitch=.012
    zoom=1
    change()
  }
  bridle.onclick=()=>{
    headView=!headView
    bridle.textContent=headView?'Full horse':'Bridle'
    bridle.setAttribute('aria-pressed',headView)
    query('modelNote').textContent=headView?
      'Move the stride slider to watch the cheek straps and rings follow the horse’s head.':objects.horse[1]
    yaw=headView?1.22:objects.horse[3]
    pitch=headView?.07:objects.horse[4]
    zoom=1
    change()
  }
  pack.onclick=()=>reset(false,!packView)
  portrait.onclick=()=>reset(packView || !targetY)
  stock.onclick=()=>reset(barrelView || !targetX)
  barrelButton.onclick=()=>reset(false,false,!barrelView)
  query('modelOut').onclick=()=>change(0,0,1/1.28)
  query('modelIn').onclick=()=>change(0,0,1.28)
  cover.onclick=()=>{
    const canvas=object.getObjectByName('canvas')
    canvas.visible=!canvas.visible
    object.getObjectByName('coverTie').visible=canvas.visible
    cover.setAttribute('aria-pressed',!canvas.visible)
    cover.textContent=canvas.visible?'Remove cover':'Restore cover'
    change()
  }
  // Build a fresh address so map pins, GPS poses and return points stay local.
  copy.onclick=async()=>{
    const url=new URL(location.pathname,location.origin)
    const params=url.searchParams
    params.set('model',kind)
    const state=kind==='horse'?stride.value:kind==='carriage'?recoil.value:
      kind==='soldier'?(packView?'pack':targetY?'portrait':''):
      kind==='trench'?Array.from(stances).find(b=>b.getAttribute('aria-pressed')==='true').dataset.stance:
      kind==='rifle' && targetX?(barrelView?'barrel':'stock'):kind==='wagon' && cover.getAttribute('aria-pressed')==='true'?'cargo':''
    if(state)params.set('inspect',state)
    if(headView)params.set('section','bridle')
    if(grade?.visible)params.set('section','side')
    params.set('modelView',[yaw%(2*Math.PI),pitch,zoom].join(','))
    const id=++revision
    try{
      await navigator.clipboard.writeText(url.href)
      if(id===revision)copy.textContent='Copied'
    }catch{
      if(id!==revision)return
      address.value=url.href
      address.hidden=false
      address.focus()
      address.select()
    }
  }
  query('inField').onclick=()=>{
    dialog.close()
    gallery.close()
    visit(...objects[kind][2])
  }
  return params=>{
    const name=params.get('model')
    if(!modelScene(name))return
    kind=name
    query('modelsOpen').click()
    const state=params.get('inspect')
    if(kind==='horse' || kind==='carriage'){
      const input=kind==='horse'?stride:recoil
      if(/^\d(?:\.\d{1,2})?$/.test(state) && Number(state)<=Number(input.max)){
        input.value=state
        input.oninput()
      }
      if(kind==='horse' && params.get('section')==='bridle')bridle.click()
    }else if(kind==='soldier' && ['portrait','pack'].includes(state))reset(state==='portrait',state==='pack')
    else if(kind==='rifle' && state==='stock')reset(true)
    else if(kind==='rifle' && state==='barrel')reset(false,false,true)
    else if(kind==='wagon' && state==='cargo')cover.click()
    else if(kind==='trench'){
      if(Array.from(stances).some(b=>b.dataset.stance===state))setStance(state)
      if(params.get('section')==='side')query('sectionView').click()
    }
    const view=params.get('modelView')?.split(',')
    if(view?.length===3 && view.every(v=>v.trim() && Number.isFinite(Number(v))) &&
      Math.abs(view[0])<=2*Math.PI && Math.abs(view[1])<=1.49 && view[2]>=.65 && view[2]<=2.24){
      ;[yaw,pitch,zoom]=view.map(Number)
      change()
    }
  }
}
