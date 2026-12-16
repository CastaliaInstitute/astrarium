import * as T from './vendor/three.module.js'
import zones from './atlas-longitudes.js'
const rad=Math.PI/180
const $=id=>document.getElementById(id)
export const longitude=zones[Intl.DateTimeFormat().resolvedOptions().timeZone]??-new Date().getTimezoneOffset()/4
export function locate(home,canvas){
  let moved=false
  for(const type of ['pointerdown','wheel'])canvas.addEventListener(type,()=>moved=true,{once:true})
  navigator.permissions?.query({name:'geolocation'}).then(p=>{
    if(p.state==='granted')navigator.geolocation.getCurrentPosition(pos=>{
      if(!moved)home.longitude=pos.coords.longitude
    },()=>{},{maximumAge:300000,timeout:5000})
  }).catch(()=>{})
}
// Demonstration routes and accelerated orbit phases. No live tracking feed.
const routes={
 air:[['Denver – Chicago',40,-105,42,-88],['Seattle – San Francisco',47,-122,38,-122],['Boston – Dublin',42,-71,53,-6],['London – Madrid',51,0,40,-4],['Tokyo – Seoul',36,140,37,127],['Lima – Santiago',-12,-77,-33,-71],['Sydney – Brisbane',-34,151,-27,153],['Cairo – Nairobi',30,31,-1,37],['Dubai – Delhi',25,55,29,77]],
 boat:[['Eastern Pacific',20,-135,46,-128],['Gulf of Mexico',24,-94,26,-86],['North Atlantic',32,-65,46,-24],['Mediterranean',34,17,34,29],['Indian Ocean',-24,58,-14,94],['Philippine Sea',14,129,31,143],['South Atlantic',-31,-41,-35,14]],
 train:[['California coast',34,-118,35,-120,37,-122],['Northeast Corridor',39,-77,40,-75,41,-74,42,-71],['Front Range',38.8,-104.8,39.7,-105,40.6,-105],['Paris – Lyon',49,2,47,4,46,5],['Osaka – Tokyo',35,135,35,137,36,140],['Delhi – Agra',29,77,27,78],['Beijing – Shanghai',40,116,37,117,32,119,31,121]]
}
const icons={
 satellite:'M9 9h6v6H9zM1 7h6v10H1zM17 7h6v10h-6zM11 3h2v5h-2zM8 18h8l-4 4z',
 air:'M12 1l2 3v5l9 6v2l-9-3v5l3 2v2l-5-1-5 1v-2l3-2v-5l-9 3v-2l9-6V4z',
 boat:'M2 12l10-3 10 3-4 7H6zM7 9V5h4V2h2v3h4v4l-5-2zM3 21h18v2H3z',
 train:'M5 3h14v14H5zM8 5v6h8V5zM8 18h8l4 5h-3l-2-2H9l-2 2H4z',
 star:'M12 0l2 9 10 3-10 2-2 10-2-10-10-2 10-3z'
}
const colors={air:'#9af1ff',boat:'#73c4ff',train:'#ffbe74',satellite:'#a1f4ef',star:'#fff5da'}
export function motion({globe,camera,add,home,select,normal,starDirection}){
  const group=$('skyLabels'), markers=[]
  let last=0,selected=null
  function marker(type,name,position,action){
    const b=document.createElement('button')
    b.className='movingPoint '+type
    b.style.color=colors[type]
    b.title=name
    b.setAttribute('aria-label',name)
    b.innerHTML='<svg viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" d="'+icons[type]+'"/></svg><span></span>'
    b.lastChild.textContent=name
    b.onclick=action
    group.append(b)
    markers.push({type,b,position})
  }
  // Representative orbital shells, with exaggerated heights for readability.
  const satellites=[['ISS',51.6],['Hubble',28.5],['Landsat 9',98.2],['Aqua',98.2],['NOAA 20',98.7],['Terra',98.2],['Sentinel-2A',98.6],['Tiangong',41.5],['Landsat 8',98.2],['Suomi NPP',98.7],['Sentinel-3A',98.7],['Aura',98.2]]
  satellites.forEach(([name,inclination],i)=>{
    const point=t=>new T.Vector3().setFromSphericalCoords(1.17+i%3*.05,Math.PI/2,t/(49+i)+i*2.4)
      .applyAxisAngle(new T.Vector3(0,0,1),inclination*rad).applyAxisAngle(new T.Vector3(0,1,0),i*2.1)
    const item=add({...home,name,kind:'Satellite',info:'Illustrative orbit · '+inclination+'° inclination',point},name==='ISS'?'International Space Station':'')
    marker('satellite',name,point,()=>select(item))
  })
  for(const [type,paths] of Object.entries(routes))paths.forEach(([name,...coords],i)=>{
    const points=[]
    for(let j=0;j<coords.length;j+=2)points.push(normal(coords[j],coords[j+1]))
    marker(type,name,t=>{
      const phase=(.5+.5*Math.sin(.045*t+i))*(points.length-1)
      const j=Math.min(points.length-2,Math.floor(phase))
      return points[j].clone().lerp(points[j+1],phase-j).normalize().multiplyScalar(1.006)
    },()=>{selected={name,info:'Illustrative '+type+' route'}})
  })
  const screen=new T.Vector3(),eye=new T.Vector3()
  return {
    star(item){
      const p=starDirection(item)
      marker('star',item.name,()=>p,()=>select(item))
    },
    choose(item){
      selected=null
      if(!item.point)return
      $('layer-satellite').checked=true
      const p=item.point(performance.now()/1000)
      item.latitude=Math.asin(p.y/p.length())/rad
      item.longitude=Math.atan2(p.x,p.z)/rad
    },
    update(active,state,show){
      const now=performance.now()
      if(now-last<80)return
      last=now
      const orbit=show&&active?.body===globe
      group.hidden=!orbit
      const item=selected||active
      const set=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text}
      set('sceneTitle',item?.name||'Nautilus')
      set('sceneState',state)
      set('sceneDescription',item?.info||item?.kind||'Explore the sky and Earth')
      if(!orbit)return
      camera.updateMatrixWorld()
      eye.subVectors(camera.position,globe.position).divideScalar(globe.scale.x)
      const occupied=[]
      const w=innerWidth,h=innerHeight
      let starCount=0
      for(const {type,b,position} of markers){
        b.hidden=true
        if(!$('layer-'+type).checked)continue
        const p=position(now/1000)
        const delta=p.clone().sub(eye)
        const k=T.MathUtils.clamp(-eye.dot(delta)/delta.lengthSq(),0,1)
        if(delta.multiplyScalar(k).add(eye).lengthSq()<1)continue
        screen.copy(p).multiplyScalar(globe.scale.x).add(globe.position).project(camera)
        const x=(screen.x+1)*w/2,y=(1-screen.y)*h/2
        if(Math.abs(screen.z)>1||x<16||x>w-16||y<22||y>h-99)continue
        if(y<92&&Math.abs(x-w/2)<205)continue
        if(type==='star'&&starCount>=6)continue
        const gap=routes[type]?15:(w<550?43:76)
        if(occupied.some(a=>Math.abs(a.x-x)<gap&&Math.abs(a.y-y)<Math.min(35,gap)))continue
        occupied.push({x,y})
        if(type==='star')starCount++
        b.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)'
        b.hidden=false
      }
    }
  }
}
