import {transit} from './saucer-transit.js?v=1'
import { requested, placeKey, remember, copyButton } from './mission-links.js?v=1';
import {battlefieldEntries,angle} from './battles/atlas.js'
import {motion,longitude,locate} from './atlas-motion.js?v=510'
import {insulaChart} from './fae-chart.js'
import {coastStops} from './earth-coasts.js'
import {coastMaterial} from './coast-globe.js'
import * as T from './vendor/three.module.js'
import {equipment} from './lunar/locations.js'

const rad=Math.PI/180
const $=id=>document.getElementById(id)
const clean=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
const normal=(lat,lon)=>new T.Vector3().setFromSphericalCoords(1,(90-lat)*rad,lon*rad)
async function json(path){
  const r=await fetch(path)
  if(!r.ok) throw Error(path)
  return r.json()
}

export function installAtlas({hasCourse,starDirection,solarSystem,globe,earth,landmarks,planets,galaxies,visit,route,canvas,camera}){
  const panel=$('atlasPanel'), query=$('atlasQuery'), results=$('atlasHits'), status=$('atlasStatus')
  const navigation=$('navigationDrawer')
  function showLayers(open){
    $('atlasOptions').hidden=!open
    $('atlasLayers').setAttribute('aria-expanded',String(open))
  }
  const loader=new T.TextureLoader(), entries=[], pins=[], layers=new Map()
  const moon=new T.Mesh(new T.SphereGeometry(1,96,64),new T.MeshBasicMaterial())
  moon.scale.setScalar(globe.scale.x*1737.4/6371)
  moon.position.copy(globe.position)
  moon.position.z+=globe.scale.x*384400/6371
  solarSystem.add(moon)
  const earthMaterial=globe.material
  let historicMaterial, past=false, atlantis
  const overlay=new T.Group()
  overlay.rotation.y=Math.PI/2
  globe.add(overlay)
  globe.geometry=new T.SphereGeometry(1,192,128)
  const base=new T.MeshBasicMaterial({color:0x23415b})
  const warn=name=>{ $('atlasWarning').textContent+=name+' unavailable. ' }
  const texture=(url,material)=>transit.track(loader.loadAsync(url).then(map=>{
    map.colorSpace=T.SRGBColorSpace
    material.userData.map=map
    if(material===base && !$('atlasSatellite').checked)return
    material.map=map
    material.color.setHex(0xffffff)
    material.needsUpdate=true
  }).catch(()=>warn(url)))
  let active=null
  let linked=requested.startsWith('place-')?requested:''
  const copy=copyButton(()=>active && placeKey(active),'Copy destination link')
  copy.hidden=true
  status.after(copy)
  const exhibit=new T.Group()
  earth.add(exhibit)
  const add=(item,tags='')=>{
    item.key=clean([item.name,item.kind,item.info,tags].join(' '))
    entries.push(item)
    return item
  }
  const home=add({name:'Earth',kind:'Orbit',body:globe,latitude:22,longitude,info:'Fossils in mint · Simulated satellite orbits'})
  const [gettysburg]=battlefieldEntries().map(item=>add(item,item.tags))
  const coasts=coastStops.map(([coast,name,latitude,longitude])=>{
    $('coastStops').add(new Option(name,coast))
    return add({coast,name,latitude,longitude,body:globe,kind:'Coastlines',info:'Compare the shorelines at the same coordinates.'},'coast 9600 BCE '+coast)
  })
  $('coastStops').onchange=e=>select(coasts.find(c=>c.coast===e.target.value)||home)
  locate(home,canvas)
  const battle={...gettysburg,latitude:angle.lat,longitude:angle.lon}
  const sky=motion({globe,camera,add,home,select,normal,starDirection,battle})
  function locateBattle(){
    $('layer-battle').checked=true
    select({...home,latitude:battle.latitude,longitude:battle.longitude,info:'Select Gettysburg · July 1863'})
    navigation.open=false
  }
  $('battleCenter').onclick=locateBattle
  const lunar=add({name:'Moon',kind:'Orbit',body:moon,latitude:6,longitude:12,info:'Lunar orbit · equipment locations in gold'})
  for(const p of planets) if(p.id!=='earth') add({...p,kind:'Planet',body:p.mesh,latitude:12,longitude:20})
  const meteor=landmarks.find(place=>place.id==='atlantis')
  const summit=add({...meteor,name:'Great Meteor Seamount',kind:'Earth · Reality',landmark:'atlantis',
    dimension:'reality',info:'Swim above the present-day summit.'},'swim dive bathymetry')
  let island
  const nublar=add({name:'Isla Nublar',id:'isla-nublar',type:'earth',kind:'FAE · Island',dimension:'fae',
    latitude:9.8,longitude:-85.95,info:'Fictional dinosaur island off Costa Rica · Drag to orbit, scroll to zoom'},'Saurian Safari dinosaurs')
  for(const place of landmarks.filter(l=>l.id!=='isla-nublar')){
    const entry=add({...place,type:'earth',kind:place.dimension==='fae'?'Earth · Fae':'Landmark',landmark:place.id})
    if(place.id==='atlantis')island=entry
  }
  for(const g of galaxies) add({...g,kind:'Galaxy'})
  function markers(body,items,color,size){
    const geometry=new T.BufferGeometry().setFromPoints(items.map(d=>normal(d.latitude,d.longitude).multiplyScalar(1.001)))
    const points=new T.Points(geometry,new T.PointsMaterial({color,size,sizeAttenuation:false}))
    points.userData.items=items
    body.add(points)
    pins.push(points)
    return points
  }
  const equipmentSites=[]
  for(const [mission,parts] of Object.entries(equipment)) for(const [part,[latitude,longitude]] of Object.entries(parts)){
    equipmentSites.push(add({name:mission+' '+part,kind:'Moon',body:moon,latitude,longitude,info:latitude+'°, '+longitude+'°'}))
  }
  markers(moon,equipmentSites,0xffcc5a,6)
  let remaining=0
  function tryLink(){
    if(!linked)return
    const match=entries.find(item=>placeKey(item)===linked)
    if(match) select(match)
    else if(!remaining){
      linked=''
      navigation.open=true
      $('atlasWarning').textContent+=' Destination unavailable. Choose another destination.'
      showSearch()
    }
  }
  async function catalog(path,name,consume){
    remaining++
    try{consume(await json(path));if(!panel.hidden) search()}
    catch(e){console.error(e);warn(name)}
    finally {
      remaining--;tryLink()
      if(!remaining && window.NautilusGL && !navigation.open){
        const prepare=()=>{if(!navigation.open && !query.value)search()}
        if(window.requestIdleCallback)window.requestIdleCallback(prepare,{timeout:1500})
        else setTimeout(prepare,120)
      }
    }
  }
  catalog('./named-stars.json','Stars',data=>{
    for(const s of data.stars) if(s.distanceLy>0) sky.star(add({...s,type:'star',distance:s.distanceLy,kind:'Star',info:s.distanceLy.toFixed(2)+' light-years'}))
  })
  catalog('./heritage/catalog.json','UNESCO',rows=>{
    $('scienceReadout').catalog=new Map(rows.map(row=>[String(row.id),row]))
    const sites=[]
    for(const s of rows) if(s.location?.length===2 && s.location.every(Number.isFinite)){
      const [latitude,longitude]=s.location
      sites.push(add({type:'earth',latitude,longitude,catalogId:s.id,name:s.name,landmark:s.landmark,kind:'UNESCO',info:[s.countries.join(', '),s.category,s.year,s.criteria].join(' · ')}))
    }
    const heritage=markers(globe,sites,0xffbb49,3)
    const toggle=$('layer-unesco')
    heritage.visible=toggle.checked
    toggle.onchange=()=>{heritage.visible=toggle.checked}
  })
  catalog('./heritage/national-parks.json','Parks',rows=>{
    const sites=[]
    for(const s of rows) if(s.location?.length===2 && s.location.every(Number.isFinite)){
      const [latitude,longitude]=s.location
      sites.push(add({type:'earth',latitude,longitude,catalogId:s.id,name:s.name,landmark:s.landmark,kind:'Parks',
        info:[s.designation,s.countries.join(', '),'Established '+s.year,s.feature].filter(Boolean).join(' · ')}))
    }
    const parks=markers(globe,sites,0x5ad48f,3)
    const toggle=$('layer-parks')
    parks.visible=toggle.checked
    toggle.onchange=()=>{parks.visible=toggle.checked}
  })
  catalog('./dinosaurs/collections.json','Fossils',data=>{
    const sites=[]
    // The projector packages ordered taxa and classification once. The
    // hosted catalog remains a fallback with full PBDB occurrences.
    for(const c of data.navigation??data.collections){
      if(!Number.isFinite(c.lat)||!Number.isFinite(c.lon))continue
      const taxa=c.taxa??[...new Set(c.occurrences.map(o=>o.taxon))]
      const dinosaur=c.dinosaur??c.occurrences.some(o=>o.group==='dinosaur')
      const genus=taxa[0].split(' ')[0].toLowerCase()
      const model=genus==='tyrannosaurus'?'tyrannosaurus-rex':
        ['stegosaurus','diplodocus','velociraptor','spinosaurus','plesiosaurus','ichthyosaurus','mosasaurus'].includes(genus)?genus:null
      sites.push(add({type:'earth',latitude:c.lat,longitude:c.lon,catalogId:c.id??[c.name,c.lat,c.lon].join('-'),model,name:taxa[0]+' · '+c.name,
        kind:dinosaur?'Dinosaur':'Fossil',info:[c.country,c.earlyInterval,taxa.join(', '),'Paleobiology Database CC BY 4.0'].join(' · ')}))
    }
    markers(globe,sites,0x61ffca,2)
  })
  async function reconstruct(item){
    try{
      const [{GLTFLoader},{DRACOLoader}]=await Promise.all([import('./vendor/GLTFLoader.js'),import('./vendor/DRACOLoader.js')])
      const draco=new DRACOLoader().setDecoderPath('./vendor/draco/')
      const {scene}=await new GLTFLoader().setDRACOLoader(draco).loadAsync('./dinosaurs/'+item.model+'-reconstruction.glb').finally(()=>draco.dispose())
      if(active!==item)return
      const box=new T.Box3().setFromObject(scene)
      scene.position.sub(box.getCenter(new T.Vector3()))
      scene.position.y+=box.getSize(new T.Vector3()).y/2
      exhibit.scale.setScalar(14/box.getSize(new T.Vector3()).length())
      exhibit.rotation.y=.9
      exhibit.add(scene)
    }catch(e){warn('Reconstruction')}
  }
  function select(item,initializing=false){
    linked=''
    if(item.battleURL){
      location.assign(item.battleURL)
      return
    }
    if(!initializing && transit.available){
      navigation.open=false
      return transit.go(item.name,()=>select(item))
    }
    sky.choose(item)
    showLayers(false)
    active=item
    copy.hidden=false
    $('sceneTitle').textContent=item.name
    $('sceneDescription').textContent=item.info||item.kind
    exhibit.clear()
    if(item.model)reconstruct(item)
    if(item.body===moon && !moon.material.map)texture('./lunar/half-moon.jpg',moon.material)
    if(item.body===globe && !base.map) texture('./sky/planets/earth-blue-marble.jpg',base)
    status.textContent=item.name+' · '+(item.info||item.kind)+(item.model?' · Mint reconstruction':'')
    panel.hidden=true
    query.value=''
    const arrival=visit(item)
    if(!initializing && !item.battleURL) remember(placeKey(item))
    return arrival
  }
  const resultLimit=32
  // Preserve catalog order for ties. Compute each rank once and sort
  // only distinct match offsets, not every satellite or fossil record.
  function rankedMatches(q){
    const kind=q==='unesco'?'UNESCO':/^dinosaurs?$/.test(q)?'Dinosaur':null
    const ranks=new Map()
    for(const item of entries){
      if(kind && item.kind!==kind)continue
      const rank=item.key.indexOf(q)
      if(!kind && rank<0)continue
      let group=ranks.get(rank)
      if(!group)ranks.set(rank,group=[])
      if(group.length<resultLimit)group.push(item)
      if(group.length===resultLimit && rank===(kind?-1:0))break
    }
    const hits=[]
    for(const rank of [...ranks.keys()].sort((a,b)=>a-b)){
      hits.push(...ranks.get(rank).slice(0,resultLimit-hits.length))
      if(hits.length===resultLimit)break
    }
    return hits
  }
  let suggestions=[],suggestionCount=-1
  function defaultMatches(){
    if(suggestionCount!==entries.length){
      suggestionCount=entries.length
      suggestions=[nublar,lunar,gettysburg,summit,island,...['tyrannosaurus rex','machu picchu','apollo 11','sirius','jupiter'].map(term=>entries.find(x=>x.key.includes(term))).filter(Boolean)]
    }
    return suggestions
  }
  let shownQuery=null,shownCount=-1
  function search(){
    const q=clean(query.value.trim()).replace(/\bgettysberg\b/g,'gettysburg')
    // Reuse the buttons on reopen, including their focus and scroll targets.
    if(q===shownQuery && shownCount===entries.length && results.childNodes.length)return
    shownQuery=q
    shownCount=entries.length
    const hits=q?rankedMatches(q):defaultMatches()
    // Scroll before editing the DOM so the browser can batch the new rows.
    results.scrollTop=0
    $('atlasPrompt').textContent=q?'Search results':'Choose a destination'
    results.classList.toggle('suggestions',!q)
    const rows=document.createDocumentFragment()
    for(const item of hits){
      const button=document.createElement('button')
      const fullName=item.kind+' · '+item.name
      button.title=fullName
      button.textContent=item===nublar?'FAE · Isla Nublar':q?fullName:item.name.split(' · ')[0].replace('Historic Sanctuary of ','').replace(' station','')
      button.onclick=()=>select(item)
      rows.append(button)
    }
    if(!hits.length)rows.append('No matches yet')
    results.replaceChildren(rows)
  }
  function showSearch(){
    showLayers(false)
    panel.hidden=false
    search()
  }
  // Writing scrollTop forces a synchronous layout on Chrome 83. A new
  // panel already starts at the top, so only reset after actual scrolling.
  const displayPanel=navigation.querySelector('.display-panel')
  let needsReset=false
  displayPanel.addEventListener('scroll',()=>{needsReset=displayPanel.scrollTop!==0},{passive:true})
  navigation.addEventListener('toggle',()=>{
    if(!navigation.open){showLayers(false);return}
    if(needsReset)displayPanel.scrollTop=0
    if(!hasCourse() && $('atlasOptions').hidden)showSearch()
  })
  query.onfocus=query.onclick=query.oninput=showSearch
  query.onkeydown=e=>{
    e.stopPropagation()
    if(e.key==='Enter')results.querySelector('button')?.click()
    if(e.key==='Escape'){panel.hidden=true;query.blur()}
  }
  $('atlasEarth').onclick=()=>select(home)
  $('atlasLayers').onclick=()=>{
    const show=$('atlasOptions').hidden
    panel.hidden=true
    if(show && active?.body!==globe){
      select(home)
      navigation.open=true
    }
    showLayers(show)
    if(!show&&!hasCourse())showSearch()
  }
  $('dockSearch').onclick=()=>{
    navigation.open=true
    query.value=''
    showSearch()
    if(!window.NautilusGL)query.focus({preventScroll:true})
  }
  $('dockEarth').onclick=()=>select(home)
  $('dockLayers').onclick=()=>{
    if(active?.body!==globe)select(home)
    navigation.open=true
    panel.hidden=true
    showLayers(true)
    if(needsReset)displayPanel.scrollTop=0
  }
  $('atlasSatellite').onchange=e=>{
    base.color.setHex(e.target.checked?0xffffff:0x23415b)
    base.map=e.target.checked?base.userData.map:null
    base.needsUpdate=true
  }
  async function toggle(input){
    const id=input.value
    if(layers.has(id)){layers.get(id).visible=input.checked;return}
    input.disabled=true
    try{
      const group=new T.Group()
      if(id==='weather'){
        const coords=[[39,-105],[41,-74],[19,-99],[-23,-46],[-34,-58],[51,0],[48,2],[31,31],[6,3],[-34,18],[55,37],[28,77],[35,139],[31,121],[-34,151],[1,104],[64,-22],[61,-150],[25,55],[-1,37]]
        const rows=await json('https://api.open-meteo.com/v1/forecast?latitude='+coords.map(p=>p[0])+'&longitude='+coords.map(p=>p[1])+'&current=temperature_2m,cloud_cover')
        rows.forEach(({current},i)=>{
          const badge=document.createElement('canvas')
          badge.width=160;badge.height=72
          const ctx=badge.getContext('2d')
          ctx.fillStyle='#03162bd9';ctx.fillRect(0,0,160,72)
          ctx.fillStyle='white';ctx.font='bold 42px system-ui'
          ctx.fillText((current.cloud_cover>50?'☁':'☀')+Math.round(current.temperature_2m)+'°',6,51)
          const sprite=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(badge)}))
          sprite.position.copy(normal(...coords[i])).multiplyScalar(1.015)
          sprite.scale.set(.17,.077,1)
          group.add(sprite)
        })
        $('atlasWeatherTime').textContent=rows[0].current.time+' UTC · °C'
      }else{
        const lines=await json('./atlas-data/'+id+'.json'), vertices=[]
        for(const line of lines){
          let last
          for(const [lon,lat] of line){
            const p=normal(lat,lon).multiplyScalar(1.002)
            if(last)vertices.push(last,p)
            last=p
          }
        }
        group.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(vertices),new T.LineBasicMaterial({color:id==='political'?0xfff5b1:0xff7652})))
      }
      layers.set(id,group)
      globe.add(group)
    }catch(e){input.checked=false;warn(id)}
    finally{input.disabled=false}
  }
  for(const input of $('atlasOptions').querySelectorAll('input[value]'))input.onchange=()=>toggle(input)
  let start
  canvas.addEventListener('pointerdown',e=>{start=[e.clientX,e.clientY];panel.hidden=true})
  canvas.addEventListener('click',e=>{
    if(!active?.body||!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])>5)return
    const rect=canvas.getBoundingClientRect(),ray=new T.Raycaster()
    ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},camera)
    ray.params.Points.threshold=active.body.scale.x*.025
    const hit=ray.intersectObjects(pins.filter(p=>p.visible&&p.parent===active.body),false)[0]
    if(hit){
      const site=hit.object.userData.items[hit.index]
      const eye=camera.position.clone().sub(active.body.position)
      if(eye.dot(normal(site.latitude,site.longitude))>active.body.scale.x)select(site)
    }
  })
  if(navigation.open&&!hasCourse())showSearch()
  if(linked)queueMicrotask(tryLink)
  const initial=requested?null:route.get('atlas')
  if(initial)queueMicrotask(()=>{
    if(initial==='battles'){locateBattle();return}
    if(['isla-nublar','nublar','isla nublar'].includes(initial.toLowerCase())){select(nublar,true);return}
    if(initial==='great-meteor'||initial==='atlantis'){
      select(initial==='atlantis'?island:summit,true)
      return
    }
    const coast=coasts.find(item=>item.coast===initial)
    if(coast){select(coast,true);return}
    select(initial==='moon'?lunar:home,true)
    if(!['moon','earth'].includes(initial)){navigation.open=true;query.value=initial;showSearch()}
    else if(navigation.open&&!hasCourse())showSearch()
  })
  return {
    navigate(name){
      const matches=entries.filter(item=>clean(item.name)===clean(name)&&!item.battleURL)
      if(matches.length!==1)return false
      select(matches[0])
      return true
    },
    update(state,show,site){sky.update(active,state,show,site)},
    locate(x,y,z){if(exhibit.children.length)exhibit.position.set(x,y,z)},
    setCoasts(grid,maxSize,fae,drop){
      if(fae && !atlantis){
        atlantis=insulaChart()
        overlay.add(atlantis)
      }
      overlay.visible=fae && active?.body===globe
      past=Boolean(grid)
      if(grid && !historicMaterial)historicMaterial=coastMaterial(grid,maxSize)
      if(historicMaterial)historicMaterial.uniforms.drop.value=drop
      if(active?.body===globe){
        globe.material=past?historicMaterial:base
        $('coastStops').value=active.coast||''
        status.textContent=past?'Gold shows exposed seabed · NOAA ETOPO 2022':
          active.name+' · '+active.info
      }
    },
    orbitMode(enabled){
      if(!enabled)overlay.visible=false
      if(base.map)base.userData.map=base.map
      globe.material=enabled?(past?historicMaterial:base):earthMaterial
      globe.rotation.y=enabled?-Math.PI/2:0
      moon.rotation.y=-Math.PI/2
      for(const child of [...pins,...layers.values()])child.rotation.y=Math.PI/2
    }
  }
}
