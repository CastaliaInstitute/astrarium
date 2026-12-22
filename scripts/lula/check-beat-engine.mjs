import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

const source=readFileSync('parent-pwa/saucer-beat.js','utf8').replaceAll('export function','function')
const midi=new EventTarget(),window=new EventTarget(),document=new EventTarget()
midi.inputs=new Map()
const api=vm.runInNewContext(source+';({bindBeatEngine,episodeDrive,flightRemaining})',{
  window,document,navigator:{requestMIDIAccess:async()=>midi}
})
let enabled=false,t=0
const messages=[]
const engine=api.bindBeatEngine(()=>enabled,x=>messages.push(x),()=>t)
await new Promise(resolve=>setImmediate(resolve))
const port=Object.assign(new EventTarget(),{state:'connected',type:'input'})
function emit(target,type,props){
  target.dispatchEvent(Object.assign(new Event(type),props))
}
const plug=state=>{port.state=state;emit(midi,'statechange',{port})}
const send=(v,status=153)=>emit(port,'midimessage',{data:new Uint8Array([status,36,v])})
plug('connected');plug('connected')
send(90)
assert.equal(engine.power(.32),.32)
assert.equal(messages.length,1)
enabled=true
send(90,137);send(100,176);send(0);send(100,248)
assert.equal(engine.power(),0)
send(25)
const soft=engine.power()
send(25)
assert.equal(engine.power(),soft)
t+=1800
assert.equal(engine.power(.4),.4)
send(120)
assert(engine.power()>soft)
assert(engine.power(.4)>.4 && engine.power(.4)<=1)
for(let i=0;i<8;i++){t+=180;send(110)}
assert.equal(engine.power(),1)
plug('disconnected')
assert.equal(engine.power(.4),.4)
send(100)
assert.equal(engine.power(),0)
plug('connected')
send(100)
assert(engine.power()>0)
document.hidden=true
emit(document,'visibilitychange',{})
document.hidden=false
assert.equal(engine.power(),0)
emit(window,'astrarium-midi',{role:'Guitar',detail:[144,33,100]})
assert.equal(engine.power(),0)
emit(window,'astrarium-midi',{role:'Drum pad',source:'BLE:pad',detail:[144,33,100]})
assert(engine.power()>0)
emit(window,'astrarium-midi-disconnect',{detail:'BLE:pad'})
assert.equal(engine.power(),0)
send(127)
engine.release()
assert.equal(engine.power(.6),.6)
engine.close()
send(127)
assert.equal(engine.power(),0)
const drive=api.episodeDrive()
let lead=0
for(let i=0;i<30;i++)lead=drive(.8,1/30,12)
assert(lead>.7 && lead<=1)
assert.equal(drive(.8,.03,0),0)
assert.equal(drive(0,.03,10),0)
const score=JSON.parse(readFileSync('player/projectorlauncher/build/episodeAssets/lula/score.json'))
assert.deepEqual(score.map((s,i)=>api.flightRemaining(s,0)>0?i:null).filter(i=>i!==null),
  [25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,116,117,118])
assert.equal(api.flightRemaining(score[118],9),0)
console.log('MIDI attach, beat dynamics, input filtering, disconnect, reset and 19 flight cues passed')
