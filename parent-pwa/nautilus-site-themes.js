import {prepareInstruments,sampledVoice} from './saucer-instruments.js'
import {destinationMusic} from './saucer-destination-music.js'
// Original, reproducible MIDI compositions for destination entries.
const profiles={
 volcano:{match:/volcan|lava|magma|etna|vesuvi|kil[aā]uea|crater/,scale:[0,1,3,5,7,8,10],bpm:104,program:52,bass:38,shape:[0,0,4,1,0,3,1,0],rhythm:[0,.5,1,1.75,2,2.75,3,3.5]},
 canyon:{match:/canyon|gorge|valley|ravine/,scale:[0,2,3,5,7,8,10],bpm:84,program:11,bass:42,shape:[4,2,1,0,2,3,1,0],rhythm:[0,.75,1.5,2,2.5,3,3.5,3.75]},
 cave:{match:/cave|cavern|cenote|karst|sinkhole|underground/,scale:[0,2,3,5,7,9,10],bpm:76,program:10,bass:39,shape:[0,4,2,5,3,1,2,0],rhythm:[0,.5,1.5,2,2.75,3,3.5,3.75]},
 ocean:{match:/ocean|sea\b|seamount|reef|trench|coast|bay\b|atlantis|underwater/,scale:[0,2,4,7,9,12,14],bpm:72,program:89,bass:38,shape:[0,2,4,3,1,4,2,0],rhythm:[0,.5,1,1.5,2.25,2.75,3.25,3.5]},
 mountain:{match:/mount|alps|himalaya|everest|glacier|peak|rockies/,scale:[0,2,4,5,7,9,11],bpm:88,program:60,bass:43,shape:[0,1,2,4,5,4,2,0],rhythm:[0,.5,1,1.5,2,2.5,3,3.5]},
 desert:{match:/desert|dune|sandstone|mesa|plateau/,scale:[0,2,3,5,7,9,10],bpm:96,program:24,bass:40,shape:[0,2,1,4,3,1,2,0],rhythm:[0,.75,1,1.75,2.25,2.75,3,3.5]},
 space:{match:/planet|moon|orbit|galaxy|star|solar system|saturn|jupiter|mars|venus|mercury|neptune|uranus/,scale:[0,2,4,6,7,9,11],bpm:78,program:81,bass:39,shape:[0,4,2,5,4,2,1,0],rhythm:[0,.5,1.25,1.75,2,2.75,3.25,3.75]},
 default:{scale:[0,2,4,5,7,9,11],bpm:92,program:9,bass:42,shape:[0,2,4,2,1,3,2,0],rhythm:[0,.5,1,1.75,2,2.75,3,3.5]}
}
function hash(s){
 let h=2166136261
 for(const c of s){h^=c.codePointAt(0);h=Math.imul(h,16777619)}
 return h>>>0
}
export function composeSiteTheme(site){
 const selected=destinationMusic(site)
 if(selected)return selected
 const id=site.landmark??site.catalogId??site.coast??site.id
 const identity=id&&id!=='coordinates'?String(id):[
  site.name||'Destination',Number.isFinite(site.latitude)?site.latitude.toFixed(4):'',
  Number.isFinite(site.longitude)?site.longitude.toFixed(4):''].join('|')
 const seed=hash(identity),description=[site.name,site.kind,site.info].join(' ').toLowerCase()
 const category=Object.keys(profiles).find(k=>k!=='default'&&profiles[k].match.test(description))||'default'
 const p=profiles[category],root=55+seed%12,bpm=p.bpm+(seed>>>8)%9-4
 const beat=60/bpm,events=[]
 const pitch=(degree,base)=>base+p.scale[((degree%p.scale.length)+p.scale.length)%p.scale.length]+
  12*Math.floor(degree/p.scale.length)
 function add(channel,n,at,duration,velocity){
  events.push({channel,n:Math.max(0,Math.min(127,n)),at:at*beat,duration:duration*beat,velocity})
 }
 for(let bar=0;bar<8;bar++){
  const chord=[0,3,4,0][bar%4],base=bar*4
  add(1,pitch(chord,root-24),base,1.8,72)
  add(1,pitch(chord+4,root-24),base+2,1.75,64)
  for(const d of [0,2,4])add(2,pitch(chord+d,root-12),base,3.7,38)
  p.rhythm.forEach((at,i)=>{
   let d=p.shape[i]
   if(bar%4===1&&i===5)d=(seed>>>12)%5
   if(bar%4===2)d=p.shape[7-i]
   if(bar%4===3&&i>=6)d=0
   const next=p.rhythm[i+1]??4
   add(0,pitch(d,root),base+at,Math.max(.15,(next-at)*.83),78+(i===0?12:0))
  })
 }
 return {key:identity,name:(site.name||'Destination')+' · MIDI theme',category,bpm,
  programs:[p.program,32,48],events,duration:32*beat}
}
function vlq(n){
 let bytes=[n&127]
 while((n>>=7)>0)bytes.unshift((n&127)|128)
 return bytes
}
export function siteThemeMidi(theme){
 const ticks=480,tempo=Math.round(60000000/theme.bpm),events=[]
 events.push({tick:0,bytes:[0xff,0x51,3,(tempo>>16)&255,(tempo>>8)&255,tempo&255]})
 theme.programs.forEach((p,c)=>events.push({tick:0,bytes:[0xc0|c,p]}))
 for(const e of theme.events){
  const start=Math.round(e.at*theme.bpm/60*ticks)
  const end=Math.round((e.at+e.duration)*theme.bpm/60*ticks)
  events.push({tick:start,bytes:[0x90|e.channel,e.n,e.velocity],order:1})
  events.push({tick:end,bytes:[0x80|e.channel,e.n,0],order:0})
 }
 events.sort((a,b)=>a.tick-b.tick||(a.order??0)-(b.order??0))
 let last=0,track=[]
 for(const e of events){track.push(...vlq(e.tick-last),...e.bytes);last=e.tick}
 track.push(0,0xff,0x2f,0)
 const u32=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255]
 return new Uint8Array([77,84,104,100,0,0,0,6,0,0,0,1,1,224,77,84,114,107,...u32(track.length),...track])
}
export function playThemeVoice(context,layer,e,at){
  const duration=e.duration,amp=e.velocity/127*(e.channel===0?.12:e.channel===1?.085:.035)
  const env=context.createGain()
  env.gain.setValueAtTime(.0001,at)
  env.gain.exponentialRampToValueAtTime(amp,at+(e.channel===2?.12:.025))
  env.gain.setValueAtTime(amp*.75,at+Math.max(.13,duration*.7))
  env.gain.exponentialRampToValueAtTime(.0001,at+duration+.1)
  env.connect(layer.gain)
  const type=layer.theme.programs[e.channel]
  if(sampledVoice(context,type,e.n,at,duration,env))return
  const harmonics=e.channel===0&&type!==10?[[1,.8],[2,.16],[3,.04]]:[[1,.85],[2,.15]]
  for(const [multiple,level] of harmonics){
   const osc=context.createOscillator(),g=context.createGain()
   osc.type='sine';osc.frequency.value=440*2**((e.n-69)/12)*multiple
   g.gain.value=level;osc.connect(g);g.connect(env)
   osc.start(at);osc.stop(at+duration+.11)
   osc.onended=()=>{g.disconnect();osc.disconnect()}
  }
 }
