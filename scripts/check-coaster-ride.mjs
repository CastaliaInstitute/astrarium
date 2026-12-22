import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {composeSiteTheme,siteThemeMidi} from '../parent-pwa/nautilus-site-themes.js'
import {terrainTour} from '../parent-pwa/saucer-terrain-tour.js'
import {createRide} from '../parent-pwa/saucer-ride.js'
import {installWand} from '../parent-pwa/saucer-wand.js'
import {cues} from '../parent-pwa/painted-score.js'
import {regionalCues} from '../parent-pwa/regional-art-cues.js'
import works from '../parent-pwa/landscapes/works.js'
import {createRequire} from 'node:module'
const {Midi}=createRequire(import.meta.url)('../parent-pwa/vendor/tonejs-midi-2.0.28.js')
const notes=[]
const node=()=>({connect:node,frequency:{},gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},start(){notes.push(this.frequency.value)},stop(){}})
globalThis.window=globalThis
globalThis.AudioContext=class {
  currentTime=0
  createGain=node
  createOscillator=node
  async close(){}
}
globalThis.document={createElement:()=>({style:{},append(){},getContext:()=>({clearRect(){},fillText(){},fillRect(){},beginPath(){},ellipse(){},fill(){}})})}
let panel
const ride=createRide({append(element){panel=element}})
const phrases=new Set()
for(const site of terrainTour){
  const theme=composeSiteTheme(site)
  const phrase=ride.start(site)
  const melody=theme.events.filter(e=>e.channel===0)
  assert.equal(phrase.split(',').length,64)
  assert.equal(ride.duration,theme.duration)
  assert.ok(melody.length>=16)
  assert.ok(new Midi(siteThemeMidi(theme)).duration>12)
  assert.ok(phrase.length<=512)
  phrases.add(phrase)
  notes.length=0
  for(let t=0;t<theme.duration;t+=.03){
    ride.update(t/theme.duration,false,true)
    ride.update(t/theme.duration,false,true)
  }
  const expected=theme.events.slice().sort((a,b)=>a.at-b.at).flatMap(e=>
    (e.channel===0 && theme.programs[0]!==10?[1,2,3]:[1,2]).map(k=>440*2**((e.n-69)/12)*k))
  assert.deepEqual(notes,expected)
  assert.equal(panel.style.display,'block')
  ride.update(1,true,true)
  assert.equal(panel.style.display,'none')
  ride.start({id:'unesco-483',name:'Chichen Itza'})
  assert.equal(ride.start({...site}),phrase)
  ride.stop()
  assert.equal(panel.style.display,'none')
}
console.log(terrainTour.length,'destination scores matched all MIDI channels, holds and repeat visits.',phrases.size,'distinct melody contours')
const load=path=>readFile(new URL('../'+path,import.meta.url))
const sites=JSON.parse(await load('artifacts/hy320f/unesco/close/route.json'))
const rows=[]
let previous=null,skipped=0
for(const site of sites){
  const item={...site,id:'unesco-'+site.id,heritage:true}
  const score=composeSiteTheme(item)
  assert.ok(score.source && score.duration>=15)
  if(score.mode==='guided'){
    skipped++
    assert.equal(ride.start(item),'')
    assert.equal(score.events.length,0)
  }else{
    assert.equal(ride.start(item).split(',').length,64)
    assert.notEqual(score.source,previous,site.name)
    previous=score.source
    assert.ok(score.pulse>0)
    for(const event of score.events)assert.ok(event.at>=0&&event.duration>0&&event.at+event.duration<=score.duration+.002)
  }
  rows.push(['UNESCO',site.id,site.name,score.name,score.source,score.mode])
}
console.log(sites.length,'UNESCO sites,',skipped,'guided,',new Set(rows.filter(r=>r[5]!=='guided').map(r=>r[3])).size,'scores, no repeats')
for(const {properties:work} of works){
  const id=Number(work.image.split('/').pop().split('.')[0])
  const path='art-flight/'+(regionalCues[id]?'regional/':'midi/')+id+'.mid'
  const track=new Midi(await load('parent-pwa/'+path))
  assert.ok(track.duration>0 && cues[id])
  assert.ok((await load('parent-pwa/art-flight/audio/'+id+'.m4a')).length>1000)
  rows.push(['Art',id,work.title,cues[id][0],path,'art'])
}
for(const site of terrainTour){
  const score=composeSiteTheme(site)
  rows.push(['Terrain',site.id,site.name,score.name,score.source,score.mode])
}
console.log(works.length,'Art MIDI cues and sampled performances')
if(process.argv.includes('--catalog')){
  const {writeFile}=await import('node:fs/promises')
  await writeFile('artifacts/destination-music.csv',[['Collection','ID','Destination','Selection','Source','Mode'],...rows].map(r=>r.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\n')+'\n')
}
let now=0,listener,prompt
window.addEventListener=(name,f)=>{if(name==='astrarium-kano')listener=f}
const wand=installWand({append(el){prompt=el}},()=>true,()=>now)
const event=(kind,...bytes)=>listener({detail:{kind,bytes}})
const pose=a=>event('quaternion',...new Uint8Array(new Int16Array([1000*Math.cos(a),0,1000*Math.sin(a),0]).buffer))
const press=()=>{event('button',1);event('button',0)}
event('connected')
pose(0);press();pose(.5);press()
for(const interval of [650,650,650,650,450,450,450,450]){
  now+=interval;pose(0);pose(.5)
}
assert.ok(wand.tempo()>=1.4)
assert.match(prompt.textContent,/sped up/)
now+=2300
assert.equal(wand.tempo(),1)
wand.setScore({pulse:100,meter:3})
for(let i=0;i<3;i++){now+=600;pose(0);pose(.5)}
assert.equal(wand.tempo(),1)
assert.match(prompt.textContent,/3 quicker/)
wand.setScore({pulse:60,meter:4})
for(let i=0;i<8;i++){now+=1000;pose(i<4?.16:0);pose(i<4?.37:.55)}
assert.match(prompt.textContent,/crescendo/)
assert.equal(wand.tempo(),1)
event('disconnected')
console.log('Wand calibration, four steady beats, speed-up and release passed')
