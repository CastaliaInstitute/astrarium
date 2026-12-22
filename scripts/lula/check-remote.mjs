import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const source=readFileSync('parent-pwa/saucer-reality.js','utf8')
const listeners={}
const target={addEventListener(name,fn){listeners[name]=fn},getBoundingClientRect:()=>({left:0,top:0,width:1920,height:1080}),clientHeight:1080,setPointerCapture(){}}
const bind=vm.runInNewContext(source.slice(source.indexOf('export function bindRemoteFlight')).replaceAll('export ','')+'\nbindRemoteFlight',{window:target,document:target,performance:{now:()=>100}})
let active=true
const stick=bind(target,()=>active,true)
function send(type,fields={}){
 let consumed=false
 listeners[type]({type,button:0,pointerType:'mouse',pointerId:1,preventDefault(){consumed=true},stopImmediatePropagation(){consumed=true},...fields})
 return consumed
}
function run(now,flight=true,n=30){
 for(let i=0;i<n;i++)stick.step(.033,now,flight)
 return stick.state
}
send('pointermove',{clientX:1810,clientY:90})
assert(run(200).lookX>.7 && stick.state.lookY>.7)
assert.equal(stick.state.turn,0)
assert.equal(run(2200,true,55).lookX,0)
assert(send('keydown',{code:'ArrowLeft'}))
assert(run(2300).turn<-.98)
send('keyup',{code:'ArrowLeft'})
assert.equal(run(2500,true,55).turn,0)
send('keydown',{code:'ArrowUp'})
assert(run(2600,false).lookY>.98)
assert.equal(stick.state.climb,0)
send('blur')
send('pointerdown',{clientX:900,clientY:500})
send('pointermove',{clientX:1200,clientY:200,buttons:1})
assert(run(2700).turn>.98 && stick.state.climb>.98)
send('pointercancel')
assert.equal(run(2800,true,55).turn,0)
active=false
assert.equal(send('keydown',{code:'ArrowRight'}),false)
assert.equal(run(3000).turn,0)
console.log('Remote glance, return, steering, blur, cancel and story priority passed')

// Android WebView can send a key name without a physical keyboard code.
// Exercise the curtain handler with both forms of D-pad input.
const live=readFileSync('scripts/lula/live.js','utf8')
const start=live.indexOf("document.addEventListener('keydown'")
const end=live.indexOf('const drive=episodeDrive()',start)
assert(start>0 && end>start)
const selections=[]
const curtain={document:target,phase:'curtain',choose:side=>selections.push(side)}
vm.runInNewContext(live.slice(start,end),curtain)
assert(send('keydown',{key:'ArrowLeft',code:''}))
assert(send('keydown',{key:'ArrowRight',code:'Unidentified'}))
assert(send('keydown',{code:'ArrowRight'}))
send('keydown',{key:'ArrowRight',repeat:true})
curtain.phase='play'
send('keydown',{key:'ArrowRight'})
assert.deepEqual(selections,[0,1,1])
console.log('Curtain D-pad selection, repeats and steering priority passed')
