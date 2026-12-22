import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import vm from 'node:vm'
const source=readFileSync('scripts/lula/festival.js','utf8').replaceAll('export function','function')
const {festivalPart,orchestra}=vm.runInNewContext(source+';({festivalPart,orchestra})')
const root='player/projectorlauncher/build/episodeAssets/lula/'
const score=JSON.parse(readFileSync(root+'score.json'))
const holds=[]
const parts=new Set()
for(const [index,cue] of score.entries()){
 const game=festivalPart(cue)
 const voice=readFileSync(root+'cues/voice'+index+'.pcm')
 const music=readFileSync(root+'cues/music'+index+'.pcm')
 if(cue.wait || game?.hold){
   const n=game?.hold ? game.hold*48000 : voice.length
   assert(voice.subarray(n-2400,n+2400).every(x=>x===0),'Voice across pause '+cue.at)
   assert(music.subarray(n-12,n+12).every(x=>x===0),'Pop at pause '+cue.at)
 }
 if(cue.move==='freeze'){
   for(const stem of [music,voice])assert(stem.subarray(11*48000,318*2000).every(x=>x===0))
 }
 if(!game)continue
 parts.add(game.name)
 assert(!cue.wait)
 if(game.hold){
   assert(game.hold>0 && game.hold<cue.seconds)
   holds.push(cue.at+game.hold)
   const bytes=readFileSync(root+'cues/voice'+index+'.pcm')
   const offset=game.hold*48000
   assert(bytes.subarray(offset-2400,offset+2400).every(x=>x===0),'Dialogue cut by '+game.name)
 }
}
assert.deepEqual(holds,[1160.2,1413.4])
assert.equal(parts.size,9)
const notes=[]
const ctx={currentTime:0,createOscillator(){return {frequency:{},connect(g){return g},start(t){notes.push([t,this.frequency.value])},stop(){}}},createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}}}}
const strike=orchestra(ctx)
assert.equal(strike('cave').step,0)
assert.deepEqual(notes.map(n=>n[0]),[0,.32,.64])
assert.equal(strike('cave'),undefined)
ctx.currentTime=1
assert.equal(strike('dance').step,0)
ctx.currentTime=1.5
assert.equal(strike('dance').interval,.5)
assert.equal(notes.length,9)
console.log('Nine musical activities, two clean dialogue holds, echo timing and conducting passed')

// Drive the actual scheduler through every cue with a virtual Web Audio clock.
const live=readFileSync('scripts/lula/live.js','utf8').replace(/^import .*$/gm,'').replace('export async function live','async function live')
const ui=[],listeners={},events=[],poses=[],starts=[]
let clock
const window={addEventListener:(key,fn)=>{listeners[key]=fn},LulaStage:{playing(){},beat(){}}}
const document={body:{append(){}},getElementById:()=>({}),querySelector(){},addEventListener:window.addEventListener,createElement(){
 const el={style:{cssText:''},setAttribute(){},append(){}}
 ui.push(el)
 return el
}}
const renderer={domElement:{addEventListener(){}}}
const native={score,control(){},draw(s,t){assert(t>=0&&t<=s.seconds);poses.push(score.indexOf(s))}}
const env={window,document,URLSearchParams,location:{search:''},sessionStorage:{removeItem(){}},navigator:{},
 performance:{now:()=>clock.currentTime*1000},console:{info:(...args)=>events.push(args),error:e=>{throw Error(e)}},
 fetch:async path=>({ok:true,arrayBuffer:async()=>{
   const b=readFileSync(root+path)
   return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)
 }}),
 AudioContext:class{
   constructor(){clock=this;this.currentTime=0}
   resume(){this.state='running'}
   suspend(){this.state='suspended'}
   createBuffer(_,length){return {duration:length/24000,getChannelData:()=>new Float32Array(length)}}
   createBufferSource(){return {connect(g){return g},stop(){},start(at,offset,duration){
     if(duration!==undefined){
       assert(offset>=0&&duration>0 && duration+offset<=this.buffer.duration+.0001)
       starts.push(duration)
     }else if(this.onended)queueMicrotask(this.onended)
   }}}
   createGain(){return {...ctx.createGain(),gain:{...ctx.createGain().gain,value:0}}}
   createOscillator(){const o=ctx.createOscillator();o.frequency=ctx.createGain().gain;return o}
 }
}
const midiSource=readFileSync('parent-pwa/saucer-beat.js','utf8').replaceAll('export function','function')
const run=vm.runInNewContext(midiSource+'\n'+source+'\n'+live+'\nlive',env)
const tick=await run(renderer,null,null,()=>({state:{},step(){},reset(){}}),native)
const turns=[]
for(let frame=0;frame<16000;frame++){
 clock.currentTime+=.1
 tick(clock.currentTime*1000)
 await new Promise(resolve=>setImmediate(resolve))
 if(ui[1].textContent==='Play again')break
 if(events.at(-1)?.[0]==='Lula waiting for'){
   const kind=events.pop()[1]
   turns.push(kind)
   if(kind==='curtain'){
     const first=turns.length===4
     const wrong=first?ui[2]:ui[1]
     wrong.onclick()
     await new Promise(resolve=>setImmediate(resolve))
     assert.match(wrong.textContent,first?/Try Finn/:/Try Nautilus/)
     assert(!ui[1].hidden&&!ui[2].hidden)
     if(first)ui[1].onclick()
     else listeners.keydown({key:'ArrowRight',preventDefault(){}})
     assert(ui[1].hidden&&ui[2].hidden)
   }
   else for(let i=0;i<2;i++){
     clock.currentTime+=.38
     listeners['astrarium-midi']({detail:[144,36,90]})
   }
   await new Promise(resolve=>setImmediate(resolve))
 }
}
assert.equal(ui[1].textContent,'Play again')
assert.deepEqual([...new Set(poses)],score.map((_,i)=>i))
assert.deepEqual(turns,['drum','drum','drum','curtain','curtain','dance','night'])
assert(Math.abs(starts.reduce((a,b)=>a+b,0)-2*1430)<.001)
console.log('All 126 scenes, 7 interactive stops and both full audio stems passed')