export function createSiteThemes(root,onManualPlay=()=>{}){
 const panel=document.createElement('section')
 panel.id='siteThemeControls'
 panel.innerHTML='<strong>Site MIDI theme</strong><div data-name role="status"></div><div data-journey></div><div class="row"><button data-toggle>Play theme</button><button data-save>Download MIDI</button><label><input type="checkbox" data-auto checked> Auto play site themes</label></div>'
 root.append(panel)
 const q=s=>panel.querySelector(s)
 let theme,context,pending=false,generation=0,journey,lastTravel=0
 const layers=new Set(),retiring=new Set()
 const qAuto=q('[data-auto]')
 try{qAuto.checked=localStorage.getItem('siteThemesAuto')!=='off'}catch{}
 qAuto.onchange=()=>{
  try{localStorage.setItem('siteThemesAuto',qAuto.checked?'on':'off')}catch{}
  if(!qAuto.checked)stop()
 }
 function removeLayer(layer,fade){
  if(!layers.has(layer)&&!retiring.has(layer))return
  clearTimeout(layer.cleanup)
  const t=context.currentTime
  layer.gain.gain.cancelScheduledValues(t)
  layer.gain.gain.setTargetAtTime(.0001,t,Math.max(.015,fade/5))
  layers.delete(layer);retiring.add(layer)
  layer.cleanup=setTimeout(()=>{
   clearInterval(layer.timer);layer.gain.disconnect();retiring.delete(layer)
  },Math.max(100,fade*1100))
 }
 function stop(){
  generation++;pending=false
  for(const layer of [...layers,...retiring])removeLayer(layer,.12)
  q('[data-toggle]').textContent='Play theme'
 }
 function tick(layer){
  const horizon=context.currentTime+.16
  while(layer.next<horizon){
   if(layer.index>=layer.events.length){
    layer.origin+=layer.theme.duration;layer.index=0;layer.next=layer.origin
    if(layer.next>=horizon)break
   }
   const e=layer.events[layer.index++],at=layer.origin+e.at
   if(at>=horizon){layer.index--;layer.next=at;break}
   if(at+e.duration>context.currentTime)playThemeVoice(context,layer,e,Math.max(at,context.currentTime))
   layer.next=layer.index<layer.events.length?layer.origin+layer.events[layer.index].at:layer.origin+layer.theme.duration
  }
 }
 async function play(fade=0){
  if(!theme?.events.length)return
  const run=++generation,selected=theme
  pending=true
  try{
   if(!context)context=new AudioContext()
   prepareInstruments(context,theme)
   await context.resume()
   if(run!==generation||selected!==theme)return
   const t=context.currentTime,old=[...layers],gain=context.createGain()
   gain.gain.setValueAtTime(fade?.0001:.7,t)
   if(fade)gain.gain.exponentialRampToValueAtTime(.7,t+fade)
   gain.connect(context.destination)
   const layer={theme:selected,gain,events:[...selected.events].sort((a,b)=>a.at-b.at),
    origin:t+.06,next:t+.06,index:0}
   layers.add(layer);tick(layer);layer.timer=setInterval(()=>tick(layer),40)
   for(const previous of old)removeLayer(previous,fade||.12)
   pending=false;q('[data-toggle]').textContent='Stop theme'
  }catch{if(run===generation){pending=true;q('[data-toggle]').textContent='Play theme'}}
 }
 function select(site,autoplay=true,fade=0){
  if(!site)return
  const composed=composeSiteTheme(site)
  if(theme?.key===composed.key){
   if(autoplay&&qAuto.checked&&!layers.size&&!pending)void play(fade)
   return
  }
  theme=composed
  q('[data-toggle]').disabled=q('[data-save]').disabled=!theme.events.length
  if(!theme.events.length){stop();q('[data-name]').textContent=theme.name;return}
  q('[data-name]').textContent=theme.name+' · '+theme.bpm+' BPM'
  if(autoplay&&qAuto.checked)void play(fade)
  else stop()
 }
 const rad=Math.PI/180
 function angular(a,b){
  const p=a.latitude*rad,q=b.latitude*rad,dl=(b.longitude-a.longitude)*rad
  return 2*Math.asin(Math.min(1,Math.sqrt(Math.sin((q-p)/2)**2+Math.cos(p)*Math.cos(q)*Math.sin(dl/2)**2)))
 }
 function bearing(a,b){
  const p=a.latitude*rad,q=b.latitude*rad,dl=(b.longitude-a.longitude)*rad
  return Math.atan2(Math.sin(dl)*Math.cos(q),Math.cos(p)*Math.sin(q)-Math.sin(p)*Math.cos(q)*Math.cos(dl))
 }
 function along(start,end,point){
  const d=angular(start,point),angle=bearing(start,point)-bearing(start,end)
  return {distance:Math.atan2(Math.sin(d)*Math.cos(angle),Math.cos(d)),
   cross:Math.abs(Math.asin(Math.max(-1,Math.min(1,Math.sin(d)*Math.sin(angle)))))}
 }
 function plan(start,end,candidates=[]){
  journey=null
  if(!start||!end||![start.latitude,start.longitude,end.latitude,end.longitude].every(Number.isFinite)){
   select(end);return
  }
  const length=angular(start,end)
  if(length<20000/6371000){select(end);return}
  const limit=Math.min(250000/6371000,Math.max(25000/6371000,length*.06))
  let departure=start,nearest=40000/6371000
  for(const site of candidates){
   if(!Number.isFinite(site.latitude)||!Number.isFinite(site.longitude))continue
   const d=angular(start,site)
   if(d<nearest){nearest=d;departure=site}
  }
  const stops=[{site:departure,f:0},{site:end,f:1}]
  const options=[]
  for(const site of candidates){
   if(!Number.isFinite(site.latitude)||!Number.isFinite(site.longitude))continue
   const text=[site.name,site.kind,site.info].join(' ').toLowerCase()
   if(!Object.entries(profiles).some(([key,p])=>key!=='space'&&key!=='default'&&p.match.test(text)))continue
   if(site.id&&site.id===end.id)continue
   const p=along(start,end,site),f=p.distance/length
   if(f>.12&&f<.88&&p.cross<limit)options.push({site,f,cross:p.cross})
  }
  options.sort((a,b)=>a.cross-b.cross)
  for(const p of options){
   if(stops.length>=5)break
   if(stops.every(s=>Math.abs(s.f-p.f)>.17))stops.push(p)
  }
  stops.sort((a,b)=>a.f-b.f)
  journey={start,end,length,stops,current:0}
  q('[data-journey]').textContent='Journey · '+stops.length+' musical stops'
  lastTravel=0
  select(end,true,1)
 }
 function travel(latitude,longitude){
  if(!journey||journey.space||!Number.isFinite(latitude)||!Number.isFinite(longitude))return
  const now=performance.now()
  if(now-lastTravel<400)return
  lastTravel=now
  const j=journey,p=along(j.start,j.end,{latitude,longitude})
  const f=Math.max(0,Math.min(1,p.distance/j.length))
  let chosen=0
  for(let i=1;i<j.stops.length;i++){
   const midpoint=(j.stops[i-1].f+j.stops[i].f)/2
   if(f>midpoint+(i>j.current ? .015 : -.015))chosen=i
  }
  if(chosen!==j.current){
   j.current=chosen;select(j.stops[chosen].site,true,2)
  }
 }
 function planProgress(start,end){
  journey={space:true,start,end}
  q('[data-journey]').textContent='Journey · destination theme'
  select(end,true,1)
 }
 function cancelJourney(){journey=null;q('[data-journey]').textContent=''}
 function arrive(){
  if(!journey)return
  const end=journey.end
  journey=null;q('[data-journey]').textContent='Destination reached';select(end,true,2)
 }
 q('[data-toggle]').onclick=()=>{
  if(layers.size||pending)stop()
  else {onManualPlay();void play()}
 }
 q('[data-save]').onclick=()=>{
  if(!theme?.events.length)return
  const url=URL.createObjectURL(new Blob([siteThemeMidi(theme)],{type:'audio/midi'}))
  const a=document.createElement('a');a.href=url
  a.download=(theme.name.replace(/[^\p{L}\p{N}]+/gu,'-')+'.mid');a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 // Browsers can require a gesture before starting audio on a linked destination.
 document.addEventListener('pointerdown',()=>{if(pending&&qAuto.checked)void play()},{passive:true})
 window.addEventListener('pagehide',stop)
 return {select:(...args)=>{cancelJourney();select(...args)},stop,plan,planProgress,travel,arrive,cancelJourney, get panel(){return panel}}
}
