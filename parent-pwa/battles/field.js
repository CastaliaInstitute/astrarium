import {hillGaps,canteenSpot} from './earthworks.js'
import {cameraCompare} from './live.js'
import {phoneLook} from './heading.js'
import {copse,roadGaps,roadStation,roadView,roadEast} from './parcels.js'
import {depot,platformLift} from './depot.js'
import {densityMap,showFlashes} from './distance.js'
import {battlefieldStops} from './atlas.js'
import {setupModels,modelScene} from './studio.js'
import {sceneBrowser,detailPlace} from './scenes.js'
import {mcHouse,mcBarn} from './mcclean.js'
import {brian,brianBarn,brianLosses} from './brian.js'
import {skyProbe,illuminateSun,cloudMap,cloudGLSL} from './skylight.js'
import {environment} from './ambience.js'
import {councilLight} from './surfaces.js'
import {readPin,walkStart,walkControls,buildings,readWalk,walkString,readOrbit,orbitString} from './walk.js'
import {farmCrops,ridgeMeadow,oakMeadow} from './crops.js'
import {culm,blade,meadow} from './foliage.js'
import {town,outlineTown} from './town.js'
import {setupMap,storyLocator} from './survey.js'
import {contactLight} from './contact-light.js'
import {siteHeight,siteYaw} from './landscape.js'
import {summit} from './summit.js'
import {westernGuns,limberAxle,ridgeWagonOffset,ridgeRegion,sharedField,evidenceTopic,evidenceNotes,chapterIndex,chapters,chronology,sceneOptions,moments} from './chronology.js'
import {solarPosition} from '../saucer-daylight.js?v=346'
import {leister,barn} from './leister.js'
import {HDRLoader} from '../vendor/HDRLoader.js'
import * as T from '../vendor/three.module.js'
import {loadTerrain,sites,project,coordinates} from './terrain.js'
import {fieldShots,footsteps,ridgeLandings,forest,fixedLandmarks,wagonTravel,guidonPoint,colorsPoint,formationEye,formationPositions,marchPositions,passageCenter,waterPoint,crowdPoint,pairPoint,updateDetail,figurePoint,loadPeople,buildScene,field,fadeScene,sway,animateFigures} from './scenery.js'

