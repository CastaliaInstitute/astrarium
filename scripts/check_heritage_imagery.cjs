// Run against an unpacked Pages inspection directory. No remote requests.
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const source = fs.readFileSync(path.join(process.argv[2], 'earth-imagery.js'), 'utf8')
const requests = []
const draws = []
let maxLevel = 19
const context = vm.createContext({
  navigator:{connection:{}}, AbortSignal, crypto:require('node:crypto').webcrypto,
  OffscreenCanvas: class {
    constructor(width,height) { this.width=width;this.height=height }
    getContext() { return {drawImage:(img,...args)=>{ if (img instanceof context.OffscreenCanvas) draws.push(args) }} }
  },
  createImageBitmap:async()=>({width:256,height:256,close(){}}),
  landscapeImage:async(url,signal)=>{
    signal?.throwIfAborted()
    requests.push(url)
    const level=Number(url.split('/').at(-3))
    return level>maxLevel ? null : {type:'image/jpeg',size:5000}
  }
})
vm.runInContext(source.replace(/^import .*$/m,'').replaceAll('export async','async'),context)
const area={west:-.005,east:.005,north:51.005,south:50.995,tiled:true}
async function test(){
  const signal = new AbortController().signal
  const focus = await context.inspectionImagery(area,signal)
  assert.equal(focus.level,19)
  assert.equal(focus.image.width,1024)
  assert.equal(focus.image.height,1024)
  assert.equal(requests.length,17)
  assert.equal(new Set(requests).size,17)
  assert.equal(draws.length,1)
  requests.length=0
  maxLevel=0
  assert.equal(await context.inspectionImagery(area,signal),null)
  assert.ok(requests.length<=4)
  requests.length=0
  context.navigator.connection.saveData=true
  assert.equal(await context.inspectionImagery(area,signal),null)
  assert.equal(requests.length,0)
  context.navigator.connection.saveData=false
  maxLevel=20
  await assert.rejects(context.inspectionImagery(area,AbortSignal.abort()),{name:'AbortError'})
  const Y = lat => .5-Math.asinh(Math.tan(lat*Math.PI/180))/(2*Math.PI)
  for (const [south,north] of [[49,49.01],[79,81],[-4,4],[-65,-61]]) {
    draws.length=0
    const canvas=await context.localWorldImagery(0,south,.01,north)
    const span=Math.max(.01/360,Y(south)-Y(north))
    const pixels=256*2**Math.min(19,Math.floor(Math.log2(6/span)))
    let row=0
    for(const [,y,,h,,first,,rows] of draws) {
      assert.equal(first,row)
      for(let j=0;j<rows;j++){
        const exact=Y(north+(south-north)*(row+j+.5)/canvas.height)*pixels
        const sampled=y+h*(j+.5)/rows
        const offset=exact-sampled
        assert.ok(Math.abs(offset-256*Math.floor(Y(north)*pixels/256))<.065)
      }
      row+=rows
    }
    assert.equal(row,canvas.height)
    console.log(south,north,draws.length,'strips for',row,'rows')
  }
}
test().catch(error=>{console.error(error);process.exitCode=1})