const $=s=>document.querySelector(s)
const canvas=$('canvas')
$('#notes').onclick=()=>$('dialog').showModal()
// Install only on request. An Atlas-wide worker can control this page
// already, so check the registration for this exact scope.
if('serviceWorker' in navigator && window.isSecureContext){
  const button=$('#saveVisit'),status=$('#visitStatus')
  const scope=new URL('./',location.href).href
  const worker=new URL('offline.js',scope).href
  $('#offlineVisit').hidden=false
  const current=async()=>{
    const r=await navigator.serviceWorker.getRegistration(scope)
    return r?.scope===scope && r.active?.scriptURL===worker?r.active:null
  }
  const verify=(active,action)=>new Promise(resolve=>{
    const channel=new MessageChannel()
    const finish=value=>{clearTimeout(timeout);channel.port1.close();resolve(value)}
    const timeout=setTimeout(()=>finish(false),action==='refresh'?180000:10000)
    channel.port1.onmessage=e=>finish(e.data===true)
    active.postMessage(action,[channel.port2])
  })
  function saved(){
    status.textContent='Saved on this device. Reopen this link offline. External sources need internet.'
    button.textContent='Refresh offline copy'
  }
  current().then(async active=>{
    if(active && await verify(active,'check') && !button.disabled)saved()
  }).catch(()=>{})
  button.onclick=async()=>{
    button.disabled=true
    status.textContent='Saving the tour, maps and models…'
    try{
      const existing=await current()
      let active=existing
      if(!active){
        const r=await navigator.serviceWorker.register(worker,{scope})
        const candidate=r.installing??r.waiting??r.active
        if(!candidate)throw Error('No service worker')
        await new Promise((resolve,reject)=>{
          const check=()=>{
            if(candidate.state==='activated')resolve()
            if(candidate.state==='redundant')reject(Error('Installation failed'))
          }
          candidate.addEventListener('statechange',check)
          check()
        })
        active=await current()
      }
      if(!active || !await verify(active,existing?'refresh':'check'))throw Error('Incomplete offline copy')
      saved()
    }catch{
      status.textContent='Could not save this copy. Check your connection and available storage, then try again.'
    }finally{button.disabled=false}
  }
}
async function start(){
  const renderer=new T.WebGLRenderer({canvas,antialias:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(52,1,.08,9000)
  const sun=new T.DirectionalLight(0xffe3b5,2.25)
  const cloudDrift={value:new T.Vector2()},skyWeight={value:0}
  const weather={cloudDrift,skyWeight,cloudField:{value:cloudMap()},cloudStructure:{value:densityMap()}}
  const renderField=contactLight(renderer,sun,weather)
  const lightDirection=new T.Vector3()
  const historicalSun=new T.Vector3()
  const surveySun=new T.Vector3(.15,1,.1).normalize()
  const daylight={value:1},horizon={value:new T.Color(0xbfc9cf)}
  const period=$('#moment')
  let moment
  const skyLight=new T.HemisphereLight(0xf4f7ff,0xc7b897,1.72)
  sun.castShadow=true
  sun.shadow.mapSize.set(1536,1536)
  Object.assign(sun.shadow.camera,{left:-38,right:38,top:38,bottom:-38,far:180})
  sun.shadow.normalBias=.025
  let shadowDistance=76
  // Keep the close shadow texels at five centimetres. From above, open
  // the orthographic volume to include the flanks and the rear ranks.
  function frameShadows(distance,aspect){
    const camera=sun.shadow.camera
    const half=Math.max(38,Math.min(166,distance*Math.max(1.2,aspect*.72)))
    if(camera.right===half)return
    shadowDistance=Math.max(76,half*1.42)
    Object.assign(camera,{left:-half,right:half,top:half,bottom:-half,far:2*shadowDistance+28})
    camera.updateProjectionMatrix()
    sun.shadow.normalBias=.025*Math.sqrt(half/38)
    sun.position.copy(sun.target.position).addScaledVector(lightDirection,shadowDistance)
    renderer.shadowMap.needsUpdate=true
  }
  const [terrain,sky]=await Promise.all([loadTerrain(),new HDRLoader().loadAsync('./summer.hdr'),loadPeople()])
  sky.mapping=T.EquirectangularReflectionMapping
  const bounce=skyProbe(sky)
  scene.add(terrain.mesh,field,sun,sun.target,skyLight,bounce.probe)
  // Match the brightest direction in the pure-sky panorama to the Atlas sun.
  const dome=new T.Mesh(new T.SphereGeometry(7000,32,16),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{...weather,daylight,horizon,panorama:{value:sky},lightDirection:{value:lightDirection}},
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform sampler2D panorama;
      uniform vec3 lightDirection;
      uniform float daylight;
      uniform vec3 horizon;
      ${cloudGLSL}
      void main(){
        vec3 d=normalize(ray);
        float u=fract(.6001+(atan(d.z,d.x)-atan(lightDirection.z,lightDirection.x))/6.2831853);
        float altitude=asin(max(0.,d.y))/1.5707963;
        float sunHeight=clamp(asin(lightDirection.y)/1.5707963,.035,.98);
        float v=altitude<sunHeight ? mix(.5,.9131,altitude/sunHeight)
          : mix(.9131,1.,(altitude-sunHeight)/(1.-sunHeight));
        // Separate the HDR solar core from the low-altitude cloud shapes.
        // The core follows the estimated sun. The cloud deck stays level.
        vec3 core=texture2D(panorama,vec2(u,v)).rgb;
        vec3 level=texture2D(panorama,vec2(u,.5+.5*altitude)).rgb;
        vec3 clouds=mix(min(level,vec3(1.35)),core,smoothstep(.94,.999,dot(lightDirection,d)))*1.31;
        vec3 haze=vec3(.522,.584,.623);
        float toward=max(0.,dot(lightDirection,d));
        vec3 color=mix(haze,clouds/(clouds+.72),smoothstep(-.011,.12,d.y));
        color+=vec3(1.,.85,.62)*(.28*pow(toward,9.)+.54*pow(toward,230.)+smoothstep(.999977,.999993,toward));
        vec3 twilight=vec3(.033,.058,.113)+vec3(.32,.145,.08)*pow(toward,3.)*exp(-5.*abs(d.y));
        // A warm horizon grades into the cool upper sky. Suppress the
        // panorama's bright core when the sun is below the horizon.
        float dusk=1.-smoothstep(.08,.44,lightDirection.y);
        float belt=exp(-4.4*max(d.y,0.));
        vec3 glow=vec3(1.,.47,.18)*(.14+.86*pow(toward,4.))*belt;
        color=mix(color,color*vec3(.91,.73,.61)+glow*.83,dusk);
        vec3 darkSky=twilight+min(clouds,vec3(2.))*.026+glow*.20;
        darkSky*=mix(.23,1.,smoothstep(-.22,-.06,lightDirection.y));
        color=mix(darkSky,color,daylight);
        // Fade the lowest sky into the same atmospheric color as the
        // far ground. Keep the directional glow above the skyline.
        color=mix(horizon,color,smoothstep(-.008,.068,d.y));
        color=summerClouds(color,d,toward,dusk);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  }))
  dome.name="Gettysburg sky"
  dome.renderOrder=10
  scene.add(dome)
  scene.fog=new T.FogExp2(0xbfc9cf,.004)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let atHouse=false
  let privateView=false
  let site,day,anchor,x,z,yaw,pitch,radius,mode,frame,blendFrame
  const focus=$('#focus'),route=$('#place')
  let followed=null,rankView=null
  const backToRanks=$('#backToRanks'),rankEye=$('#rankEye')
  const eyePoint=new T.Vector3()
  const locations=[...sites,leister,town,{...brian,name:'Abraham Brian Farm'},summit]
  const stops=locations.map(p=>({...p,...project(p.lat,p.lon)}))
  const steps=walkControls(canvas,()=>mode==='walk',move)
  const live=cameraCompare(canvas,camera,schedule,()=>({yaw,pitch}),view=>{
    privateView=true
    yaw=view.yaw
    pitch=view.pitch
    bookmark()
    schedule()
  },()=>handset.stop())
  const handset=phoneLook($('#phoneLook'),$('#phoneHint'),(dx,dy)=>{
    if(mode!=='walk' || crossing || walkDrop!==null)return handset.stop()
    if(!privateView){
      privateView=true
      bookmark()
    }
    yaw+=dx
    pitch=T.MathUtils.clamp(pitch+dy,-1.43,1.43)
    schedule()
  })
  function walkingUI(enabled){
    live.stop()
    handset.stop()
    steps.clear()
    document.body.classList.toggle('walking',enabled)
    $('#forward').textContent=enabled?'↑':'+'
    $('#back').textContent=enabled?'↓':'−'
  }
  const home=stops[3],windowHeight=terrain.height(home.x,home.z)+1.89
  councilLight.value.set(home.x,windowHeight,home.z,0)
  const spill=[-1,1].map(side=>{
    const lamp=new T.PointLight(0xffb161,0,3.8)
    lamp.position.set(home.x+side*1.69,windowHeight,home.z+2.89)
    lamp.visible=false
    scene.add(lamp)
    return lamp
  })
  const landmarks=fixedLandmarks(stops.slice(0,5),terrain.height)
  const {blocked,boxes}=buildings(stops,landmarks.userData.hillObstacles)
  const woods=forest(stops.slice(0,5),terrain.height)
  terrain.treeCover.value=woods.canopy
  terrain.treeSun.value=lightDirection
  const crops=farmCrops(stops[3],terrain.height,culm,blade,meadow)
  const pasture=ridgeMeadow(stops[2],terrain.height,blade,meadow)
  const oakGrass=oakMeadow(stops[0],terrain.height,blade,meadow,terrain.parcels)
  scene.add(landmarks,oakGrass.group,woods.group,woods.patch,crops.group,pasture.group)
  const vegetation=landmarks.children.map((group,i)=>group.getObjectByName('Vegetation '+(i+1)))
  const verges=landmarks.children[3].children.filter(o=>['verge','litter','fern'].includes(o.name))
  const visibility=[825,195,840,435,555,435,1250]
  const soundOrigin=new T.Vector3()
  let flightFrame,walkDrop=null,crossing=false,flightEra=1,awaitingLanding=false
  const landing=$('#landing'),landingPoint=new T.Vector3()
  const nearby=$('#nearbyStops')
  const destinations=stops.map(({x,z},i)=>{
    const {name,day}=battlefieldStops[i]
    const button=document.createElement('button'),date=document.createElement('span')
    const line=document.createElement('i')
    button.dataset.site=i
    button.setAttribute('aria-label','Travel to '+name+' on July '+day+', 1863')
    date.textContent='Jul '+day
    button.append(name,date)
    nearby.append(line,button)
    button.onclick=()=>{
      const start=viewpoint()
      endTour()
      route.value=String(i)
      loadSite(i,day)
      preset('reset')
      bookmark()
      travelEra(start,1)
      canvas.focus({preventScroll:true})
    }
    return {button,line,point:new T.Vector3(x,terrain.height(x,z),z)}
  })
  // In the modern aerial keep the endpoints fixed to the elevation mesh.
  // Try the open side of each stop and omit labels that would cover controls.
  function placeDestinations(){
    nearby.hidden=$('#return1863').hidden
    if(nearby.hidden)return
    const box=canvas.getBoundingClientRect()
    const heading=document.createRange()
    heading.selectNodeContents($('section h1'))
    const title=heading.getBoundingClientRect()
    const taken=[[title.left-box.left,title.top-box.top,title.width,title.height]]
    for(const node of document.querySelectorAll('section aside small,#position,#layer,#mapOpen,#tour,#focus,#travel,#views,#survey,#landing,#landing span,#return1863,#cinema')){
      const r=node.getBoundingClientRect()
      if(r.width && r.height)taken.push([r.left-box.left,r.top-box.top,r.width,r.height])
    }
    const free=(x,y,w,h)=>x>=6 && y>=6 && x+w<=box.width-6 && y+h<=box.height-6 &&
      taken.every(([a,b,c,d])=>x+w+5<a || y+h+5<b || x>a+c+5 || y>b+d+5)
    const projected=new T.Vector3()
    for(const [i,{button,line,point}] of destinations.entries()){
      projected.copy(point).project(camera)
      const u=(1+projected.x)*box.width/2,v=(1-projected.y)*box.height/2
      line.hidden=true
      if(i===site || Math.abs(projected.z)>1 || !free(u-5,v-5,10,10)){
        button.hidden=true
        continue
      }
      button.hidden=false
      const w=button.offsetWidth,h=button.offsetHeight
      const side=u>box.width/2?1:-1
      const choices=[[side,0],[0,-1],[0,1],[-side,0],[side,-1],[side,1],[-side,-1],[-side,1]]
      let placed=false
      for(const [dx,dy] of choices){
        const left=T.MathUtils.clamp(u-w/2+dx*(w/2+21),6,box.width-6-w)
        const top=v-h/2+dy*(h/2+18)
        if(!free(left,top,w,h))continue
        const a=T.MathUtils.clamp(u,left,left+w)-u,b=T.MathUtils.clamp(v,top,top+h)-v
        const length=Math.hypot(a,b)
        if(length<13 || !free(Math.min(u,u+a),Math.min(v,v+b),Math.abs(a),Math.abs(b)))continue
        Object.assign(button.style,{left:left+'px',top:top+'px'})
        line.hidden=false
        Object.assign(line.style,{left:u+'px',top:(v-1)+'px',width:length+'px',transform:'rotate('+Math.atan2(b,a)+'rad)'})
        taken.push([left,top,w,h],[u-5,v-5,10,10])
        placed=true
        break
      }
      button.hidden=!placed
    }
  }
  function markLanding(visible){
    landing.hidden=!visible
    if(!visible)return
    camera.updateMatrixWorld()
    const a=walkDrop===null?anchor.x:x,b=walkDrop===null?anchor.z:z
    landingPoint.set(a,terrain.height(a,b),b).project(camera)
    if(Math.abs(landingPoint.x)>.85 || Math.abs(landingPoint.y)>.8 || Math.abs(landingPoint.z)>1){
      landing.hidden=true
      return
    }
    landing.style.left=(50+50*landingPoint.x)+'%'
    landing.style.top=(50-50*landingPoint.y)+'%'
    landing.style.opacity=walkDrop===null?T.MathUtils.smoothstep(radius,60,120):1-T.MathUtils.smoothstep(walkDrop,.54,.64)
    const label=walkDrop===null?locations[site].name:'Selected viewpoint'
    if(landing.firstElementChild.textContent!==label)landing.firstElementChild.textContent=label
  }
  const locateShot=storyLocator(stops,chapters,schedule)
  const map=setupMap(stops,flyTo,walkHere,blocked,boxes,sceneViews)
  $('#mapOpen').disabled=false
  $('#mapOpen').onclick=()=>{
    if(playing) endTour(true)
    stopFlight()
    map(site,day,x,z,terrain.era.value===0,yaw,moment?.id)
  }
  locations.forEach((stop,index)=>route.querySelector('optgroup').append(new Option(stop.name,index)))
  const slugs=battlefieldStops.map(stop=>stop.slug)
  const query=new URLSearchParams(location.search)
  // Start directly at the associated scene. Loading the default July 3
  // crowd first would build and discard a full battlefield on each link.
  const inspection=modelScene(query.get('model'))
  if(inspection && !query.has('place') && !query.has('arrival') && !query.has('chapter')){
    const [date,index,id,subject,seconds]=inspection
    query.set('place',slugs[index])
    query.set('day',date)
    query.set('moment',id)
    query.set('detail',subject)
    query.set('at',seconds)
  }
  const requested=slugs.indexOf(query.get('place'))
  if(requested>=0) route.value=String(requested)
  const townDetails={
    residents:['Town residents','Residents carried water and cared for wounded people around Gettysburg. These anonymous figures illustrate that work. Their clothing and route through the square are estimates.'],
    platform:['Station hospital','The passenger platform became part of the hospital. The litters and folded blankets illustrate that change of use. Their number and placement are unknown. Choose Walk to move under the canopy.'],
    depot:['Railroad station','On June 30, Union cavalry began using the station as a hospital. Wounded soldiers arrived on July 1. The station continued to serve as a hospital as control of the town changed. The platform and tracks are approximate.'],
    wills:['David Wills House','The Wills family lived on this corner. Neighbors took shelter in their cellar, and the family later cared for wounded soldiers. The façade uses the restored house as a guide. Its exterior reflects about 1889, so some details may differ from 1863.'],
    shops:['York Street shops','The 1858 county map shows where buildings faced York Street. The awnings, parcels, fabric rolls and passersby are illustrative. The displays do not identify specific businesses.'],
    street:['York Street','The 1858 county map shows shops and homes lining this road east of the square. The street runs and gaps follow the map. The buildings and passersby are illustrative.'],
    blocks:['Central Gettysburg','The 1858 map shows dense rows around the square and smaller buildings behind them. The model covers the central blocks. Individual lots and outbuildings are incomplete.']
  }
  const farmDetails={
    brian:['Abraham Brian Farm','Abraham and Elizabeth Brian fled with their five children before the battle. Like other Black residents, they faced the danger of enslavement. They returned to damaged buildings and lost crops. This view estimates how their home looked before the damage.'],
    barn:['Leister barn','A log stable and timber frame shared this barn west of the farmhouse. During the battle it served as a temporary hospital. The low roof at the south end follows evidence from an 1863 photograph.'],
    rows:['Among the rows','The farmhouse and barn stand to the east. These plants illustrate a cultivated field. The later survey cannot establish what grew here on this date.'],
    fields:['Farm fields','Look east toward the barn and house beside Taneytown Road. The field divisions follow an approximate tracing of the later Warren survey. Rail fences, planting rows and colors illustrate possible appearances.'],
    yard:['Leister farm','The barn stood west of Lydia Leister’s house. A well and garden lay beside the house, with Taneytown Road to the east. The later lot plan records their relative positions.']
  }
  let walkTimer,customOrbit=false,pausedFrame=false
  function saveCamera(){
    clearTimeout(walkTimer)
    walkTimer=setTimeout(()=>{if(mode==='walk' || mode==='plan' || customOrbit || pausedFrame || followed?.sight || followed?.line)bookmark()},150)
  }
  function bookmark(){
    clearTimeout(walkTimer)
    const url=new URL(location.href)
    const frame=pausedFrame && !running && chapter<0 && !playing
    if(frame)url.searchParams.set('at',String(sceneSeconds))
    else url.searchParams.delete('at')
    if(route.value==='auto' && !frame){
      if(!url.searchParams.has('place') && !url.searchParams.has('moment') && !query.has('at')) return
      url.searchParams.delete('place')
      url.searchParams.delete('day')
    }else{
      url.searchParams.set('place',slugs[site])
      url.searchParams.set('day',String(day))
    }
    if((frame || route.value!=='auto') && moment && moment.id!=='featured') url.searchParams.set('moment',moment.id)
    else url.searchParams.delete('moment')
    if((frame && focus.value && focus.value!=='photo' && focus.value!=='brianPhoto') || route.value!=='auto' && (['woodedClimb','defense','oakLine','oakApproach','copse','defenders','ridgeVolley','colors','formations','climber','ascent','lowerSlope','summit','wheel','earth','trench','canteen','wall','road','roadEast','crossing','passage','breach','angle','farm','redBarn','withdrawal','guidon','carriage','westernBattery','gunLine','limber','team','water','ridge','descent','crowd','pair','brianHome','brianBarn','brianLot','brianGrove','brianPhoto'].includes(focus.value) || (site===4 && townDetails[focus.value]) || (atHouse && (farmDetails[focus.value] || focus.value==='photo')) || (['horse','wagon'].includes(focus.value)))) url.searchParams.set('detail',focus.value)
    else url.searchParams.delete('detail')
    if(followed && url.searchParams.get('detail')==='formations' && !privateView)
      url.searchParams.set('figure',String(followed.id))
    else url.searchParams.delete('figure')
    if(url.searchParams.get('detail')==='formations' && moment?.id==='fences' && !followed && gapIndex)
      url.searchParams.set('gap',String(gapIndex+1))
    else url.searchParams.delete('gap')
    if(url.searchParams.has('figure') && followed?.march)url.searchParams.set('march','1')
    else url.searchParams.delete('march')
    if(url.searchParams.has('march') && followed?.overhead)url.searchParams.set('ranks','1')
    else url.searchParams.delete('ranks')
    if(url.searchParams.has('march') && followed?.line)
      url.searchParams.set('line',followed.line.map(n=>n.toFixed(5)).join(','))
    else url.searchParams.delete('line')
    if(url.searchParams.has('figure') && followed?.sight)
      url.searchParams.set('eyes',followed.sight.map(n=>n.toFixed(5)).join(','))
    else url.searchParams.delete('eyes')
    if(mode==='flight' && terrain.era.value===0 && route.value!=='auto') url.searchParams.set('view','aerial')
    else if(['plan','walk'].includes(mode) && route.value!=='auto') url.searchParams.set('view',mode)
    else if(['plan','walk','aerial'].includes(url.searchParams.get('view'))) url.searchParams.delete('view')
    if(mode==='plan' && route.value!=='auto')url.searchParams.set('pin',[x,z,radius].map(n=>n.toFixed(5)).join(','))
    else url.searchParams.delete('pin')
    const orbitSaved=chapter<0 && (!['passage','descent'].includes(focus.value) || customOrbit) && ((customOrbit && mode===null && route.value!=='auto') ||
      (frame && (mode===null || mode==='view' || mode==='reset')))
    if(orbitSaved && focus.value==='trench' && customOrbit)
      url.searchParams.set('station',[(moment?.defense?'gap':'')+station.value,+standing,+facingSlope].join(','))
    else url.searchParams.delete('station')
    if(orbitSaved)url.searchParams.set('orbit',orbitString(x,z,yaw,pitch,radius,eyeHeight))
    else url.searchParams.delete('orbit')
    if(mode==='walk' && route.value!=='auto')url.searchParams.set('pose',walkString(x,z,yaw,pitch))
    else url.searchParams.delete('pose')
    if(orbitSaved || (frame && comparingSubject()) || (['walk','plan'].includes(mode) && route.value!=='auto')){
      if(terrain.era.value<1) url.searchParams.set('blend',String(Math.round(100*terrain.era.value)))
      else url.searchParams.delete('blend')
    }else{
      url.searchParams.delete('blend')
    }
    // A walk can become a plan or orbit without changing position.
    // Keep the location out of every camera URL for this page session.
    if(privateView)for(const key of ['pin','pose','orbit','view','blend'])url.searchParams.delete(key)
    if(url.href!==location.href) history.replaceState(history.state,'',url)
  }
  $('#plan').disabled=false
  route.disabled=false
  let eyeHeight=1.2
  const details={
    climber:['Follow a soldier',null],
    lowerSlope:['Lower slope',[-64,3,1.12,1.1,20,.48]],
    ascent:['Uphill advance',[-22,3,1.16,2.31,10,.23]],
    summit:['Western slope',[0,0,1.1,1.25,10,.24]],
    residents:['Town residents',null],
    withdrawal:['Through town',[-7,-1,1.43,.54,15,.16]],
    platform:['Hospital platform',[depot.x+9,depot.z,.94,1.58,9.4,.025]],
    depot:['Railroad station',[depot.x,depot.z,5.62,-2.13,25,.14]],
    wills:['Wills house',[35,14,5.2,-2.16,32]],
    shops:['Shopfronts',[47.2,-8.7,2.02,.57,8.3,.088]],
    street:['York Street',[60,0,2.35,-Math.PI/2,35,.035]],
    blocks:['Town blocks',[0,0,1.6,.06,178,1.07]],
    photo:['Compare photo',[0,0,2.05,-.48,16]],
    brianGrove:['Ziegler’s Grove',[.4,-22,3.65,0,12,-.04]],
    brianPhoto:['1863 photo',[-1.1,2.39,4.93,1.146,28.5,.028]],
    brianHome:['Brian house',[0,0,1.89,.102,14,.14]],
    brianBarn:['Brian barn',[brianBarn.x-brian.x,brianBarn.z-brian.z,3.2,.54,22,.19]],
    brianLot:['House and barn',[-15.5,4.8,2,.12,42,.68]],
    brian:['Brian farm',[brian.x,brian.z,1.89,-.51,14,.14]],
    barn:['Leister barn',[barn.x,barn.z,2.65,1.02,18]],
    rows:['Among the rows',[-112,39,1.34,-1.32,6,.046]],
    fields:['Farm fields',[-114,35,3,-1.35,132,.39]],
    yard:['Farmyard',[-29,4,1.45,.08,69,.64]],
    house:['Leister house',[0,0,2.05,.48,16]],
    person:['Soldier',null],
    wheel:['Wagon wheel',[-8.86,2.03,.66,-1.87,1.92,.08]],
    wagon:['Covered wagon',[-8,1,1.18,-1.05,5.4]],
    horse:['Horse',[-8,4.4,1.28,-.93,4.3]],
    farm:['McClean house',[mcHouse.x,mcHouse.z,3.7,.32,19,.165]],
    redBarn:['McClean barn',[mcBarn.x,mcBarn.z,4.1,1.02,31,.19]],
    pair:['Two soldiers',null],
    woodedClimb:['Wooded slope',[-2.1,-14.2,1.11,-.32,7.5,.18]],
    defense:['East slope',[.4,.24,.76,1.18,6.2,.21]],
    canteen:['Canteen',[...canteenSpot,.046,-1.25,.5,1.09]],
    trench:['Trench view',[.5,.03,.08,-1.43,4.26,.045]],
    earth:['Earthwork',[0,-.24,.55,2.14,5.2]],
    descent:['Field descent',null],
    road:['Emmitsburg Rd',roadView],
    roadEast:['Beyond the road',roadEast],
    copse:['Copse of Trees',[copse.north,copse.east,1.68,.33,22,.17]],
    defenders:['Union line',[62,-.23,1.08,-.92,8.5,.24]],
    ridgeVolley:['Fire at the wall',[.2,-.55,1.16,1.06,9.1,.165]],
    oakLine:['Oak Ridge wall',[-20,64,1.05,1.12,10,.26]],
    oakApproach:['Iverson’s approach',[-67,40,1.24,1.06,16,.23]],
    formations:['Formation shift',[-28,-64,0,-Math.PI/2,174,1.569]],
    crowd:['Across the fields',null],
    passage:['Wall advance',null],
    crossing:['Over the wall',[.35,-.95,1.09,1.14,10,.35]],
    breach:['Beyond the wall',[10.8,26.05,0,.515-Math.PI/2,59,1.09]],
    angle:['The Angle',[142,-2.6,1,-.76,24,.47]],
    guidon:['Union guidon',null],
    colors:['Color bearer',null],
    water:['Water carrier',null],
    team:['Horse team',[limberAxle.north,limberAxle.east+6.15,1.1,.86,11.8,.33]],
    limber:['Limber',[westernGuns[0].north,westernGuns[0].east-13.24,.73,-2.33,5.5,.26]],
    gunLine:['Gun line',[82.4,-1155,1.2,-1.94,24,.23]],
    westernBattery:['Seminary Ridge',[westernGuns[0].north,westernGuns[0].east-.6,1.1,-2.48,10,.195]],
    carriage:['Artillery carriage',[8.8,2.21,.69,1.21,3.85,.22]],
    ridge:['Ridge panorama',[6,1,1.2,1.06,13,.18]],
    wall:['Stone wall',[3,-1,.91,2.4,4.2]]
  }
  // The same local coordinates drive the preview marker and the orbit.
  function sceneViews(index,date,period){
    const stop=stops[index]
    const fixed=['oakLine','oakApproach','farm','redBarn','defense','woodedClimb',
      'earth','trench','summit','lowerSlope','ascent','withdrawal','street','shops',
      'wills','depot','platform','brianHome','brianBarn','brianGrove','barn','yard',
      'road','roadEast','westernBattery','gunLine','limber','team','carriage','ridge',
      'ridgeVolley','crossing','defenders','breach','angle','copse','wall']
    return sceneOptions(index,date,period).filter(id=>fixed.includes(id)).map(id=>{
      const [label,[a,b]]=details[id]
      const topic=evidenceTopic(index,date,period?.id,id,'field')
      return {id,label,place:detailPlace(id)??stop.name,description:evidenceNotes[topic][1],x:stop.x+(index===1?-b:index===2?b:a),
        z:stop.z+(index===1?a:index===2?-a:b)}
    })
  }
  function updateSubject(point,initial){
    const [a,b,h,angle,distance]=point
    x=anchor.x+(site===1?-b:site===2?b:a)
    z=anchor.z+(site===1?a:site===2?-a:b)
    if(site===2 && [details.wagon[1],details.wheel[1],details.horse[1]].includes(point)){
      x+=ridgeWagonOffset
      if(point===details.wagon[1])x+=1.55
    }
    eyeHeight=h
    if(initial){
      yaw=angle+siteYaw(site)
      pitch=point[5]??.08
      radius=point===details.brianLot[1]?Math.max(42,60/(canvas.clientWidth/canvas.clientHeight)):point===details.yard[1]?Math.max(distance,86/camera.aspect):distance
      if(point===details.farm[1] || point===details.redBarn[1]){
        radius=Math.max(distance,(point===details.farm[1]?13.4:26)/camera.aspect)
        if(camera.aspect<1.1)eyeHeight-=.76*(1-T.MathUtils.smoothstep(camera.aspect,.7,1.1))
      }
      if(point===details.depot[1])radius=Math.max(distance,20/camera.aspect)
      if(site===2 && point===details.wagon[1])radius=Math.max(7.1,8.1/camera.aspect)
      if(site===2 && point===details.horse[1])radius=Math.max(distance,4.6/camera.aspect)
      if(point===details.wheel[1])radius=Math.max(distance,1.78/camera.aspect)
      if(point===details.copse[1])radius=Math.max(distance,26/camera.aspect)
      if(point===details.defenders[1])radius=Math.max(distance,9/camera.aspect)
      if(point===details.ridgeVolley[1])radius=Math.max(distance,8.5/camera.aspect)
      if(point===details.crossing[1])radius=Math.max(distance,10/camera.aspect)
      if(point===details.breach[1])radius=Math.max(distance,74/camera.aspect)
      if(point===details.gunLine[1]){
        const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight)
        const portrait=1-T.MathUtils.smoothstep(aspect,.95,1.65)
        pitch-=.126*portrait
        yaw+=.109*portrait
        x+=4.6*portrait
        eyeHeight-=.48*portrait
      }
      if(point===details.team[1])radius=Math.max(distance,14.6/(canvas.clientWidth/Math.max(1,canvas.clientHeight)))
      if(point===details.limber[1]){
        const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight)
        radius=Math.max(distance,6.55/aspect)
        pitch-=.055*(1-T.MathUtils.smoothstep(aspect,.95,1.6))
      }
      if(point===details.westernBattery[1])radius=Math.max(distance,9/camera.aspect)
      if(point===details.carriage[1])radius=Math.max(distance,4.78/camera.aspect)
      if(point===details.ridge[1]){
        const wide=T.MathUtils.smoothstep(canvas.clientWidth/Math.max(1,canvas.clientHeight),1.05,1.8)
        radius+=8*wide
        pitch+=.09*wide
        yaw-=.22*wide
      }
      if(site===0 && day!==3 && (point===details.horse[1] || point===details.wagon[1])){
        const aspect=canvas.clientWidth/Math.max(1,canvas.clientHeight)
        radius=Math.max(distance+1.1,7.6/aspect)
        eyeHeight=point===details.wagon[1]?1.37:1.13
      }
    }
  }
  // Follow a single walker from formation scale to a shoulder-height
  // portrait. Ease the logarithm of distance for a steady apparent zoom.
  function followDescent(seconds){
    const [a,b,h]=crowdPoint()
    const u=T.MathUtils.smoothstep(seconds,0,length)
    const rise=1-u
    const wide=T.MathUtils.smoothstep(camera.aspect,.68,1.85)
    const radius=(3.7-1.05*wide)*Math.pow(63/(3.7-1.05*wide),rise)
    const pitch=T.MathUtils.lerp(Math.asin(.58/radius),.746,rise)
    updateSubject([a,b,h+.055*u,.22+1.08*rise,radius,pitch],true)
  }
  function followPassage(){
    const [north,east]=passageCenter()
    const t=displayTime()
    const sweep=T.MathUtils.smoothstep(t,0,17)
    const approach=T.MathUtils.smoothstep(t,0,12)
    const pullBack=T.MathUtils.smoothstep(t,17,24)
    const distance=Math.max(9,9.4/camera.aspect)+10*(1-approach)+3*pullBack
    updateSubject([north,east+.55,1.05,2.66-1.57*sweep,distance,
      .32+.31*(1-approach)+.16*pullBack],!customOrbit)
  }
  const station=$('#station'),rise=$('#rise'),across=$('#across')
  let standing=false,facingSlope=false
  function stationLabels(){
    rise.textContent=standing?'Crouch':'Stand'
    across.textContent=facingSlope?'Look along':'Face slope'
  }
  function resetStation(){
    standing=facingSlope=false
    const occupied=site===1 && moment?.defense
    station.min=occupied?0:-5
    station.max=occupied?hillGaps.length-1:5
    station.step=occupied?1:.05
    station.value=occupied?1:-3.7
    $('label[for=station]').textContent=occupied?'Between defenders':'Along trench'
    stationLabels()
  }
  function placeObserver(){
    stationLabels()
    route.value=String(site)
    // Aim two metres ahead so normal drag and zoom can resume from here.
    const along=moment?.defense?hillGaps[station.valueAsNumber]:station.valueAsNumber
    const depth=moment?.defense ? .10 : .45
    const east=anchor.x-depth, south=anchor.z+along
    yaw=facingSlope?-Math.PI/2:-Math.PI+(moment?.defense ? .28 : 0)
    pitch=0
    radius=2
    x=east-radius*Math.sin(yaw)
    z=south-radius*Math.cos(yaw)
    eyeHeight=terrain.soilHeight(along,depth)+(standing?1.68:1.04)-terrain.height(x,z)-(facingSlope?.09:.22)
    customOrbit=true
    bookmark()
    schedule()
  }
  station.oninput=placeObserver
  rise.onclick=()=>{standing=!standing;placeObserver()}
  across.onclick=()=>{facingSlope=!facingSlope;placeObserver()}
  function releaseRank(){
    const extended=followed?.march
    followed=rankView=null
    if(extended)seek(Math.min(sceneSeconds,length))
  }
  function clearFocus(){
    releaseRank()
    const farm=!!(['copse','defenders','ridgeVolley','colors','wagon','horse'].includes(focus.value) || focus.value==='guidon' || focus.value==='breach' || focus.value==='trench' || focus.value==='carriage' || ['westernBattery','gunLine','limber'].includes(focus.value) || focus.value==='wheel' || focus.value==='farm' || focus.value==='redBarn' || farmDetails[focus.value] || townDetails[focus.value] || focus.value==='pair')
    const team=['woodedClimb','defense','oakLine','oakApproach','copse','defenders','ridgeVolley','colors','formations','climber','ascent','lowerSlope','summit','wheel','earth','trench','canteen','wall','road','roadEast','crossing','passage','breach','angle','farm','redBarn','withdrawal','guidon','carriage','westernBattery','gunLine','limber','team','water','ridge','descent','crowd','pair','brianHome','brianBarn','brianLot','brianGrove','brianPhoto'].includes(focus.value) || ['horse','wagon'].includes(focus.value)
    focus.value=''
    if(team) bookmark()
    if(farm){
      bookmark()
      blend(terrain.era.value)
    }
    eyeHeight=1.2
  }
  const run=$('#run'),time=$('#time'),counter=$('#counter')
  const nextScene=$('#nextScene')
  const length=time.max*1
  let sceneSeconds=0,lastTick=0,nextTick=0,running=!reduced.matches
  // A selected figure spans both halves of the advance. Keep the URL,
  // sound and scene builders on their original 12-second local clocks.
  const trackingRank=()=>followed && !followed.overhead && focus.value==='formations' && chapter<0 && !playing
  const linkedAdvance=()=>(trackingRank() && moment?.id!=='fences') || (focus.value==='passage' && chapter<0 && !playing)
  const sceneLimit=()=>followed?.march?(followed.until??followed.walker.arrival):length
  const timeLimit=()=>linkedAdvance()?2*length:sceneLimit()
  // Shared environment clock also applies to a standalone crossing link.
  const sceneOffset=()=>moment?.id==='crossing'?length:0
  const displayTime=()=>sceneSeconds+(linkedAdvance()?sceneOffset():0)
  function seekDisplay(seconds,continuous=false){
    if(!linkedAdvance())return seek(seconds,continuous)
    const second=seconds>=length
    const local=second?Math.min(length,seconds-length):seconds
    const id=second?'crossing':'featured'
    if(moment.id===id)return seek(local,continuous)
    const selected=followed,overview=rankView,play=running,paused=pausedFrame
    const detail=focus.value
    loadSite(site,day,id)
    focus.value=detail
    if(detail==='formations'){
      followed=rankById(selected.id)
      followed.sight=selected.sight
      rankView=overview
    }
    running=play
    pausedFrame=paused
    seek(local,continuous)
    blend(1)
    bookmark()
  }
  function showTime(){
    const available=!crossing && radius<(focus.value==='formations'?200:100) && terrain.era.value===1 && !playing && !elapsed && chapter<0
    run.disabled=time.disabled=!available
    const now=displayTime(),end=timeLimit()
    if(+time.max!==end)time.max=end
    run.textContent=now>=end?'Replay':running && available?'Pause':'Play'
    const road=moment?.id==='fences'
    nextScene.hidden=!(available && now>=end && !linkedAdvance() && site===2 && day===3 &&
      (road || moment?.advance) && $('#backStory').hidden)
    if(!nextScene.hidden){
      const label=road?'Wall advance →':'Over the wall →'
      if(nextScene.textContent!==label)nextScene.textContent=label
    }
    time.value=now
    const play=$('#cinemaPlay')
    play.hidden=!playing && !elapsed && chapter<0 && !available
    play.textContent=playing?'Pause':elapsed || chapter>=0?'Resume':run.textContent
    counter.textContent=clockLabel(now*1000)+' / '+clockLabel(end*1000)
  }
  let continuousStep=false
  function seek(seconds,continuous=false){
    continuousStep=continuous
    sceneSeconds=T.MathUtils.clamp(seconds,0,sceneLimit())
    sway(sceneSeconds+sceneOffset())
    animateFigures(sceneSeconds)
    if(followed && focus.value==='formations' && terrain.era.value===1)updateSubject(rankSubject(),false)
    if(focus.value==='water' && terrain.era.value===1)updateSubject(waterPoint(),false)
    if(displayTime()>=timeLimit())running=false
    renderer.shadowMap.needsUpdate=true
    showTime()
    schedule()
  }
  $('#firingFlashes').onchange=e=>{
    showFlashes(e.target.checked)
    animateFigures(sceneSeconds)
    schedule()
  }
  run.onclick=()=>{
    if(displayTime()>=timeLimit())seekDisplay(0)
    running=!running
    pausedFrame=!running
    bookmark()
    nextTick=lastTick=performance.now()
    showTime()
  }
  time.oninput=()=>{
    running=false
    seekDisplay(time.valueAsNumber)
    pausedFrame=true
    bookmark()
  }
  reduced.addEventListener('change',()=>{
    running=!pausedFrame && !reduced.matches && displayTime()<timeLimit()
    showTime()
  })
  let tourFrame,elapsed=0,playing=false,chapter=-1
  // Modern memorials, independent of the illustrative wall and actor paths.
  // Published coordinates are rounded to tenths of an arcsecond.
  const markers=$('#wallMarkers')
  const memorials=[[46.8,10.6],[47.5,9]].map(([lat,lon],i)=>{
    const p=project(39+48/60+lat/3600,-77-14/60-lon/3600)
    return {node:markers.children[i],position:new T.Vector3(p.x,terrain.height(p.x,p.z),p.z)}
  })
  const projection=new T.Vector3()
  // Project a short segment from the center rank of each main group.
  // Instance +Z is the heading. The last, dispersed group has no common front.
  const arrows=$('#formationArrows')
  const ranks=document.createElement('canvas')
  ranks.style.inset='0'
  const ink=ranks.getContext('2d')
  const vectors=Array.from({length:14},()=>arrows.appendChild(document.createElement('i')))
  const rankPoint=new T.Vector3(),toClip=new T.Matrix4()
  const picks=[]
  const fieldLabel=canvas.getAttribute('aria-label')
  const roadGap=$('#roadGap')
  const roadRanks=()=>focus.value==='formations' && moment?.id==='fences'
  const waveSection=$('#waveSection')
  waveSection.add(new Option('Other ranks',''))
  waveSection.options[0].disabled=true
  for(let section=0;section<6;section++){
    for(let wave=0;wave<2;wave++){
      const id=36+72*section+36*wave+17
      waveSection.add(new Option('Section '+(section+1)+' · '+(wave?'Rear':'Front'),String(id)))
    }
  }
  const gapFor=choice=>choice.walker.roadSide?Math.floor(choice.id/12):Math.floor(choice.walker.section/2)
  waveSection.onchange=()=>{
    if(!waveSection.value)return
    const choice=rankById(Number(waveSection.value))
    if(!choice)return
    route.value=String(site)
    if(!followed)rankView=viewpoint()
    followed=choice
    followed.march=true
    openMarchMap()
  }
  let gapIndex=0
  function gapView(i){
    gapIndex=i
    waveSection.value=''
    roadGap.textContent='Gap '+(i+1)+' of '+roadGaps.length+' →'
    return [...roadGaps[i],0,-Math.PI/2,34,1.569]
  }
  roadGap.onclick=()=>{
    customOrbit=false
    route.value=String(site)
    const next=followed?.walker?.section!==undefined?gapIndex:(gapIndex+1)%roadGaps.length
    if(followed?.overhead){
      const selected=rankById(next*12+followed.id%12)
      selected.march=true
      selected.sight=followed.sight
      followed=selected
      openMarchMap()
    }else updateSubject(gapView(next),true)
    bookmark()
    schedule()
  }
  function eachRank(emit){
    if(!roadRanks())return formationPositions(emit)
    marchPositions(emit)
  }
  function rankSubject(){
    const {data,index}=followed
    if(followed.line){
      const {north,east}=followed.walker.post
      return [north,east,1.63,0,1.96,.21]
    }
    if(followed.overhead)return [data[index],data[index+2],0,-Math.PI/2,32,1.569]
    // The final column of the moving body transform gives the position.
    // Look back along its local forward axis, even for oblique groups.
    const yaw=Math.atan2(data[index-4],data[index-2])
    const stature=Math.hypot(data[index-8],data[index-7],data[index-6])
    const north=data[index],east=data[index+2]
    const climbs=followed.wallPassage!=null
    followed.rise=climbs?Math.max(0,data[index+1]-terrain.height(anchor.x+east,anchor.z-north)):0
    return [north,east,(climbs?1:1.28)*stature+followed.rise,yaw+.17,climbs?3.3:1.96,climbs?.42:.21]
  }
  // Choose a sightline once at selection, without jolting the camera
  // between neighbours as the ranks move. Prefer a frontal portrait.
  function rankPortrait(){
    const point=rankSubject()
    const options=[0,-.34,.32,-.63,.6,-.92,.89].map(turn=>{
      const bearing=point[3]+turn
      return {bearing,x:Math.sin(bearing),z:Math.cos(bearing),cost:Math.abs(turn)*.23}
    })
    eachRank((data,k)=>{
      const dx=data[k]-point[0],dz=data[k+2]-point[1]
      if(dx*dx+dz*dz>6.25)return
      for(const view of options){
        const depth=dx*view.x+dz*view.z
        if(depth<.22 || depth>2.25)continue
        const side=Math.abs(dx*view.z-dz*view.x)
        view.cost+=1-T.MathUtils.smoothstep(side,.23,.88)
      }
    })
    point[3]=options.reduce((best,v)=>v.cost<best.cost?v:best).bearing
    return point
  }
  function rankById(id){
    let n=0,choice
    eachRank((data,index,union,wallPassage,source,walker)=>{
      if(n++===id)choice={data,index,union,id,wallPassage,source,walker}
    })
    return choice
  }
  function followRank(id,restore=false){
    const choice=rankById(id)
    if(!choice)return
    if(followed?.overhead){
      choice.march=true
      choice.until=sceneSeconds>choice.walker.arrival?followed.until:choice.walker.arrival
    }
    if(roadRanks()){
      if(!choice.walker.roadSide)choice.march=true
      const initial=gapView(gapFor(choice))
      if(restore || choice.march)updateSubject(initial,true)
    }
    rankView=viewpoint()
    followed=choice
    if(!restore){
      running=false
      pausedFrame=true
      route.value=String(site)
    }
    updateSubject(rankPortrait(),true)
    blend(1)
    bookmark()
    schedule()
  }
  function selectCrossing(){
    let n=0,id
    eachRank((data,index,union,wallPassage)=>{
      if(wallPassage===3)id=n
      n++
    })
    if(id===undefined)return false
    followRank(id)
    return true
  }
  const backToRoad=$('#backToRoad')
  function lastArrival(){
    let latest=0
    eachRank((data,index,union,passage,source,actor)=>{latest=Math.max(latest,actor.arrival)})
    return latest
  }
  function openMarchMap(){
    // All three files share a time axis. A shorter route stays at its
    // destination while the others are still approaching the ridge.
    followed.until=lastArrival()
    showTime()
    followed.line=null
    followed.overhead=true
    gapIndex=gapFor(followed)
    const {section,wave,roadSide}=followed.walker
    waveSection.value=roadSide?'':String(36+72*section+36*wave+17)
    roadGap.textContent=roadSide?'Group '+(gapIndex+1)+' of '+roadGaps.length+' →':'Road group '+(gapIndex+1)
    updateSubject(rankSubject(),true)
    blend(1)
    bookmark()
    schedule()
  }
  backToRoad.onclick=()=>{
    const initial=gapView(gapIndex)
    releaseRank()
    updateSubject(initial,true)
    blend(1)
    bookmark()
    schedule()
  }
  $('#followCrossing').onclick=()=>{
    if(followed?.overhead){
      const {id,sight}=followed
      followRank(id)
      followed.sight=sight??[0,-.07,1]
      bookmark()
      canvas.focus({preventScroll:true})
      return
    }
    if(roadRanks()){
      followRank(gapIndex*12+4)
      rankEye.click()
      canvas.focus({preventScroll:true})
      return
    }
    if(!selectCrossing())return
    // See the feet meet the stones and leave room for the adjacent file.
    yaw=siteYaw(site)+.72
    pitch=.57
    radius=4.35
    seekDisplay(10)
    bookmark()
    canvas.focus({preventScroll:true})
  }
  const lineView=$('#lineView')
  lineView.onclick=()=>{
    if(!followed?.march || followed.overhead)return
    followed.line=followed.line?null:[0,0,1]
    updateSubject(rankSubject(),false)
    blend(1)
    bookmark()
    schedule()
  }
  const march=$('#march')
  march.onclick=()=>{
    if(!followed?.source.march)return
    followed.march=!followed.march
    seek(sceneSeconds)
    blend(1)
    bookmark()
    schedule()
  }
  rankEye.onclick=()=>{
    if(!trackingRank())return
    followed.sight=followed.sight?null:[0,-.07,1]
    bookmark()
    schedule()
  }
  backToRanks.onclick=()=>{
    if(!rankView)return
    if(followed?.march){
      openMarchMap()
      canvas.focus({preventScroll:true})
      return
    }
    ;({x,z,yaw,pitch,radius,eyeHeight}=rankView)
    releaseRank()
    blend(1)
    bookmark()
    canvas.focus({preventScroll:true})
    schedule()
  }
  function pickRank(x,y,limit){
    let nearest,dist=limit*limit
    for(let k=0;k<picks.length;k+=3){
      const d=(picks[k]-x)**2+(picks[k+1]-y)**2
      if(d<dist){dist=d;nearest=picks[k+2]}
    }
    if(nearest!==undefined)followRank(nearest)
  }
  function drawRanks(w,h){
    const scale=Math.min(2,devicePixelRatio)
    const width=Math.round(w*scale),height=Math.round(h*scale)
    if(ranks.width!==width || ranks.height!==height){
      ranks.width=width
      ranks.height=height
    }
    ink.setTransform(scale,0,0,scale,0,0)
    ink.clearRect(0,0,w,h)
    // Preserve the smoke beneath the diagram and fade the diagram as
    // the camera lowers. Each dot shares its figure's current ground point.
    const opacity=T.MathUtils.smoothstep(pitch,.56,1.15)*(roadRanks()?T.MathUtils.smoothstep(radius,14,25):T.MathUtils.smoothstep(radius,45,90))
    picks.length=0
    if(!opacity)return
    toClip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(field.matrixWorld)
    const r=roadRanks()?T.MathUtils.clamp(.32*h/radius,3,6):T.MathUtils.clamp(.43*h/radius,1.12,2.1)
    ink.globalAlpha=.9*opacity
    if(followed?.overhead)drawMarch(w,h)
    const dots=[new Path2D(),new Path2D()]
    let id=-1
    eachRank((data,index,union,passage,source,walker)=>{
      id++
      if(walker && !walker.roadSide && !followed?.overhead)return
      rankPoint.fromArray(data,index).applyMatrix4(toClip)
      if(Math.abs(rankPoint.z)>1 || Math.abs(rankPoint.x)>1 || Math.abs(rankPoint.y)>1)return
      const x=(1+rankPoint.x)*w*.5,y=(1-rankPoint.y)*h*.5
      picks.push(x,y,id)
      const path=dots[union?1:0]
      path.moveTo(x+r,y)
      path.arc(x,y,r,0,Math.PI*2)
    })
    ink.globalAlpha=.9*opacity
    ink.strokeStyle='#241b16'
    ink.lineWidth=1.14
    for(const [side,path] of dots.entries()){
      ink.stroke(path)
      ink.fillStyle=side?'#87d7ff':'#ffbe84'
      ink.fill(path)
    }
    if(followed?.overhead){
      for(let i=0;i<picks.length;i+=3)if(picks[i+2]===followed.id){
        ink.beginPath()
        ink.arc(picks[i],picks[i+1],r+3,0,Math.PI*2)
        ink.lineWidth=4
        ink.strokeStyle='#12242b'
        ink.stroke()
        ink.lineWidth=2
        ink.strokeStyle='white'
        ink.stroke()
      }
    }
  }
  const pathFrame=new T.Matrix4()
  function drawMarch(w,h){
    const actor=followed.walker
    const end=actor.steps*actor.length
    // Read the eased travel from the body in its current tangent frame.
    // This also handles the short initial and final weight transfers.
    const start=actor.phaseStep>=actor.steps+1?end:T.MathUtils.clamp(rankPoint.setFromMatrixPosition(actor.body)
      .applyMatrix4(pathFrame.copy(actor.origin).invert()).z,0,end)
    const remaining=Math.ceil(end-start-.001)
    ink.save()
    ink.beginPath()
    for(let d=start;;d=Math.min(d+2,end)){
      rankPoint.set(0,0,d).applyMatrix4(actor.march?actor.march.frame(d,pathFrame):actor.origin)
      rankPoint.y=terrain.height(anchor.x+rankPoint.z,anchor.z-rankPoint.x)
      rankPoint.applyMatrix4(toClip)
      ink.lineTo((1+rankPoint.x)*w*.5,(1-rankPoint.y)*h*.5)
      if(d===end)break
    }
    ink.setLineDash([6,5])
    ink.lineWidth=3
    ink.strokeStyle='#142229'
    ink.stroke()
    ink.lineWidth=1.5
    ink.strokeStyle='#fff2ce'
    ink.stroke()
    ink.setLineDash([])
    const caption=remaining>0?remaining+' m left':'Route complete'
    ink.font='600 12px system-ui'
    ink.textAlign='center'
    ink.textBaseline='middle'
    const box=ink.measureText(caption).width+18
    // Keep the distance outside the central rows of selectable dots.
    const cx=w<700?w-box*.5-14:w*.5,y=w<700?99:32
    ink.fillStyle='#101d22ec'
    ink.beginPath()
    ink.roundRect(cx-box*.5,y-12,box,24,5)
    ink.fill()
    ink.fillStyle='#fff2ce'
    ink.fillText(caption,cx,y)
    ink.restore()
  }
  const startPoint=new T.Vector3(),endPoint=new T.Vector3()
  function placeFormations(){
    backToRanks.hidden=!followed || !!followed.overhead || focus.value!=='formations' || crossing || chapter>=0 || terrain.era.value<1
    lineView.hidden=backToRanks.hidden || !followed?.march
    lineView.setAttribute('aria-pressed',String(!!followed?.line))
    const title=followed?.line?'Back to march':'Union line'
    if(lineView.textContent!==title)lineView.textContent=title
    rankEye.hidden=backToRanks.hidden || !!followed?.line
    march.hidden=backToRanks.hidden || !!followed?.line || !followed?.source.march
    march.setAttribute('aria-pressed',String(!!followed?.march))
    rankEye.setAttribute('aria-pressed',String(!!followed?.sight))
    const roadMode=roadRanks()
    roadGap.hidden=waveSection.hidden=!roadMode
    backToRoad.hidden=!followed?.overhead
    const labelText=roadMode?'Follow at eye level':'Follow a wall crossing'
    if($('#followCrossing').textContent!==labelText)$('#followCrossing').textContent=labelText
    arrows.hidden=(!!followed && !followed.overhead) || focus.value!=='formations' || crossing || chapter>=0 || terrain.era.value<1 || pitch<=.56 || radius<=(roadMode?14:45) || radius>200
    const label=!arrows.hidden?fieldLabel+' Press Enter to follow the soldier nearest the center.':
      !backToRanks.hidden?fieldLabel+' Press Escape to return to the formation map.':fieldLabel
    if(canvas.getAttribute('aria-label')!==label)canvas.setAttribute('aria-label',label)
    if(arrows.hidden){
      if(ranks.parentNode)ranks.remove()
      return
    }
    if(!ranks.parentNode)arrows.prepend(ranks)
    const w=canvas.clientWidth,h=canvas.clientHeight
    drawRanks(w,h)
    if(roadMode){
      for(const node of vectors)node.hidden=true
      return
    }
    const data=field.getObjectByName('Distant figures').instanceMatrix.array
    for(let g=0;g<vectors.length;g++){
      const node=vectors[g]
      const k=16*(108*g+36+12+6)
      startPoint.fromArray(data,k+12)
      endPoint.fromArray(data,k+8).multiplyScalar(8).add(startPoint)
      startPoint.applyMatrix4(field.matrixWorld).project(camera)
      endPoint.applyMatrix4(field.matrixWorld).project(camera)
      node.hidden=Math.abs(startPoint.x)>.81 || Math.abs(startPoint.y)>.67 || Math.abs(startPoint.z)>1
      if(node.hidden)continue
      const angle=Math.atan2((startPoint.y-endPoint.y)*h,(endPoint.x-startPoint.x)*w)
      node.style.left=(1+startPoint.x)*50+'%'
      node.style.top=(1-startPoint.y)*50+'%'
      node.style.transform='rotate('+angle+'rad)'
    }
  }
  function placeMemorials(){
    markers.hidden=focus.value!=='breach' || crossing || playing || chapter>=0
    if(markers.hidden)return
    const width=canvas.clientWidth
    let previous
    for(const {position,node} of memorials){
      projection.copy(position).project(camera)
      node.hidden=Math.abs(projection.x)>.96 || Math.abs(projection.y)>.86 || Math.abs(projection.z)>1
      if(node.hidden)continue
      const px=(projection.x+1)*width/2
      const label=node.firstElementChild
      const w=label.offsetWidth
      const left=T.MathUtils.clamp(px-w/2,5,width-w-5)
      const overlap=previous && left<previous.end+4 && left+w>previous.start-4
      node.classList.toggle('below',!!overlap && Math.abs(previous.y-projection.y)*canvas.clientHeight<62)
      label.style.setProperty('--label-x',(left-px+12)+'px')
      previous={start:left,end:left+w,y:projection.y}
      node.style.left=(projection.x+1)*50+'%'
      node.style.top=(1-projection.y)*50+'%'
    }
  }
  function draw(){
    if(site===1)$('#survey').hidden=focus.value!=='earth' || terrain.era.value!==1
    showTime()
    // Re-evaluate directed cameras on resize even in a paused blend.
    // In particular, the passage camera depends on the final aspect ratio.
    const trackSubject=terrain.era.value===1 || (pausedFrame && comparingSubject())
    if(followed && focus.value==='formations' && trackSubject)updateSubject(rankSubject(),false)
    if(focus.value==='passage' && trackSubject)followPassage()
    if(focus.value==='descent' && !customOrbit && trackSubject) followDescent(sceneSeconds)
    if(focus.value==='colors' && trackSubject)updateSubject(colorsPoint(camera.aspect),false)
    if(focus.value==='water' && trackSubject)updateSubject(waterPoint(),false)
    if(focus.value==='crowd' && trackSubject) updateSubject(crowdPoint(),false)
    if(['person','residents','climber'].includes(focus.value) && trackSubject) updateSubject(figurePoint(site+1),false)
    const followingTeam=site===0 && ['horse','wagon','wheel'].includes(focus.value) && trackSubject
    if(followingTeam){
      const teamOffset=focus.value==='wagon' && day!==3?1.34:0
      z=anchor.z+details[focus.value][1][1]+teamOffset+wagonTravel(sceneSeconds)
    }
    const ground=terrain.height(x,z)
    const walking=mode==='walk'
    const onFoot=walking && !crossing && walkDrop===null && !playing
    handset.show(onFoot)
    live.show(onFoot && terrain.era.value===1)
    const sight=trackingRank() && (followed.line || followed.sight)
    const r=walking?0:radius*Math.cos(pitch)
    const cx=x+r*Math.sin(yaw),cz=z+r*Math.cos(yaw)
    const altitude=site===1 && walking && day>=2 && moment?.works!==false?
      T.MathUtils.lerp(ground,terrain.soilHeight(z-anchor.z,anchor.x-x),terrain.era.value):
      site===4 && walking?ground+platformLift(x-anchor.x,z-anchor.z)*terrain.era.value:ground
    // Crouched viewpoint inside the cut. Use the same triangle surface
    // as the loose material, including the transition to the aerial photo.
    const inside=site===1 && focus.value==='trench' && !walking
    $('#trenchControls').hidden=!inside || terrain.era.value!==1 || playing || chapter>=0 || !!crossing
    const liftOverWall=trackingRank()?followed.rise:0
    const orbitY=Math.max(terrain.height(cx,cz)+(focus.value==='climber'?1.10:1.68),ground+1+liftOverWall+radius*Math.sin(pitch))
    let y=walking?altitude+1.68:orbitY
    if(inside){
      const floor=terrain.soilHeight(cz-anchor.z,anchor.x-cx,terrain.era.value)
      const lift=T.MathUtils.smoothstep(pitch,.045,.42)
      y=T.MathUtils.lerp(floor+(standing?1.68:1.04),orbitY,lift)
    }
    // Keep horizontal coordinates and heading fixed. The aerial and
    // historical frame share one projection throughout the dissolve.
    const tilt=walkDrop===null?pitch:T.MathUtils.lerp(-Math.PI/2+.0001,pitch,
      T.MathUtils.smoothstep(walkDrop,.68,1))
    if(walkDrop!==null){
      const zoom=T.MathUtils.smoothstep(walkDrop,0,.3)
      const lower=T.MathUtils.smoothstep(walkDrop,.57,1)
      y=T.MathUtils.lerp(ground,altitude,lower)+T.MathUtils.lerp(360,105,zoom)*Math.pow(1.68/105,lower)
    }
    let targetY=ground+eyeHeight
    if(inside && terrain.era.value<1){
      // Lift the target by the same amount as the observer when the
      // trench fills in, without pitching the view toward the ground.
      const floor=terrain.soilHeight(cz-anchor.z,anchor.x-cx,1)
      targetY+=y-T.MathUtils.lerp(floor+(standing?1.68:1.04),orbitY,T.MathUtils.smoothstep(pitch,.045,.42))
    }
    if(focus.value==='canteen' && !walking && !crossing){
      const layer=terrain.era.value
      const close=T.MathUtils.smoothstep(layer,.5,1)
      const aim=terrain.soilHeight(...canteenSpot,layer)+eyeHeight
      const floor=terrain.soilHeight(cz-anchor.z,anchor.x-cx,layer)
      targetY=T.MathUtils.lerp(targetY,aim,close)
      y=T.MathUtils.lerp(y,Math.max(floor+.13,aim+radius*Math.sin(pitch)),close)
    }
    camera.position.set(cx,y,cz)
    let heading=yaw
    if(sight && followed.line){
      const {file}=followed.walker.post
      let east=0,north=0
      for(const actor of file){
        north+=actor.body.elements[12]
        east+=actor.body.elements[14]
      }
      const tx=anchor.x+east/file.length,tz=anchor.z-north/file.length
      camera.position.set(x,ground+1.63,z)
      heading=Math.atan2(x-tx,z-tz)+sight[0]
      const tilt=Math.atan2(terrain.height(tx,tz)+1.04-camera.position.y,Math.hypot(tx-x,tz-z))
      camera.lookAt(x-Math.sin(heading),camera.position.y+Math.tan(tilt+sight[1]),z-Math.cos(heading))
    }else if(sight){
      const {data,index}=followed
      formationEye(followed,eyePoint)
      camera.position.set(anchor.x+eyePoint.z,eyePoint.y,anchor.z-eyePoint.x)
      // Follow the direction of travel, keeping the horizon independent
      // of head turns and the lateral roll on each step.
      heading=Math.atan2(-data[index-2],data[index-4])+sight[0]
      camera.lookAt(camera.position.x-Math.sin(heading),camera.position.y+Math.tan(sight[1]),
        camera.position.z-Math.cos(heading))
    }else if(walking) camera.lookAt(x-Math.sin(yaw),y+Math.tan(tilt),z-Math.cos(yaw))
    else camera.lookAt(x,targetY,z)
    if(walking && live.roll)camera.rotateZ(live.roll)
    dome.position.copy(camera.position)
    // Keep the flanking defenders and stonework in view on phones.
    const lineZoom=.94+.29*T.MathUtils.smoothstep(camera.aspect,1.2,2.1)
    camera.zoom=sight ? (followed.line?lineZoom:.79)*sight[2] : 1
    camera.near=sight ? .225 : Math.max(.075,radius/1000)
    camera.updateProjectionMatrix()
    // Nearby stops can overlap. Blend their visibility ranges with the
    // uncovered share of the landscape instead of adding their offsets.
    let weightedRange=0,totalWeight=0,uncovered=1
    for(const [i,stop] of stops.entries()){
      const distance=Math.hypot(x-stop.x,z-stop.z)
      const weight=1-T.MathUtils.smoothstep(distance,105,380)
      weightedRange+=visibility[i]*weight
      totalWeight+=weight
      uncovered*=1-weight
    }
    const range=(weightedRange+630*uncovered)/(totalWeight+uncovered)
    // Preserve the view between the two ridges, including from the road.
    // Fade back to the local visibility outside the valley and near the
    // limit of the elevation grid, where dense fog hides its edge.
    const ridge=stops[2],battery=westernGuns[0]
    const along=T.MathUtils.clamp(((cx-ridge.x)*battery.east-(cz-ridge.z)*battery.north)/
      (battery.east**2+battery.north**2),0,1)
    const offset=Math.hypot(cx-ridge.x-battery.east*along,cz-ridge.z+battery.north*along)
    const valley=(1-T.MathUtils.smoothstep(offset,225,590))*terrain.era.value
    const extent=Math.min(3423.6-Math.abs(cx),4441.2-Math.abs(cz))
    const sightRange=Math.min(1580,extent*.51)
    scene.fog.density=.84/Math.max(range,T.MathUtils.lerp(range,sightRange,valley),radius*5)
    terrain.limitTerrain(camera,2.8/scene.fog.density)
    terrain.mapWeight.value=crossing || mode==='plan'?0:T.MathUtils.smoothstep(radius,focus.value==='formations' || site===4 || focus.value==='brianLot' || focus.value==='fields'?195:65,400)
    terrain.updateEarthwork()
    const amount=terrain.era.value*(1-terrain.mapWeight.value)
    updateLight(amount)
    skyWeight.value=amount
    // Continue the same wind through the consecutive July 3 scenes.
    const minute=moment?.id==='crossing'?1215:moment?.minute??[1095,1305,1215][day-1]
    const skyTime=sceneSeconds+sceneOffset()+(minute-1215)*60
    cloudDrift.value.set((day-1)*1331-5.6*skyTime,(day-1)*-831-2.13*skyTime)
    crops.update(camera,amount,day===3 && moment?.id==='midday' && ridgeRegion(site,day)?stops[2]:null)
    pasture.update(camera,amount,ridgeLandings)
    oakGrass.update(camera,amount)
    woods.update(camera,amount,1.9/scene.fog.density)
    for(const verge of verges){
      const {center,radius}=verge.boundingSphere
      verge.visible=Math.hypot(cx-stops[3].x-center.x,cz-stops[3].z-center.z)<145+radius
    }
    field.visible=amount>0
    for(const [i,group] of landmarks.children.entries()){
      group.visible=field.visible
      const distance=Math.hypot(cx-group.position.x,cz-group.position.z)
      // Keep trees to the fog limit. Small plants disappear only after
      // their footprint is below the scale of nearby field textures.
      const plants=vegetation[i]
      plants.visible=distance<2.8/scene.fog.density+530
      for(const patch of plants.children){
        if(patch.material===undefined || !patch.receiveShadow) continue
        if(['blade','fern','litter','culm','sapling','woodHerb','woodGrass'].includes(patch.name)) patch.visible=distance<295
      }
    }
    if(field.visible) updateDetail(camera)
    fadeScene(amount,lightDirection)
    $('#splitEras').hidden=mode!=='plan' || crossing || playing
    const scaleBar=$('#planScale')
    scaleBar.hidden=$('#splitEras').hidden
    if(!scaleBar.hidden){
      const metresPerPixel=2*(y-ground)*Math.tan(camera.fov*Math.PI/360)/canvas.clientHeight
      const metres=[1,2,5,10,20,50,100,200].filter(n=>n/metresPerPixel<=88).at(-1)??1
      scaleBar.textContent=metres+' m'
      scaleBar.style.width=metres/metresPerPixel+'px'
    }
    $('#return1863').hidden=crossing || playing || !!elapsed || terrain.era.value!==0 || mode!=='flight'
    markLanding(!$('#return1863').hidden || (crossing && radius>60) || walkDrop!==null && walkDrop<.64)
    $('#return1863').textContent='Travel to July '+day+', 1863 ↓'
    $('section aside').classList.toggle('closeView',mode==='walk' || (mode!=='plan' && radius<35 && amount>0))
    placeDestinations()
    const layer=terrain.era.value===0?'NAIP · 2024':terrain.era.value<1?'Comparison · 2024 and 1863':
      terrain.mapWeight.value>.5?'Warren survey · 1870s · Approximate alignment':'Interpretation · 1863'
    if(document.body.classList.contains('expanded')){
      const hideComparison=playing || !!elapsed || chapter>=0 || crossing || walkDrop!==null || live.active
      if(hideComparison && !fullDates.hidden)toggleComparison(false)
      $('#fullComparison').hidden=hideComparison
      const name=followed?.line?'Union line':detailPlace(focus.value)??townDetails[focus.value]?.[0]??farmDetails[focus.value]?.[0]??locations[site].name
      const date=terrain.mapWeight.value>.5 || terrain.era.value<1?layer:'July '+day+', 1863 · Illustration'
      const caption=name+' · '+date+(moment && amount>0?' · '+moment.label:'')
      $('#narrative').hidden=chapter<0
      if(chapter>=0 && $('#narrative').textContent!==$('#story').textContent)
        $('#narrative').textContent=$('#story').textContent
      if($('#caption').textContent!==caption) $('#caption').textContent=caption
    }
    if($('#layer').textContent!==layer) $('#layer').textContent=layer
    sun.castShadow=field.visible
    if(field.visible)frameShadows(walking?0:radius,camera.aspect)
    // Keep the detailed shadow footprint near the visitor during a walk.
    // Hold it still for small changes to avoid shimmering on a tracked face.
    // The whole route fits inside one shadow map. Keep its texels fixed
    // across seeks, including a rewind after reaching the far end.
    const fixedRoute=followingTeam && !walking && day!==3
    const shadowZ=fixedRoute?anchor.z+details.wagon[1][1]+wagonTravel(length/2):z
    if(field.visible && Math.hypot(x-sun.target.position.x,shadowZ-sun.target.position.z)>(fixedRoute?.001:12)){
      sun.target.position.set(x,terrain.height(x,shadowZ),shadowZ)
      sun.position.copy(sun.target.position).addScaledVector(lightDirection,shadowDistance)
      renderer.shadowMap.needsUpdate=true
    }
    $('#position').textContent=coordinates(x,z).join(' · ')+' · '+Math.round(ground)+' m'
    $('#compass').style.transform='rotate('+heading+'rad)'
    renderField(scene,camera,amount*(1-T.MathUtils.smoothstep(radius,55,95)))
    locateShot(chapter,camera.position,yaw)
    placeMemorials()
    placeFormations()
    if(awaitingLanding && !crossing){
      // Start the clock only after the first ground frame has rendered.
      nextTick=lastTick=performance.now()
      awaitingLanding=false
    }
  }
  function schedule(){
    if(!frame) frame=requestAnimationFrame(()=>{frame=0;draw()})
  }
  new ResizeObserver(()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight
    renderer.setSize(w,h,false)
    camera.aspect=w/h
    // A deep link can render before the first size notification. Refit
    // paused shots on that first layout and on either full-screen transition.
    if(chapter>=0)return storyFrame()
    if(!customOrbit && (['ridge','carriage','westernBattery','gunLine','limber','team','breach','copse','defenders','ridgeVolley','crossing','farm','redBarn','depot'].includes(focus.value) || site===2 && ['wagon','wheel','horse'].includes(focus.value)))updateSubject(details[focus.value][1],true)
    if(!customOrbit && focus.value==='colors')updateSubject(colorsPoint(w/h),true)
    if(!customOrbit && focus.value==='guidon')updateSubject(guidonPoint(w/h),true)
    if(!customOrbit && focus.value==='pair' && site===1)radius=pairPoint(camera.aspect)[4]
    schedule()
  }).observe(canvas)
  function preset(name,fromCamera=false){
    const overhead=name==='plan' && fromCamera?{x,z,radius:mode==='plan'?radius:
      focus.value || customOrbit || mode==='walk'?T.MathUtils.clamp(radius*1.7,44,150):site===4?140:100}:null
    const fromPin=fromCamera && mode==='plan' && (name==='walk' || name==='view')
    const approach=fromPin?walkStart(x,z,blocked):null
    const groundTarget=fromPin && name==='view'?{x,z}:null
    const interrupted=fromCamera && crossing
    customOrbit=false
    endTour()
    if(interrupted)blend(flightEra)
    clearFocus()
    const wasPlan=['plan','walk'].includes(mode)
    const foot=name==='walk'
    const stay=foot && fromCamera && mode!=='walk' && radius<80 && terrain.era.value>0 && !blocked(camera.position.x,camera.position.z)
    mode=name
    walkingUI(foot)
    if(name==='plan' || foot){
      route.value=String(site)
    }
    x=anchor.x
    z=anchor.z
    ;[yaw,pitch,radius]={
      walk:[1.05,0,12], plan:[0,Math.PI/2-.00001,site===4?140:100], flight:[0,1.49,1450], view:[1.05,.052,12], reset:[.75,.28,22]
    }[name]
    if(overhead)({x,z,radius}=overhead)
    if(site===6 && name!=='flight' && name!=='plan')updateSubject(foot?[0,0,1.6,1.57,6,0]:details.summit[1],true)
    if(site===5 && name!=='flight' && name!=='plan'){
      updateSubject(name==='view' || foot?[0,0,1.6,-.24,6,.045]:details.brianHome[1],true)
    }
    if(site===4 && name!=='flight' && name!=='plan'){
      updateSubject(name==='view' || foot?[8,6,1.52,-1.99,7.6,.04]:[0,0,1.4,.02,54,.86],true)
    }
    if(atHouse && name!=='flight' && name!=='plan'){
      const point=name==='view' || foot?[-.8,3,1.58,.15,6.2]:details.house[1]
      updateSubject(point,true)
    }
    if(name!=='flight' && name!=='plan') yaw+=siteYaw(site)
    if(groundTarget){
      const {x:a,z:b}=groundTarget
      const distance=approach?Math.hypot(a-approach.x,b-approach.z):0
      x=a
      z=b
      if(distance>0){
        yaw=approach.yaw
        radius=distance
        eyeHeight=2.4
      }
      customOrbit=true
      mode=null
    }
    if(foot){
      if(approach){
        ;({x,z,yaw}=approach)
      }else if(stay){
        x=camera.position.x
        z=camera.position.z
        const direction=camera.getWorldDirection(new T.Vector3())
        yaw=Math.atan2(-direction.x,-direction.z)
      }else{
        x+=radius*Math.sin(yaw)
        z+=radius*Math.cos(yaw)
      }
      pitch=-.055
      radius=1
      cancelAnimationFrame(blendFrame)
      blend(1)
      canvas.focus({preventScroll:true})
    }
    if(wasPlan || name==='plan' || foot || (fromCamera && route.value!=='auto')) bookmark()
    for(const b of document.querySelectorAll('#views button,#plan')) b.setAttribute('aria-pressed',b.id===mode)
    schedule()
  }
  const modernStory='The photograph follows the measured elevation of the land. Use the slider to bring the 1863 landscape into view at this same location.'
  // Reserve the tallest caption so changes of date keep the same projection.
  for(const text of new Set([...chronology.flat(),...chapters.map(c=>c[6]).filter(Boolean),...Object.values(moments).flat().map(m=>m.story),modernStory])){
    const spacer=document.createElement('p')
    spacer.setAttribute('aria-hidden','true')
    spacer.textContent=text
    $('#story').parentElement.append(spacer)
  }
  function blend(t){
    const persist=!crossing && (mode==='walk' || mode==='plan' || customOrbit || pausedFrame)
    const modernChanged=(terrain.era.value===0)!==(t===0)
    terrain.era.value=t
    // An immediate reload after a date change must restore the visible
    // endpoint. Keep the debounce for intermediate slider positions.
    if(persist){
      if(t===0 || t===1)bookmark()
      else saveCamera()
    }
    if(modernChanged && mode==='flight' && route.value!=='auto' && chapter<0) bookmark()
    $('#fullModern').setAttribute('aria-pressed',t===0)
    $('#fullHistoric').setAttribute('aria-pressed',t===1)
    $('#era').value=Math.round(t*100)
    $('#era').setAttribute('aria-valuetext',Math.round(t*100)+'% historical interpretation')
    $('#kind').textContent=t===0?'NAIP aerial photography · 2024':
      t===1?'Battle of Gettysburg · July '+day+', 1863':'Comparison · 2024 and 1863'
    const oakDetail=focus.value==='oakLine'?['Oak Ridge wall','Henry Baxter’s Union brigade took cover behind a stone wall. Across the field, Alfred Iverson’s North Carolinians advanced into Union fire and suffered heavy losses. The volley is illustrative. The scene omits casualties.']:
      focus.value==='oakApproach'?['Iverson’s approach','Confederate soldiers crossed the open ground toward Oak Ridge. The two groups illustrate part of Iverson’s brigade. The ground follows modern elevations. Their strength, spacing and paths are estimates.']:
      focus.value==='farm'?['McClean house','Harriet Beams and her young child left this rented farm on July 1. The house is shown without the later brick wing. Its doors, windows and finishes are estimates.']:
      focus.value==='redBarn'?['McClean barn','The red wooden barn stood south of the house. The model follows the approximate size described in the park report. The roof, siding and doors are illustrative.']:null
    const farm=t>0?(oakDetail??(atHouse?farmDetails[focus.value]:site===4?townDetails[focus.value]:null)):null
    $('h2').textContent=roadRanks()?(followed?.line?'Union line':followed?.march?'March to Cemetery Ridge':'Emmitsburg Road'):detailPlace(focus.value)??farm?.[0]??locations[site].name
    if(atHouse)$('#survey').hidden=focus.value==='brian'
    const parked=site===2 && ['wagon','horse'].includes(focus.value)?'A horse and covered wagon stand behind the Union line. The wagon illustrates how supplies could travel. Its location, load and appearance are estimates.':null
    const thicket=focus.value==='copse'?'Granite near the surface left this patch uncultivated. Bushes and small trees grew here in 1863. The stems and exposed rock are estimates. Choose North up, then Compare side by side to see the modern canopy.':null
    const defenseLine=focus.value==='defenders'?'The stone wall and the slope behind it sheltered Union infantry. '+(moment?.id==='midday'?'Watch the men crouch as artillery fire reaches the ridge. ':moment?.advance?'Look west over the wall toward the approaching Confederate ranks. ':'')+'The number of soldiers, gaps between groups and individual poses are estimates.':null
    const firing=focus.value==='ridgeVolley'?'Union soldiers fire from behind the stone wall as Confederate troops approach. Watch the smoke drift and nearby men react. The shots, timing and individual movements are illustrative. The scene omits casualties.':null
    const breach=focus.value==='breach'?(moment?.id==='crossing'?'':'The approach ends here. Select Wall crossing to continue. ')+'After men of the 71st Pennsylvania fell back, about 200 Confederates followed Lewis Armistead across. His marker is near where he fell. Both labels locate modern memorials.':null
    const formations=focus.value==='formations' && followed?
      'Following an anonymous '+(followed.union?'Union':'Confederate')+' soldier. The wall crossing begins at 0:12. Choose Eye level to look ahead, then drag to turn. Formation map returns to the ranks. Individual movements are illustrative.':
      focus.value==='formations'?'North is up in the opening view. Pickett’s brigades shifted left as they advanced east, while Pettigrew and Trimble went straight ahead. Amber dots mark Confederate troops, blue dots mark Union troops. Select a dot to follow a soldier. Positions and numbers are estimates.':null
    const climber=focus.value==='climber'?'Follow one anonymous Confederate soldier up Little Round Top. His hands steady the rifle as he shifts his weight between steps. His clothing, movement and route are illustrative.':null
    const ascent=focus.value==='lowerSlope'?'Confederate regiments from Texas and Alabama attacked Little Round Top. These groups show how boulders on the western slope could separate men as they climbed. Numbers and paths are illustrative.':focus.value==='ascent'?'The 4th and 5th Texas advanced toward the center and right of Strong Vincent’s Union brigade. The 140th New York reinforced the line. The small groups here illustrate the climb. Their routes and timing are estimates.':null
    const wooded=focus.value==='woodedClimb'?'At dusk, Edward Johnson’s Confederates climbed the rocky slope. Greene’s men held the upper hill. Farther south, Confederates occupied part of the works on the lower hill. This small group and its paths are illustrative.':null
    const defense=focus.value==='defense'?'Union soldiers held the upper summit as fighting spread through the woods. Here they face east toward the descending slope. The alignment, figures, shots and timing are estimates.':null
    const trench=focus.value==='canteen'?'A Model 1858 tin canteen rests on the trench floor. The three brackets held a sling. Its placement here is illustrative. Choose Scenes and 3D models to turn it over.':focus.value==='trench'?'Face the slope and switch between standing and crouching to see how much the logs conceal. The depth and shape of this cut are illustrative. Choose Earthwork to compare the exterior with an 1863 photograph.':null
    const colors=focus.value==='colors'?'Soldiers used their regimental colors to stay together. This design is based on the 28th Virginia’s battle flag, captured by the 1st Minnesota during Pickett’s Charge. The bearer and route are illustrative.':null
    const standard=focus.value==='guidon'?'A guidon marked a unit’s position. This swallowtail design draws on a 34-star flag carried at Gettysburg by the 125th New York. The bearer, star arrangement and location are illustrative.':null
    const western=focus.value==='water'?'Drivers brought water to horses on Cemetery Ridge. Follow the driver as he brings a wooden pail to the lead horse. His route and the watering sequence are illustrative.':focus.value==='team'?'Six horses stand in pairs behind the Union line. The wooden pole runs between the pair nearest the limber. Two drivers hold the leads. Choose Water carrier to follow the third. The people, harness and location are illustrative.':focus.value==='limber'?'Behind the Confederate guns, a limber carries an ammunition chest on two wheels. The pole rests on the ground with the horse team detached. The four vehicles and their positions are illustrative.':focus.value==='gunLine'?'Look north along Seminary Ridge. Nine Confederate guns fire in succession. Watch the crews brace and the smoke drift across the field. The number and spacing of guns, crews and firing times are illustrative.':focus.value==='westernBattery'?'Looking east from Seminary Ridge, Confederate artillery opens fire toward Cemetery Ridge. Switch to Ridge panorama to see the Union side. The guns, crews, positions and timing are illustrative.':null
    const carriage=focus.value==='carriage' && moment?.id==='midday'?'Union batteries returned fire during the bombardment. Watch the flash light the wall and the painted spokes turn as the wheels flatten the grass. The three shots, their locations and the recoil distance are illustrative.':focus.value==='carriage'?'Look for the iron rims, painted spokes and traces of green on the bronze. These field pieces illustrate the scene. Their appearance and placement are estimates.':null
    const wheel=focus.value==='wheel'?(site===0 && day!==3?
      'Watch the iron tire turn against the road. The rear wheel follows the track left by the front one. This wagon and its journey are illustrative.':
      'Twelve tapered wooden spokes connect the hub to the rim. An iron tire circles the wheel. The wagon and its load are illustrative.'):null
    const road=roadRanks()?(followed?.line?
      'Look west from behind the stone wall. The view follows the same group you selected at Emmitsburg Road. Drag to look around. Back to march returns at the same moment. The positions and timing are illustrative.':followed?.overhead?
      'The white ring tracks your soldier. Dashes show the remaining route. Choose a dot to switch soldiers, or change groups to see the same moment elsewhere. Routes and timing are illustrative.':followed?
      followed.walker?.section!==undefined?'This group has crossed Emmitsburg Road. Choose Eye level to follow this soldier or Union line to look back from the wall. The positions, timing and numbers are illustrative.':
      followed.march?'Watch the ranks on either side as this group approaches the wall. The numbers, routes and volleys are illustrative. Union line shows the same moment from the wall. Wall advance follows another group.':
      'Choose March to ridge to stay with this soldier beyond the fences. Eye level looks ahead. Wall advance skips the intervening march and follows another group.':
      'Choose a gap or use Other ranks to see the groups already across the road. Select an amber dot to follow a soldier. North is up. The openings, figures and routes are illustrative.'):moment?.id==='fences'?moment.story:focus.value==='roadEast'?'Look east across Emmitsburg Road toward Cemetery Ridge. The troops in the distance have already crossed the fences. The openings and the advance are illustrative.':focus.value==='road'?'Fences on both sides of Emmitsburg Road slowed Confederate troops on July 3. The road follows a later survey. The fence styles, openings and fallen rails are illustrative. On July 3, select Road crossing to watch the advance.':null
    const passage=focus.value==='passage'?'Follow eight Confederate soldiers as they approach the Union line and cross the stone wall. The 24-second sequence illustrates a small part of the assault. Individual paths and timing are estimates.':null
    const pair=site===1 && focus.value==='pair'?'These two soldiers are anonymous figures. Watch one lift a hand and the other nod in reply. The gestures and clothing are illustrative.':null
    const corner=focus.value==='angle'?'Here the wall turns east. '+({
      morning:'Union soldiers occupied Cemetery Ridge. Look west across the fields before the afternoon advance.',
      midday:'Haze spread over the fields during the bombardment. The infantry advance had yet to begin.',
      crossing:'Farther south, Confederate soldiers crossed the wall. Select Over the wall to watch the illustrated passage.',
      featured:'Confederate troops reached the wall near the present-day 71st Pennsylvania monument, south of this bend. The figures and timing are illustrative.',
      evening:'The advance had ended. Union forces held Cemetery Ridge. The scene omits casualties.'
    })[moment.id]:null
    const subjectComparison=comparingSubject() && t<1?
      'The scene is paused at this viewpoint. The 2024 layer shows aerial photography draped over the terrain. Drag to look around. Choose Jul '+day+' to return to this moment.':null
    $('#story').textContent=subjectComparison??breach??(t===0?modernStory:road??passage??thicket??defenseLine??parked??firing??formations??climber??ascent??colors??standard??wooded??defense??trench??western??carriage??wheel??corner??pair??farm?.[1]??moment?.story??chronology[site][day-1])
    period.hidden=!moment || t===0
    for(const [i,b] of [...$('#dates').children].entries())
      b.setAttribute('aria-pressed',i===0?t===0:i===day && t>0)
    schedule()
  }
  // Match both surfaces at the same overhead viewpoint before tilting down.
  // Reverse the order on departure so the modern image stays legible.
  function viewpoint(){
    return {x,z,yaw,pitch,radius,eyeHeight,era:terrain.era.value}
  }
  function travelEra(start,target){
    cancelAnimationFrame(blendFrame)
    if(start && start.era===0 && target===1){
      // A fresh arrival from the regional aerial includes the complete
      // passage. In-place comparisons and saved frames keep their clock.
      awaitingLanding=true
      pausedFrame=false
      running=!reduced.matches
      seek(0)
      if(new URL(location.href).searchParams.has("at")) bookmark()
      if(site===2 && moment?.advance && mode==='reset'){
        radius=13
        pitch=.185
        yaw=field.rotation.y+.71
        eyeHeight=1.32
      }
    }
    if(reduced.matches || !start || start.era===target) return transition(target)
    const end=viewpoint()
    const overhead={x:end.x,z:end.z,yaw:0,pitch:1.56,radius:124,eyeHeight:1.2}
    // Turn around the short arc, even after several manual orbits.
    const arc=a=>Math.atan2(Math.sin(a),Math.cos(a))
    const interpolate=(a,b,t)=>{
      x=T.MathUtils.lerp(a.x,b.x,t)
      z=T.MathUtils.lerp(a.z,b.z,t)
      radius=a.radius*Math.pow(b.radius/a.radius,t)
      yaw=a.yaw+arc(b.yaw-a.yaw)*t
      pitch=T.MathUtils.lerp(a.pitch,b.pitch,t)
      eyeHeight=T.MathUtils.lerp(a.eyeHeight,b.eyeHeight,t)
    }
    const distance=Math.hypot(start.x-end.x,start.z-end.z)
    const pan=distance>300 && start.radius>500?.28:0
    const overSource={...start,x:end.x,z:end.z}
    let previous=performance.now(),travelTime=0
    flightEra=target
    crossing=true
    function fly(now){
      // Shader compilation or a suspended tab must not skip the alignment.
      travelTime+=T.MathUtils.clamp(now-previous,0,100)
      previous=now
      const t=Math.min(travelTime/(4200+pan*4400),1)
      const u=(t-pan)/(1-pan)
      if(u<0) interpolate(start,overSource,T.MathUtils.smoothstep(t,0,pan))
      else if(u<.5) interpolate(pan?overSource:start,overhead,T.MathUtils.smoothstep(u,0,.35))
      else interpolate(overhead,end,T.MathUtils.smoothstep(u,.65,1))
      const amount=T.MathUtils.lerp(start.era,target,T.MathUtils.smoothstep(u,.35,.65))
      if(amount!==terrain.era.value) blend(amount)
      if(t<1 && !reduced.matches) flightFrame=requestAnimationFrame(fly)
      else{
        interpolate(end,end,1)
        crossing=false
        blend(target)
      }
      schedule()
    }
    fly(previous)
  }
  function stopFlight(){
    cancelAnimationFrame(flightFrame)
    awaitingLanding=false
    crossing=false
    if(walkDrop!==null){
      markLanding(false)
      walkDrop=null
      blend(1)
    }
  }
  function transition(target){
    cancelAnimationFrame(blendFrame)
    const from=terrain.era.value, start=performance.now()
    if(reduced.matches || from===target) return blend(target)
    function tick(now){
      const u=T.MathUtils.clamp((now-start)/850,0,1)
      blend(T.MathUtils.lerp(from,target,u*u*(3-2*u)))
      if(u<1) blendFrame=requestAnimationFrame(tick)
    }
    blendFrame=requestAnimationFrame(tick)
  }
  // The two farm viewpoints share the July 3 ridge clock. July 2 has
  // a separate evening council at the Leister house.
  function relocate(index){
    const shared=sharedField(site,index,day)
    loadSite(index,day,shared || index===site?moment?.id:undefined,shared)
  }
  function loadSite(index,date,id='featured',crossed=false){
    const options=moments[index+'-'+date]
    const next=options?.find(m=>m.id===id)??options?.find(m=>m.id==='featured')
    if(index===site && date===day && next===moment) return
    followed=rankView=null
    const sameField=sharedField(site,index,date) && day===date && moment?.id===next?.id
    const carryClock=crossed && sameField
    moment=next
    period.replaceChildren(...(options??[]).map(m=>new Option(m.label,m.id)))
    if(moment) period.value=moment.id
    site=index
    day=date
    resetStation()
    atHouse=site===3
    $('#survey').hidden=!atHouse && site!==4
    $('#survey').textContent=site===1?'1863 photo':site===4?'1858 map':'View survey'
    if(!carryClock){
      sceneSeconds=0
      pausedFrame=false
      running=!reduced.matches
      sway(sceneOffset())
    }
    focus.value=''
    focus.length=1
    for(const id of sceneOptions(site,day,moment)) focus.add(new Option(id==='formations' && moment?.id==='fences'?'Road ranks':details[id][0],id))
    focus.disabled=false
    const place=locations[site]
    anchor=project(place.lat,place.lon)
    soundOrigin.set(anchor.x,terrain.height(anchor.x-8,anchor.z+4.2),anchor.z)
    const stage=ridgeRegion(site,day)?2:site
    const origin=stops[stage]
    terrain.setEarthwork(anchor,site===1 && day>=2 && moment?.works!==false)
    if(!sameField){
      field.position.set(origin.x,0,origin.z)
      field.rotation.y=siteYaw(stage)
      buildScene(stage+1,siteHeight(stage,origin,terrain.height),day,moment,terrain.soilHeight,
        stage===2 && day===3?{north:origin.z-home.z,east:home.x-origin.x,
          height:(a,b)=>terrain.height(home.x+a,home.z+b)}:null,landmarks.userData.hillObstacles)
    }else if(!carryClock)animateFigures(0)
    sun.target.position.set(anchor.x,terrain.height(anchor.x,anchor.z),anchor.z)
    // These hours illustrate the time of day, not an exact moment in the battle.
    const minutes=moment?.minute??[1095,1305,1215][day-1]
    const gaps=day===3 && (moment?.id==='fences' || minutes>=1215)
    landmarks.getObjectByName('Emmitsburg intact').visible=!gaps
    landmarks.getObjectByName('Emmitsburg gaps').visible=gaps
    const losses=brianLosses(day,minutes)
    landmarks.getObjectByName('Brian intact').visible=!losses
    landmarks.getObjectByName('Brian losses').visible=losses
    $('#brianCaption').textContent=losses?'Atlas · July 3, estimated damage':'Atlas · Estimated exterior before damage'
    // The two narrative time labels are estimates. Keep the same solar
    // reference as the moving sky through the continuous wall sequence.
    const sunMinute=sceneOffset()?moments['2-3'].find(m=>m.advance).minute:minutes
    const instant=new Date(Date.UTC(1863,6,day,0,sunMinute))
    const light=solarPosition(instant,origin.lat,origin.lon)
    historicalSun.copy(light.direction)
    lastLight=undefined
    updateLight(terrain.era.value)
    renderer.shadowMap.needsUpdate=true
  }
  let lastLight
  function updateLight(era){
    if(lastLight===era) return
    lastLight=era
    lightDirection.copy(surveySun).lerp(historicalSun,era).normalize()
    sun.position.copy(sun.target.position).addScaledVector(lightDirection,shadowDistance)
    renderer.shadowMap.needsUpdate=true
    const low=era*(1-T.MathUtils.smoothstep(lightDirection.y,-.05,.32))
    const night=moment?.id==='council'?era:0
    councilLight.value.w=night
    for(const lamp of spill){
      lamp.visible=night>0
      lamp.intensity=night*1.15
    }
    daylight.value=1-low
    const reflected=era*daylight.value
    bounce.update(lightDirection,reflected*.86)
    skyLight.intensity=1.72-.93*low-.37*night-.38*reflected
    skyLight.color.set(0xf4f7ff).lerp(new T.Color(0x829fda),low)
    const warm=era*(1-T.MathUtils.smoothstep(lightDirection.y,.09,.43))
    horizon.value.set(0xbfc9cf).lerp(new T.Color(0xeac7ac),warm)
      .lerp(new T.Color(0x625966),low).lerp(new T.Color(0x18243b),night)
    scene.fog.color.copy(horizon.value)
    illuminateSun(sun,lightDirection.y,era)
    // The ground stops returning bright ochre light after sunset.
    skyLight.groundColor.set(0xc7b897).lerp(new T.Color(0x6f6872),low)
      .lerp(new T.Color(0x44435b),night)
  }
  period.onchange=()=>{
    endTour()
    cancelAnimationFrame(blendFrame)
    route.value=String(site)
    if(linkedAdvance() && ['featured','crossing'].includes(period.value)){
      seekDisplay(period.value==='crossing'?length:0)
      return
    }
    const keepLine=focus.value==='roadEast' && ['fences','featured','crossing'].includes(period.value)?
      'roadEast':['defenders','copse','road'].includes(focus.value)?focus.value:null
    const keepColors=focus.value==='colors' && ['featured','crossing'].includes(period.value)
    const leavingWest=['westernBattery','gunLine','limber'].includes(focus.value)
    const leavingRoad=roadRanks()
    const keepCorner=focus.value==='angle'
    const seeCrossing=site===2 && period.value==='crossing' && !keepCorner && !keepColors && !keepLine &&
      (focus.value==='breach' || focus.value==='wall' || (!customOrbit && !mode))
    if(focus.value && mode===null && !keepCorner && !keepColors && !keepLine)customOrbit=true
    loadSite(site,day,period.value)
    focus.value=keepLine?keepLine:keepCorner?'angle':keepColors?'colors':''
    if(site===2 && period.value==='fences' && !['road','roadEast'].includes(focus.value)){
      customOrbit=false
      focus.value='road'
      updateSubject(roadView,true)
    }else if(leavingRoad){
      customOrbit=false
      focus.value=moment?.advance?'passage':moment?.id==='crossing'?'crossing':'road'
      if(focus.value==='passage')focus.onchange()
      else updateSubject(details[focus.value][1],true)
    }else if(leavingWest){
      customOrbit=false
      focus.value='ridge'
      updateSubject(details.ridge[1],true)
    }
    if(seeCrossing){
      customOrbit=false
      focus.value='crossing'
      updateSubject(details.crossing[1],true)
    }
    bookmark()
    blend(1)
  }
  nextScene.onclick=()=>{
    const road=moment.id==='fences'
    route.value=String(site)
    loadSite(site,day,road?'featured':'crossing')
    focus.value=road?'passage':'crossing'
    focus.onchange()
    nextTick=lastTick=performance.now()
    pausedFrame=reduced.matches
    running=!pausedFrame
    seek(0)
    bookmark()
    ;(document.body.classList.contains('expanded')?$('#cinemaPlay'):run).focus({preventScroll:true})
  }
  function visit(index,id){
    endTour()
    cancelAnimationFrame(blendFrame)
    const following=route.value==='auto'
    const start=following && site!==undefined && terrain.era.value===0 && radius>=500?viewpoint():null
    const destination=following?index:Number(route.value)
    const stay=!following && destination===site
    if(stay && focus.value && mode===null)customOrbit=true
    if(stay) focus.value=''
    loadSite(destination,index+1,id)
    bookmark()
    if(!stay) preset('reset')
    travelEra(start,1)
  }
  $('#return1863').onclick=()=>{
    if(route.value==='auto') return visit(day-1,moment?.id)
    // Descend at the pinned site. Date buttons still compare in place.
    const start=viewpoint()
    preset('reset')
    bookmark()
    travelEra(start,1)
  }
  route.onchange=()=>{
    endTour()
    cancelAnimationFrame(blendFrame)
    const destination=route.value==='auto'?day-1:Number(route.value)
    if(destination!==site || (route.value==='auto' && (['plan','walk'].includes(mode) || (moment && moment.id!=='featured')))){
      if(route.value==='auto')loadSite(destination,day)
      else relocate(destination)
      preset(['plan','walk'].includes(mode) && route.value!=='auto'?mode:terrain.era.value===0?'flight':'reset')
    }
    bookmark()
    blend(terrain.era.value)
  }
  // A pinned subject keeps its clock and camera during comparison.
  // The regional arrival flight still belongs to Follow the dates.
  function comparingSubject(){
    return trackingRank() || (mode===null && route.value!=='auto' && chapter<0 &&
      !playing && focus.value && !['photo','brianPhoto'].includes(focus.value))
  }
  function pauseSubjectComparison(){
    if(!comparingSubject())return
    running=false
    pausedFrame=true
    route.value=String(site)
  }
  for(const [i,label] of ['2024','Jul 1','Jul 2','Jul 3'].entries()){
    const b=document.createElement('button')
    b.textContent=label
    b.onclick=()=>{
      if(comparingSubject() && (!i || i===day)){
        endTour()
        pauseSubjectComparison()
        transition(i?1:0)
      }else if(i) visit(i-1,i===day?moment?.id:undefined)
      else{
        endTour()
        const start=route.value==='auto'?viewpoint():null
        if(start) preset('flight')
        else if(!farmDetails[focus.value] && !townDetails[focus.value]) focus.value=''
        travelEra(start,0)
      }
    }
    $('#dates').append(b)
  }
  focus.onchange=()=>{
    resetStation()
    releaseRank()
    if(!focus.value) return preset('reset',true)
    endTour()
    releasePreset()
    cancelAnimationFrame(blendFrame)
    customOrbit=false
    let choice=focus.value
    if(choice==='passage'){
      route.value=String(site)
      pausedFrame=reduced.matches
      running=!pausedFrame
      seek(0)
      nextTick=lastTick=performance.now()
    }
    if(choice==='descent'){
      pausedFrame=reduced.matches
      running=!pausedFrame
      seek(0)
      nextTick=lastTick=performance.now()
    }
    if(choice==='brian'){
      route.value='5'
      relocate(5)
      choice='brianHome'
    }
    if(choice==='house' && !atHouse){
      relocate(3)
      if(route.value!=='auto') route.value='3'
      bookmark()
    }
    focus.value=choice
    if(farmDetails[choice] || choice==='photo') route.value='3'
    bookmark()
    blend(1)
    if(roadRanks())updateSubject(gapView(0),true)
    else if(choice==='passage')followPassage()
    else if(choice==='descent')followDescent(sceneSeconds)
    else updateSubject(choice==='water'?waterPoint():choice==='pair'?pairPoint(canvas.clientWidth/canvas.clientHeight):choice==='crowd'?crowdPoint():choice==='colors'?colorsPoint(canvas.clientWidth/canvas.clientHeight):choice==='guidon'?guidonPoint(canvas.clientWidth/canvas.clientHeight):details[choice][1]??figurePoint(site+1),true)
    if(pausedFrame)bookmark()
    if(choice==='photo') comparePrint()
    if(choice==='brianPhoto'){
      draw()
      const shot=camera.clone()
      shot.aspect=1
      shot.fov=40
      shot.updateProjectionMatrix()
      capturePlate(shot,1024,1024,$('#brianRender'))
      $('#brianPlate').showModal()
    }
    schedule()
  }
  $('#era').oninput=e=>{
    endTour()
    pauseSubjectComparison()
    cancelAnimationFrame(blendFrame)
    blend(e.target.valueAsNumber/100)
  }
  // Commit the final slider position before a reload or copy-link
  // action, while keeping intermediate pointer movement debounced.
  $('#era').onchange=()=>{if(comparingSubject())bookmark()}
  for(const b of document.querySelectorAll('#views button,#plan')) b.onclick=()=>preset(b.id,true)
  function releasePreset(){
    if(!mode) return
    const wasPlan=['plan','walk','flight'].includes(mode)
    if(mode==='walk') walkingUI(false)
    mode=null
    if(wasPlan) bookmark()
    for(const b of document.querySelectorAll('#views button,#plan')) b.setAttribute('aria-pressed',false)
  }
  function walkHere(point){
    if(point.device)privateView=true
    endTour()
    route.value=String(point.index)
    loadSite(point.index,point.day,point.period)
    preset('walk')
    x=point.x
    z=point.z
    yaw=point.yaw
    if(point.fromAbove){
      pausedFrame=false
      running=!reduced.matches
      seek(0)
    }
    // Bookmark only the destination. Device-sourced coordinates and
    // headings are excluded by bookmark() for the rest of this session.
    bookmark()
    schedule()
    if(!point.fromAbove || reduced.matches)return
    crossing=awaitingLanding=true
    flightEra=1
    let previous=performance.now(),progress=0
    function descend(now){
      progress+=T.MathUtils.clamp(now-previous,0,100)/4100
      previous=now
      if(progress>=1 || reduced.matches){
        walkDrop=null
        crossing=false
        blend(1)
        return
      }
      walkDrop=progress
      const amount=T.MathUtils.smoothstep(progress,.3,.57)
      if(amount!==terrain.era.value)blend(amount)
      schedule()
      flightFrame=requestAnimationFrame(descend)
    }
    descend(previous)
  }
  // Keep the dated account visible while framing its subject. These are
  // fixed observing positions, so motion can pass through the frame.
  function eventPoint(){
    if(moment?.id==="fences")return roadView
    const shot=chapters.find(([d,s,m])=>d===day && s===site && (m??'featured')===(moment?.id??'featured'))
    const view=shot?.[3]
    if(view==='crowd'){
      const [a,b]=crowdPoint()
      return [a,b+4,1.48,.36,17,.21]
    }
    if(view==='person')return [0,4,1.34,.56,16,.165]
    if(view==='residents')return [15,1,1.44,.47,16,.16]
    if(view && view!=='overview')return details[view][1]
    switch(site){
      case 0:return [-6,5,1.4,-.8,16,.19]
      case 1:return [0,0,1.3,.75,20,.23]
      case 2:return details.wall[1]
      case 3:return details.house[1]
      case 4:return [0,0,1.6,.37,24,.22]
      case 5:return details.brianLot[1]
    }
  }
  function flyTo(index,date,id,detail){
    endTour()
    cancelAnimationFrame(blendFrame)
    const event=date!==undefined
    const arrival=event && terrain.era.value===0 && radius>=500?viewpoint():null
    const modern=!event && terrain.era.value===0
    const fromX=x,fromZ=z
    const local=!event && terrain.era.value===1 && sharedField(site,index,day) && radius<65?viewpoint():null
    if(local && mode==='walk'){
      // Convert the first-person eye and line of sight to an equivalent
      // orbit target one horizontal metre ahead before switching modes.
      local.x=x-Math.sin(yaw)
      local.z=z-Math.cos(yaw)
      local.radius=1
      local.pitch=0
      local.eyeHeight=camera.position.y+Math.tan(pitch)-terrain.height(local.x,local.z)
    }
    route.value=String(index)
    if(event)loadSite(index,date,id)
    else relocate(index)
    preset(modern?'flight':'reset')
    if(event){
      releasePreset()
      if(detail)focus.value=detail
      updateSubject(detail?details[detail][1]:eventPoint(),true)
      customOrbit=true
    }
    canvas.focus({preventScroll:true})
    if(arrival){
      // Record the destination immediately, never an intermediate aerial pose.
      blend(1)
      bookmark()
      terrain.era.value=0
      travelEra(arrival,1)
      return
    }
    blend(modern?0:1)
    bookmark()
    if(reduced.matches) return
    const end=viewpoint()
    if(local){
      // A short arc stays below the survey transition at 65 m. Blend
      // yaw over the shorter arc and retain the destination bookmark.
      const delta=Math.atan2(Math.sin(end.yaw-local.yaw),Math.cos(end.yaw-local.yaw))
      const start=performance.now()
      function crossField(now){
        const t=T.MathUtils.smoothstep(now-start,0,2600)
        const rise=4*t*(1-t)
        const pan=T.MathUtils.smoothstep(t,.09,.91)
        x=T.MathUtils.lerp(local.x,end.x,pan)
        z=T.MathUtils.lerp(local.z,end.z,pan)
        yaw=local.yaw+delta*t
        pitch=T.MathUtils.lerp(T.MathUtils.lerp(local.pitch,end.pitch,t),1.13,rise)
        radius=T.MathUtils.lerp(T.MathUtils.lerp(local.radius,end.radius,t),62,rise)
        eyeHeight=T.MathUtils.lerp(local.eyeHeight,end.eyeHeight,t)
        schedule()
        if(t<1)flightFrame=requestAnimationFrame(crossField)
      }
      crossField(start)
      return
    }
    const height=Math.min(3900,Math.max(1450,Math.hypot(x-fromX,z-fromZ)*.72))
    const start=performance.now()
    function descend(now){
      const t=T.MathUtils.clamp((now-start)/2400,0,1)
      const pan=T.MathUtils.smoothstep(t,0,.55)
      const zoom=T.MathUtils.smoothstep(t,.27,1)
      x=T.MathUtils.lerp(fromX,end.x,pan)
      z=T.MathUtils.lerp(fromZ,end.z,pan)
      pitch=T.MathUtils.lerp(1.49,end.pitch,zoom)
      yaw=end.yaw*zoom
      radius=height*Math.pow(end.radius/height,zoom)
      schedule()
      if(t<1) flightFrame=requestAnimationFrame(descend)
    }
    descend(start)
  }
  function move(forward,right=0,step=Math.max(1,radius*.08)){
    if(live.active)return
    if(walkDrop!==null)stopFlight()
    const walking=mode==='walk',overhead=mode==='plan'
    if(!walking && !overhead){
      clearFocus()
      releasePreset()
      endTour()
    }
    const nx=T.MathUtils.clamp(x+step*(right*Math.cos(yaw)-forward*Math.sin(yaw)),-2950,2950)
    const nz=T.MathUtils.clamp(z-step*(right*Math.sin(yaw)+forward*Math.cos(yaw)),-3850,3850)
    if(!walking || !blocked(nx,z)) x=nx
    if(!walking || !blocked(x,nz)) z=nz
    customOrbit=!walking && !overhead && route.value!=='auto'
    if(walking || overhead || customOrbit) saveCamera()
    // Switch only when the next stop is clearly closer.
    // Preserve camera coordinates, date, heading and modern/historical blend.
    const distance=stop=>Math.hypot(stop.x-x,stop.z-z)
    const nearest=stops.reduce((a,b)=>distance(a)<distance(b)?a:b)
    const nearby=distance(nearest)<310 && distance(nearest)+14<distance(stops[site])?stops.indexOf(nearest):-1
    if(nearby!==-1 && nearby!==site){
      cancelAnimationFrame(blendFrame)
      route.value=String(nearby)
      relocate(nearby)
      bookmark()
      blend(terrain.era.value)
    }
    schedule()
  }
  for(const [id,sign] of [['forward',1],['back',-1]]) $('#'+id).onclick=e=>{
    if(mode==='plan')orbit(0,0,sign>0?.8:1.25)
    else if(mode!=='walk' || !e.detail) move(sign)
  }
  function orbit(dx,dy,zoom=1){
    if(trackingRank() && (followed.line || followed.sight)){
      const view=followed.line?'line':'sight'
      const [pan,tilt,scale]=followed[view]
      followed[view]=[T.MathUtils.clamp(pan+dx,-1.48,1.48),T.MathUtils.clamp(tilt+dy,-1.1,1.1),
        T.MathUtils.clamp(scale/zoom,.78,2.5)]
      saveCamera()
      schedule()
      return
    }
    if(followed?.overhead && terrain.era.value===1){
      radius=T.MathUtils.clamp(radius*zoom,24,96)
      saveCamera()
      schedule()
      return
    }
    if(walkDrop!==null)stopFlight()
    if(mode==='plan' && !dx && !dy){
      radius=T.MathUtils.clamp(radius*zoom,24,600)
      saveCamera()
      schedule()
      return
    }
    if(mode==='walk'){
      if(live.active && zoom!==1)return live.zoom(zoom)
      if(dx || dy)handset.stop()
      yaw+=dx
      saveCamera()
      pitch=T.MathUtils.clamp(pitch+dy,-1.43,1.43)
      if(zoom!==1) move(Math.sign(1-zoom),0,Math.min(.28,Math.abs(Math.log(zoom))))
      schedule()
      return
    }
    releasePreset()
    endTour()
    yaw+=dx
    pitch=T.MathUtils.clamp(pitch+dy,0,1.56)
    radius=T.MathUtils.clamp(radius*zoom,focus.value==='canteen'?.28:focus.value?.86:2,3000)
    customOrbit=route.value!=='auto' || ['passage','descent'].includes(focus.value)
    if(customOrbit || pausedFrame)saveCamera()
    schedule()
  }
  const pointers=new Map()
  function span(){
    const [a,b]=pointers.values()
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
  }
  let rankTap
  canvas.onpointerdown=e=>{
    rankTap=!arrows.hidden && !pointers.size && !e.button?{x:e.clientX,y:e.clientY}:null
    if(pointers.size>=2) return
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  }
  canvas.onpointermove=e=>{
    const last=pointers.get(e.pointerId)
    if(!last) return
    if(rankTap){
      if(Math.hypot(e.clientX-rankTap.x,e.clientY-rankTap.y)<5)return
      rankTap=null
    }
    const distance=pointers.size===2?span():0
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(distance) orbit(0,0,distance/span())
    else if(mode==='plan'){
      const metresPerPixel=2*(radius+1)*Math.tan(camera.fov*Math.PI/360)/canvas.clientHeight
      move(e.clientY-last.y,last.x-e.clientX,metresPerPixel)
    }else orbit((last.x-e.clientX)*.008,(e.clientY-last.y)*.006)
  }
  canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>{
    const tap=rankTap
    rankTap=null
    if(pointers.delete(e.pointerId) && tap && e.type==='pointerup' && !arrows.hidden &&
       Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<5){
      const rect=canvas.getBoundingClientRect()
      pickRank(e.clientX-rect.left,e.clientY-rect.top,e.pointerType==='touch'?19:10)
    }
  }
  canvas.onwheel=e=>{e.preventDefault();orbit(0,0,Math.exp(e.deltaY*.0015))}
  canvas.onkeydown=e=>{
    if(!arrows.hidden && e.key==='Enter'){
      e.preventDefault()
      pickRank(canvas.clientWidth/2,canvas.clientHeight/2,Infinity)
      return
    }
    if(fullDates.hidden && !backToRanks.hidden && e.key==='Escape'){e.preventDefault();e.stopPropagation();backToRanks.click();return}
    if(mode==='walk' && ['w','s','a','d'].includes(e.key.toLowerCase())) return
    const step={w:[1],s:[-1],a:[0,-1],d:[0,1]}[e.key.toLowerCase()]
    const args={ArrowLeft:[-.1,0],ArrowRight:[.1,0],ArrowUp:[0,.1],ArrowDown:[0,-.1],'+':[0,0,.9],'-':[0,0,1.1]}[e.key]
    if(step || args){e.preventDefault();step?move(...step):mode==='walk' || (trackingRank() && (followed.line || followed.sight))?orbit(-args[0],args[1],args[2]):orbit(...args)}
  }
  const tour=$('#tour'),progress=$('#progress')
  const duration=24000
  function endTour(pause=false){
    stopFlight()
    cancelAnimationFrame(tourFrame)
    playing=false
    if(!pause && chapter>=0){
      chapter=-1
      journey.hidden=true
      storyClock.hidden=true
      $('#motion').hidden=false
      startStory.textContent='Three days'
      const url=new URL(location.href)
      url.searchParams.delete('chapter')
      url.searchParams.delete('at')
      history.replaceState(history.state,'',url)
      bookmark()
    }
    if(pause && chapter>=0){
      if(reduced.matches)storyFrame()
      saveStoryFrame()
    }
    if(!pause) elapsed=0
    showTime()
    progress.hidden=!pause
    tour.textContent=pause?'▶ Resume':'▶ Guided visit'
    tour.setAttribute('aria-pressed',false)
    schedule()
  }
  const chapterMenu=$('#chapters'),journey=$('#journey'),startStory=$('#startStory')
  const shotLength=12000,totalStory=chapters.length*shotLength
  const storyClock=$('#storyClock'),storyTime=$('#storyTime'),storyCounter=$('#storyCounter')
  const backStory=$('#backStory'),exploreFrame=$('#exploreFrame')
  // Keep the return point separate from the free camera's own clock.
  // Only accept a local chapter identifier and an in-range millisecond.
  function storyReturn(value){
    const match=/^([a-z-]+)\.(\d{1,5})$/.exec(value)
    if(!match)return null
    const index=chapterIndex(match[1]),ms=Number(match[2])
    if(index<0 || ms>shotLength || (ms===shotLength && index<chapters.length-1))return null
    return {index,ms}
  }
  let returnPoint=storyReturn(query.get('returnTo'))
  backStory.hidden=!returnPoint
  exploreFrame.onclick=()=>{
    if(chapter<0)return
    const ms=Math.min(chapter===chapters.length-1?shotLength:shotLength-1,
      Math.round(elapsed-chapter*shotLength))
    returnPoint={index:chapter,ms}
    const url=new URL(location.href)
    url.searchParams.set('returnTo',chapters[chapter][5]+'.'+ms)
    history.replaceState(history.state,'',url)
    pausedFrame=true
    running=false
    customOrbit=true
    endTour()
    backStory.hidden=false
    canvas.focus({preventScroll:true})
  }
  backStory.onclick=()=>{
    if(!returnPoint)return
    jump(returnPoint.index,false,returnPoint.ms)
    exploreFrame.focus({preventScroll:true})
  }
  storyTime.max=totalStory/1000
  function clockLabel(ms){
    return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')
  }
  function saveStoryFrame(){
    const url=new URL(location.href)
    const ms=Math.min(chapter===chapters.length-1?shotLength:shotLength-1,Math.round(elapsed-chapter*shotLength))
    if(ms>0)url.searchParams.set('at',String(ms/1000))
    else url.searchParams.delete('at')
    history.replaceState(history.state,'',url)
  }
  storyTime.oninput=()=>{
    cancelAnimationFrame(tourFrame)
    playing=false
    elapsed=storyTime.valueAsNumber*1000
    storyFrame()
    endTour(true)
  }
  for(const [i,[date,,,,title]] of chapters.entries())
    chapterMenu.add(new Option((i+1)+' · Jul '+date+' · '+title,i))
  function storyFrame(){
    const index=Math.min(chapters.length-1,Math.floor(elapsed/shotLength))
    const [date,place,id,view,title,slug,account]=chapters[index]
    if(index!==chapter){
      chapter=index
      chapterMenu.value=String(index)
      $('#earlier').disabled=index===0
      $('#later').disabled=index===chapters.length-1
      route.value=String(place)
      loadSite(place,date,id)
      focus.value=''
      blend(1)
      const url=new URL(location.href)
      for(const key of ['place','day','moment','detail','view','arrival','orbit','pose','pin','blend','at']) url.searchParams.delete(key)
      if(account)$('#story').textContent=account
      url.searchParams.delete('returnTo')
      url.searchParams.set('chapter',slug)
      history.replaceState(history.state,'',url)
    }
    const time=(elapsed-index*shotLength)/1000
    const local=reduced.matches && playing?0:time
    if(local!==sceneSeconds) seek(local)
    if(view==='crowd' && (!reduced.matches || !playing))followDescent(local)
    else if(view==='summit'){
      // Rise before leaving the crest, then look down the open western
      // slope. Use the chapter clock for the camera and both groups.
      const lift=T.MathUtils.smootherstep(local,.25,5)
      const glide=T.MathUtils.smootherstep(local,1.3,11.8)
      const settle=T.MathUtils.smoothstep(local,7.1,12)
      updateSubject([-61*glide,3*glide,1.12,1.25+.67*glide,
        11+19*lift-9*settle,.25+.56*lift-.32*settle],true)
    }
    else if(view==='ridgeVolley'){
      // Settle beside the front rank for the reports, then rise to show
      // the approaching groups through the thinning smoke.
      const settle=T.MathUtils.smootherstep(local,0,3.35)
      const rise=T.MathUtils.smootherstep(local,5.9,11.95)
      const track=T.MathUtils.smootherstep(local,0,12)
      const range=Math.max(11.6-3*settle+4*rise,(9.7-1.6*settle+2.3*rise)/camera.aspect)
      updateSubject([1.6-3.2*track,-.55-1.2*rise,1.16,1.18-.34*track,
        range,.29-.14*settle+.32*rise],true)
    }
    else if(view==='crossing'){
      // Follow the group across the crest without passing individual
      // footfalls to the camera. Ease back to show where the passage ends.
      const approach=T.MathUtils.smoothstep(local,0,4.5)
      const landing=T.MathUtils.smoothstep(local,4.5,10.5)
      const crest=approach*(1-landing)
      const range=Math.max(10.8-3.1*crest+1.6*landing,(10.6-1.9*crest)/camera.aspect)
      updateSubject([.4,-3.1+2.05*approach+3.65*landing,1.05+.46*crest,
        1.08+.24*approach+.55*landing,range,.37-.135*crest+.07*landing],true)
    }
    else if(view==='road'){
      // Track the first file diagonally between the two fence openings.
      const glide=T.MathUtils.smoothstep(local,0,12)
      updateSubject([...roadStation(74+8*glide,-4.9+9.8*glide),1.07,
        roadView[3]-.36*glide,Math.max(10,8/camera.aspect),.22],true)
    }
    else if(view==='wagon'){
      const glide=T.MathUtils.smoothstep(local,0,12)
      updateSubject([-8,2.34+wagonTravel(local),1.23,-1.24+.4*glide,Math.max(7.6,7.4/camera.aspect),.15],true)
    }
    else{
      const point=view==='crowd'?crowdPoint():view==='person'||view==='residents'?figurePoint(place+1):
        view==='overview'?[0,0,1.3,.75,20,.23]:details[view][1]
      updateSubject(point,true)
      const glide=T.MathUtils.smoothstep(local,0,12)
      yaw+=(glide-.5)*(view==='crowd'?.28:.19)
      radius*=1.09-.14*glide
    }
    progress.value=elapsed/totalStory
    storyTime.value=elapsed/1000
    const stamp=clockLabel(elapsed)+' / '+clockLabel(totalStory)
    if(storyCounter.textContent!==stamp){
      storyCounter.textContent=stamp
      storyTime.setAttribute('aria-valuetext',stamp+' · July '+date+' · '+title)
    }
    schedule()
  }
  function jump(index,resume,offset=0){
    backStory.hidden=true
    returnPoint=null
    customOrbit=false
    pausedFrame=false
    clearTimeout(walkTimer)
    cancelAnimationFrame(tourFrame)
    stopFlight()
    cancelAnimationFrame(blendFrame)
    releasePreset()
    chapter=-1
    elapsed=index*shotLength+offset
    journey.hidden=false
    storyClock.hidden=false
    $('#motion').hidden=true
    startStory.textContent='End story'
    playing=false
    storyFrame()
    if(resume) tour.click()
    else endTour(true)
  }
  startStory.disabled=false
  startStory.onclick=()=>chapter>=0?endTour():jump(0,true)
  chapterMenu.onchange=()=>jump(Number(chapterMenu.value),playing)
  $('#earlier').onclick=()=>jump(chapter-1,playing)
  $('#later').onclick=()=>jump(chapter+1,playing)
  function guidedFrame(){
    const index=Math.min(2,Math.floor(elapsed/duration))
    const t=(elapsed-index*duration)/duration
    const ease=(a,b)=>reduced.matches?Number(t>=b):T.MathUtils.smoothstep(t,a,b)
    const descend=ease(.19,.56)
    const rise=index<2?ease(.78,.94):0
    const low=descend-rise
    const next=sites[Math.min(index+1,2)]
    const destination=project(next.lat,next.lon)
    const changed=site!==index || day!==index+1 || (moment && moment.id!=='featured')
    loadSite(index,index+1)
    // Use the same clock for camera and bodies, even if the renderer drops frames.
    const local=reduced.matches?0:T.MathUtils.clamp(24*t-9,0,length)
    if(local!==sceneSeconds) seek(local)
    const transit=index<2?ease(.94,1):0
    x=T.MathUtils.lerp(anchor.x,destination.x,transit)
    z=T.MathUtils.lerp(anchor.z,destination.z,transit)
    const sweep=ease(.48,.78)
    radius=1450*Math.pow((21-9*sweep)/1450,low)
    pitch=T.MathUtils.lerp(1.49,.31-.25*sweep,low)
    yaw=low*(.62+.49*sweep+field.rotation.y)
    const amount=index===0?ease(.075,.18):1
    if(changed || amount!==terrain.era.value || elapsed===0) blend(amount)
    progress.value=elapsed/(3*duration)
    schedule()
  }
  const expand=$('#expand'),restore=$('#restore')
  // Move the real range control so both layouts use identical camera,
  // timeline and bookmark handling. Restore it even on native Escape.
  const fullDates=$('#fullDates'),fullCompare=$('#fullCompare'),era=$('#era')
  const eraEnd=era.nextElementSibling
  function toggleComparison(open){
    fullCompare.setAttribute('aria-expanded',open)
    fullCompare.textContent=open?'Done':'Compare'
    fullDates.hidden=!open
    if(open){
      cancelAnimationFrame(blendFrame)
      running=false
      pausedFrame=true
      fullDates.insertBefore(era,$('#fullHistoric'))
      bookmark()
      schedule()
    }else eraEnd.before(era)
  }
  fullCompare.onclick=e=>{
    toggleComparison(fullDates.hidden)
    if(!fullDates.hidden && !e.detail)era.focus({preventScroll:true})
  }
  function fullDate(percent){
    era.value=percent
    era.dispatchEvent(new Event('input',{bubbles:true}))
    era.dispatchEvent(new Event('change',{bubbles:true}))
  }
  $('#fullModern').onclick=()=>fullDate(0)
  $('#fullHistoric').onclick=()=>fullDate(100)
  let nativeFull=false
  function setExpanded(value){
    if(!value)toggleComparison(false)
    document.body.classList.toggle('expanded',value)
    ;(value?$('#cinema'):journey).append(storyClock)
    ;(value?$('#cinema'):$('#motion')).append(nextScene,backStory)
    if(value) canvas.focus({preventScroll:true})
    else expand.focus({preventScroll:true})
    schedule()
  }
  expand.disabled=false
  expand.onclick=async()=>{
    setExpanded(true)
    if(document.fullscreenEnabled && !document.fullscreenElement){
      try{
        await document.documentElement.requestFullscreen()
        nativeFull=true
      }catch{
        // Embedded and mobile viewers can still occupy the entire viewport.
      }
    }
  }
  restore.onclick=()=>{
    setExpanded(false)
    if(nativeFull && document.fullscreenElement) document.exitFullscreen().catch(()=>{})
  }
  document.addEventListener('fullscreenchange',()=>{
    if(nativeFull && !document.fullscreenElement){
      nativeFull=false
      if(document.body.classList.contains('expanded')) setExpanded(false)
    }
  })
  function playCurrent(){
    if(!fullDates.hidden)toggleComparison(false)
    if(playing || elapsed || chapter>=0) tour.click()
    else if(!run.disabled) run.click()
    schedule()
  }
  $('#cinemaPlay').onclick=playCurrent
  document.addEventListener('keydown',e=>{
    if(e.altKey || e.metaKey || e.ctrlKey || e.repeat || $('dialog[open]') ||
       (e.target.closest('input,select,textarea') && (e.target!==era || fullDates.hidden))) return
    const expanded=document.body.classList.contains('expanded')
    if(expanded && e.key==='Escape' && !fullDates.hidden){
      e.preventDefault()
      toggleComparison(false)
      fullCompare.focus({preventScroll:true})
    }else if(e.key.toLowerCase()==='f' || (expanded && e.key==='Escape')){
      e.preventDefault()
      ;(expanded?restore:expand).click()
    }else if(e.code==='Space' && !e.target.closest('button,a,input')){
      e.preventDefault()
      playCurrent()
    }
  })
  tour.disabled=false
  tour.onclick=()=>{
    if(playing) return endTour(true)
    stopFlight()
    cancelAnimationFrame(blendFrame)
    if(chapter<0){
      pausedFrame=false
      clearFocus()
      route.value='auto'
      bookmark()
    }
    if(chapter>=0){
      if(elapsed>=totalStory)elapsed=0
      const url=new URL(location.href)
      url.searchParams.delete('at')
      history.replaceState(history.state,'',url)
    }
    playing=true
    progress.hidden=false
    tour.textContent='Ⅱ Pause'
    tour.setAttribute('aria-pressed',true)
    releasePreset()
    const render=chapter>=0?storyFrame:guidedFrame
    const total=chapter>=0?chapters.length*shotLength:duration*3
    let previous=performance.now()
    render()
    function tick(now){
      elapsed=Math.min(total,elapsed+Math.max(0,now-previous))
      previous=now
      render()
      if(elapsed>=total){
        if(chapter>=0) running=false
        endTour()
      }
      else tourFrame=requestAnimationFrame(tick)
    }
    tourFrame=requestAnimationFrame(tick)
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && playing) endTour(true)
  })
  const eraPair=$('#eraPair'),eraWipe=$('#eraWipe')
  const aerialButton=$('#compareAerial'),troopButton=$('#compareTroops')
  const planNote=$('#planNote'),aerialNote=planNote.textContent
  let comparisonFrame
  function saveSheet(enabled){
    const url=new URL(location.href)
    if(enabled)url.searchParams.set('compare','troops')
    else url.searchParams.delete('compare')
    if(url.href!==location.href)history.replaceState(history.state,'',url)
  }
  function selectLeft(troops){
    const frame=comparisonFrame
    const source=troops?'troop map':'aerial photography'
    frame.troops=troops
    saveSheet(troops)
    aerialButton.setAttribute('aria-pressed',!troops)
    troopButton.setAttribute('aria-pressed',troops)
    $('#todayPlan').src=troops?frame.sheet:frame.aerial
    $('#todayPlan').alt=troops?'Bachelder troop map for July '+frame.day:'2024 aerial photograph'
    eraPair.querySelector('[data-percent="100"]').textContent=troops?'Troop map':'2024 aerial'
    eraWipe.setAttribute('aria-label','Portion showing '+source)
    planNote.textContent=troops?'Left · July '+frame.day+' troop map by Bachelder, 1876. Blue marks Union positions and red marks Confederate positions at several times. Right · 1863 model. Alignment is approximate.':aerialNote
    splitAt(eraWipe.valueAsNumber)
  }
  aerialButton.onclick=()=>selectLeft(false)
  troopButton.onclick=async()=>{
    const frame=comparisonFrame
    if(frame.sheet)return selectLeft(true)
    troopButton.disabled=true
    planNote.textContent='Loading the July '+frame.day+' troop map…'
    let texture
    try{
      texture=await new T.TextureLoader().loadAsync('./positions-'+frame.day+'.webp')
      if(frame!==comparisonFrame || !eraPair.open)return
      texture.colorSpace=T.SRGBColorSpace
      frame.sheet=renderSheet(frame,texture)
      selectLeft(true)
    }catch{
      if(frame===comparisonFrame)planNote.textContent='Troop map unavailable. The 2024 aerial is still available.'
    }finally{
      texture?.dispose()
      if(frame===comparisonFrame)troopButton.disabled=false
    }
  }
  function renderSheet(frame,texture){
    const {width,height,shot}=frame
    const layer=new T.Scene()
    layer.background=new T.Color(0x18272a)
    const paint=new T.ShaderMaterial({
      uniforms:{sheet:{value:texture}},
      vertexShader:`
        varying vec2 coord;
        void main(){
          coord=(position.xz+vec2(2220.,3330.))/vec2(5260.,7013.3333);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 coord;
        uniform sampler2D sheet;
        void main(){
          if(any(lessThan(coord,vec2(0.)))||any(greaterThan(coord,vec2(1.))))discard;
          gl_FragColor=texture2D(sheet,vec2(coord.x,1.-coord.y));
          #include <colorspace_fragment>
        }`
    })
    for(const tile of terrain.relief)layer.add(new T.Mesh(tile,paint))
    const target=new T.WebGLRenderTarget(width,height,{colorSpace:T.SRGBColorSpace})
    const oldTarget=renderer.getRenderTarget()
    try{
      renderer.setRenderTarget(target)
      renderer.render(layer,shot)
      const pixels=new Uint8Array(width*height*4)
      renderer.readRenderTargetPixels(target,0,0,width,height,pixels)
      const image=document.createElement('canvas')
      image.width=width
      image.height=height
      const ctx=image.getContext('2d'),data=ctx.createImageData(width,height)
      const row=width*4
      for(let y=0;y<height;y++)data.data.set(pixels.subarray(y*row,(y+1)*row),(height-y-1)*row)
      ctx.putImageData(data,0,0)
      return image.toDataURL()
    }finally{
      renderer.setRenderTarget(oldTarget)
      target.dispose()
      paint.dispose()
    }
  }
  function splitAt(value){
    eraWipe.value=value
    eraWipe.setAttribute('aria-valuetext',value+(comparisonFrame?.troops?'% troop map, ':'% aerial photography, ')+(100-value)+'% reconstruction')
    eraPair.style.setProperty('--split',value+'%')
    eraPair.querySelector('.divide').hidden=value===0 || value===100
  }
  eraWipe.oninput=()=>splitAt(eraWipe.valueAsNumber)
  for(const button of eraPair.querySelectorAll('[data-percent]'))
    button.onclick=()=>splitAt(Number(button.dataset.percent))
  $('#splitEras').onclick=()=>{
    cancelAnimationFrame(blendFrame)
    bookmark()
    const previous=terrain.era.value
    // Render both surfaces immediately with the same camera and animation
    // clock. Keep the live slider and its bookmark untouched.
    try{
      for(const [amount,img] of [[0,$('#todayPlan')],[1,$('#pastPlan')]]){
        terrain.era.value=amount
        renderer.shadowMap.needsUpdate=true
        draw()
        img.src=canvas.toDataURL('image/png')
      }
    }finally{
      terrain.era.value=previous
      renderer.shadowMap.needsUpdate=true
      draw()
    }
    const lot=site===0 && [mcHouse,mcBarn].find(l=>Math.hypot(x-anchor.x-l.x,z-anchor.z-l.z)<9)
    const atCopse=site===2 && Math.hypot(x-anchor.x-copse.east,z-anchor.z+copse.north)<10
    const label=atCopse?'Copse of Trees':lot?(lot===mcHouse?'McClean house':'McClean barn'):locations[site].name
    $('#eraTitle').textContent=label+' · July '+day
    $('#pinCoordinates').textContent=coordinates(x,z).join(' · ')
    eraPair.querySelector('.printFrame').style.aspectRatio=canvas.width+'/'+canvas.height
    eraPair.style.setProperty('--frame-width',64*canvas.width/canvas.height+'dvh')
    comparisonFrame={day,shot:camera.clone(),width:canvas.width,height:canvas.height,aerial:$('#todayPlan').src}
    troopButton.disabled=false
    troopButton.hidden=x< -2220 || x>3040 || z< -3330 || z>3683
    selectLeft(false)
    splitAt(50)
    eraPair.showModal()
    eraWipe.focus({preventScroll:true})
  }
  eraPair.onclose=()=>{
    saveSheet(false)
    comparisonFrame=null
    for(const id of ['#todayPlan','#pastPlan'])$(id).removeAttribute('src')
  }
  const comparison=$('#comparison'),wipe=$('#wipe')
  function reveal(value){
    wipe.value=value
    wipe.setAttribute('aria-valuetext',value+'% photograph, '+(100-value)+'% reconstruction')
    comparison.style.setProperty('--split',value+'%')
    comparison.querySelector('.divide').hidden=value===0 || value===100
  }
  wipe.oninput=()=>reveal(wipe.valueAsNumber)
  $('#onlyPrint').onclick=()=>reveal(100)
  $('#onlyModel').onclick=()=>reveal(0)
  $('#both').onclick=()=>reveal(50)
  comparison.onclose=()=>{
    if(focus.value==='photo') focus.value='house'
    bookmark()
    schedule()
  }
  function comparePrint(){
    // The fit is in original plate pixels. Render to that aspect ratio,
    // independent of viewport, and restore the live viewer immediately.
    draw()
    const shot=new T.PerspectiveCamera(2*Math.atan(411/(2*665.565811))*180/Math.PI,544/411,.08,9000)
    const yaw=-.610686878,range=25.892514,offset=2.53862556
    shot.position.set(anchor.x+range*Math.sin(yaw)+offset*Math.cos(yaw),
      terrain.height(anchor.x,anchor.z)+.56+1.4548396,
      anchor.z+range*Math.cos(yaw)-offset*Math.sin(yaw))
    shot.rotation.set(.0971375274,yaw,.00240578584,'YXZ')
    capturePlate(shot,1088,822,$('#reconstruction'))
    reveal(50)
    comparison.showModal()
  }
  $('#brianPlate').onclose=()=>{
    if(focus.value==='brianPhoto')focus.value=''
    bookmark()
    schedule()
  }
  function capturePlate(shot,w,h,image){
    const size=renderer.getSize(new T.Vector2()),ratio=renderer.getPixelRatio()
    try{
      renderer.setSize(w/ratio,h/ratio,false)
      dome.position.copy(shot.position)
      renderField(scene,shot,1)
      image.src=canvas.toDataURL('image/png')
    }finally{
      renderer.setSize(size.x,size.y,false)
      draw()
    }
  }
  const plan=$('#townPlan')
  outlineTown(plan.querySelector('svg'))
  $('#showLots').onchange=e=>plan.classList.toggle('hideLots',!e.target.checked)
  $('#zoomLots').onclick=e=>{
    const zoomed=plan.classList.toggle('zoomLots')
    e.target.textContent=zoomed?'Full inset':'Central blocks'
    e.target.setAttribute('aria-pressed',zoomed)
  }
  $('#survey').onclick=()=>{
    if(playing) endTour(true)
    if(site===1){
      draw()
      const shot=camera.clone()
      shot.fov=63
      shot.aspect=1024/955
      shot.updateProjectionMatrix()
      capturePlate(shot,1024,955,$('#hillRender'))
      $('#hillCaption').textContent='Atlas · July '+day+' · '+moment.label
      $('#hillPlate').showModal()
    }else if(site===4) plan.showModal()
    else $('#drawings').showModal()
  }
  $('#notes').addEventListener('click',()=>{
    if(playing)endTour(true)
    const detail=chapter>=0?chapters[chapter][3]:focus.value
    const layer=terrain.era.value===0?'modern':terrain.mapWeight.value>.5?'survey':'field'
    const key=evidenceTopic(site,day,moment?.id,followed?.line?'defenders':detail,layer)
    const [title,record,limit]=evidenceNotes[key]
    $('#evidencePlace').textContent=layer==='modern'?'This view · 2024':
      layer==='survey'?'This view · 1870s':'This view · July '+day+', 1863'
    $('#evidenceTopic').textContent=title
    $('#evidenceRecord').textContent=record
    $('#evidenceLabel').textContent=layer==='field'?'Reconstruction limits':'What to keep in mind'
    $('#evidenceLimit').textContent=limit
    const links=$('#evidenceLinks')
    links.replaceChildren()
    for(const link of document.querySelectorAll('[data-evidence="'+key+'"] a')){
      const copy=link.cloneNode(true)
      copy.target='_blank'
      copy.rel='noopener'
      links.append(copy)
    }
    $('#viewEvidence').hidden=false
    $('dialog').scrollTop=0
  })
  const sound=environment(document.querySelectorAll('.ambience'),footsteps,fieldShots,terrain.height)
  function animate(now){
    steps.tick(now)
    const active=running && !crossing && !awaitingLanding && !playing && !elapsed && chapter<0 && !document.hidden &&
      !$('dialog[open]') && terrain.era.value===1 && radius<(focus.value==='formations'?200:100)
    sound(site,day,sceneSeconds,camera,soundOrigin,terrain.era.value*(1-terrain.mapWeight.value),
      active || (playing && !reduced.matches && !$('dialog[open]')),
      moment?.id==='midday' && day===3 && ridgeRegion(site,day)?stops[2]:null,active && continuousStep,sceneOffset())
    continuousStep=false
    if(!active)nextTick=lastTick=now
    else if(now>lastTick && now+.5>=nextTick){
      // Deadlines keep fractional frame intervals across refresh rates.
      // Use elapsed time for the pose and skip missed frames after a stall.
      const interval=1000/60
      nextTick=nextTick<=lastTick || now-nextTick>=interval?now+interval:nextTick+interval
      // During a graphics stall keep the next report inside the audio
      // catch-up window. Never synthesize missed shots after a seek.
      const delta=(now-lastTick)/1000
      const reports=fieldShots.length || moment?.id==='midday' && ridgeRegion(site,day)
      seekDisplay(displayTime()+(reports?Math.min(.5,delta):delta),true)
      lastTick=now
    }
    requestAnimationFrame(animate)
  }
  document.addEventListener('visibilitychange',()=>{nextTick=lastTick=performance.now()})
  lastTick=performance.now()
  requestAnimationFrame(animate)
  const restoreModel=sceneBrowser(locations,()=>{
    if(playing)endTour(true)
    stopFlight()
  },(date,index,id,detail,seconds,title,perspective)=>{
    if(chapter>=0)exploreFrame.click()
    endTour()
    cancelAnimationFrame(blendFrame)
    clearTimeout(walkTimer)
    releasePreset()
    route.value=String(index)
    loadSite(index,date,id)
    pausedFrame=true
    running=false
    seek(seconds)
    focus.value=detail
    focus.onchange()
    // Gallery selections open paused, even for a normally autoplaying camera.
    if(detail==='passage'){
      pausedFrame=true
      running=false
      seek(seconds)
    }
    if(perspective==='slope'){
      station.value=4
      standing=facingSlope=true
      placeObserver()
    }
    if(perspective==='eyes' && selectCrossing())rankEye.click()
    if(perspective?.figure!==undefined){
      followRank(perspective.figure)
      followed.march=true
      if(perspective.view==='ranks')openMarchMap()
      else{
        followed.sight=[0,-.07,1]
        if(perspective.view==='line')followed.line=[0,0,1]
      }
      seek(seconds)
      blend(1)
    }
    bookmark()
  },(gallery,visit)=>setupModels(gallery,visit,sky))
  const initialDay=Number(query.get('day'))
  visit(requested>=0 && [1,2,3].includes(initialDay)?initialDay-1:2,requested>=0?query.get('moment'):undefined)
  cancelAnimationFrame(blendFrame)
  const arrival=requested<0 && ['atlas','nautilus'].includes(query.get('arrival'))
  const aerial=requested>=0 && query.get('view')==='aerial'
  if(arrival || aerial) preset('flight')
  else if(requested>=0 && ['walk','plan'].includes(query.get('view'))) preset(query.get('view'))
  const pin=mode==='plan'?readPin(query.get('pin')):null
  if(pin)({x,z,radius}=pin)
  const savedOrbit=requested>=0 && !query.has('view')?readOrbit(query.get('orbit'),query.get('detail')==='canteen' && sceneOptions(site,day,moment).includes('canteen')?.28:.86):null
  const saved=mode==='walk'?readWalk(query.get('pose'),blocked):null
  if(saved) ({x,z,yaw,pitch}=saved)
  const mix=(saved || savedOrbit || mode==='plan') && query.has('blend')?Number(query.get('blend')):100
  blend(arrival || aerial?0:Number.isFinite(mix) && mix>=0 && mix<=100?mix/100:1)
  if(mode==='walk' || mode==='plan' || aerial)bookmark()
  const startChapter=chapterIndex(query.get('chapter'))
  if(startChapter>=0){
    const at=query.get('at')
    const ms=/^\d{1,2}(?:\.\d{1,3})?$/.test(at)?Math.round(Number(at)*1000):0
    jump(startChapter,false,ms<shotLength || (ms===shotLength && startChapter===chapters.length-1)?ms:0)
    return
  }
  const at=query.get('at')
  const restoreFrame=requested>=0 && !aerial && /^\d{1,2}(?:\.\d{1,20})?$/.test(at) && Number(at)<=length
  const detail=query.get('detail')??(moment?.id==='fences' && !query.has('view') && !savedOrbit?'road':null)
  const validDetail=sceneOptions(site,day,moment).includes(detail)
  // A frame can target any available subject. Ordinary links retain
  // their original whitelist, including the legacy Brian farm shortcut.
  const frameOnly=['person','house'].includes(detail) ||
    (site!==0 && ['horse','wagon'].includes(detail))
  if(!arrival && !aerial && validDetail && (restoreFrame || !frameOnly)){
    focus.value=detail
    focus.onchange()
  }
  if(roadRanks() && /^[123]$/.test(query.get('gap'))){
    updateSubject(gapView(Number(query.get('gap'))-1),true)
    bookmark()
  }
  if(restoreFrame){
    running=false
    pausedFrame=true
    seek(Number(at))
    bookmark()
  }
  if(focus.value==='formations' && /^\d{1,4}$/.test(query.get('figure')))
    followRank(Number(query.get('figure')),true)
  if(followed?.walker && (query.get('march')==='1' || followed.walker.section!==undefined)){
    followed.march=true
    if(query.get('ranks')==='1')openMarchMap()
    else if(Number(at)>followed.walker.arrival && Number(at)<=lastArrival())followed.until=lastArrival()
    if(/^\d{1,3}(?:\.\d{1,20})?$/.test(at) && Number(at)<=sceneLimit()){
      running=false
      pausedFrame=true
      seek(Number(at))
    }
    blend(1)
    bookmark()
  }
  if(followed && query.has('eyes')){
    const values=query.get('eyes').split(',').map(Number)
    const [pan,tilt,scale]=values
    if(values.length===3 && Math.abs(pan)<=1.48 && Math.abs(tilt)<=1.1 && scale>=.78 && scale<=2.5){
      followed.sight=values
      bookmark()
    }
  }
  if(followed?.march && !followed.overhead && query.has('line')){
    const values=query.get('line').split(',').map(Number)
    const [pan,tilt,scale]=values
    if(values.length===3 && Math.abs(pan)<=1.48 && Math.abs(tilt)<=1.1 && scale>=.78 && scale<=2.5){
      followed.line=values
      updateSubject(rankSubject(),false)
      blend(1)
      bookmark()
    }
  }
  if(savedOrbit && !document.querySelector('dialog[open]')){
    releasePreset()
    ;({x,z,yaw,pitch,radius,eyeHeight}=savedOrbit)
    const stationFormat=moment?.defense?/^gap[0-7],[01],[01]$/:/^-?[0-5](?:[.]\d{1,2})?,[01],[01]$/
    if(focus.value==='trench' && stationFormat.test(query.get('station'))){
      const [along,up,east]=query.get('station').split(',')
      station.value=along.replace(/^gap/,'')
      standing=up==='1'
      facingSlope=east==='1'
      stationLabels()
    }else if(focus.value==='trench' && moment?.defense && query.has('station')){
      // Older links allowed positions occupied by a defender.
      placeObserver()
    }
    customOrbit=true
    blend(Number.isFinite(mix) && mix>=0 && mix<=100?mix/100:1)
    bookmark()
  }
  // A directed camera follows the saved time. Restoring it as a
  // manual orbit would freeze the camera when playback resumes.
  if(!savedOrbit && restoreFrame && comparingSubject() && query.has('blend')){
    const amount=Number(query.get('blend'))
    if(Number.isFinite(amount) && amount>=0 && amount<100){
      blend(amount/100)
      bookmark()
    }
  }
  if(query.has('model') && !arrival && !query.has('view'))restoreModel(query)
  if(mode==='plan' && query.get('compare')==='troops'){
    // Wait for the canvas to adopt the viewport before capturing both layers.
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(mode!=='plan' || document.querySelector('dialog[open]'))return
      $('#splitEras').click()
      if(!troopButton.hidden)troopButton.click()
    }))
  }
}
start().catch(error=>{
  $('#kind').textContent='Landscape unavailable'
  $('#story').textContent='Check that WebGL 2 is enabled and the local terrain files are available, then reload.'
  console.error(error)
})
