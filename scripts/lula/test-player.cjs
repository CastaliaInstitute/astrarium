const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict')
const {chromium}=require('playwright')
const folder=process.env.LULA_OUTPUT || 'artifacts/videos'
;(async()=>{
const server=http.createServer((req,res)=>{
 if(req.url.startsWith('/puppets-xibalba.mp4')){
 const file=folder+'/puppets-xibalba.mp4',size=fs.statSync(file).size
 const [,a,b]=/bytes=(\d+)-(\d*)/.exec(req.headers.range||'')||[]
 const start=Number(a||0),end=Number(b||size-1)
 res.writeHead(a?206:200,{'Content-Type':'video/mp4','Accept-Ranges':'bytes','Content-Length':end-start+1,...(a?{'Content-Range':'bytes '+start+'-'+end+'/'+size}:{})})
 const stream=fs.createReadStream(file,{start,end});res.on('close',()=>stream.destroy());stream.pipe(res)
 }else{res.writeHead(200,{'Content-Type':'text/html'});res.end(fs.readFileSync(folder+'/puppets-xibalba.html'))}
})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage({viewport:{width:900,height:760},hasTouch:true}),errors=[]
p.on('pageerror',e=>errors.push(e.message))
await p.addInitScript(()=>Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>({inputs:new Map([['kit',window.kit={name:'Simulated drum pad'}]])})}))
await p.goto(process.argv[2]||'http://127.0.0.1:'+server.address().port+'/')
await p.waitForFunction(()=>document.querySelector('video').readyState>=1)
assert.equal(Math.round(await p.evaluate(()=>movie.duration)),1430)
await p.click('#jump')
await p.waitForFunction(()=>movie.currentTime>=179&&!movie.paused)
for(const [idx,t] of [201.7,226.7,242.4].entries()){
 await p.evaluate(t=>movie.currentTime=t-.4,t)
 await p.waitForSelector('#turn:visible',{timeout:12000})
 assert.equal(await p.evaluate(()=>active),idx)
 if(!idx){
 await p.screenshot({path:'/tmp/lula/paper/pad.png'})
 await p.tap('#pad');await p.waitForTimeout(200);await p.tap('#pad')
 }else if(idx===1){
 await p.keyboard.press('Space');await p.waitForTimeout(200);await p.keyboard.press('Space')
 }else{
 await p.click('#midi')
 await p.evaluate(()=>kit.onmidimessage({data:[144,38,0]}))
 assert.equal(await p.evaluate(()=>count),0)
 for(let j=0;j<2;j++){await p.evaluate(()=>kit.onmidimessage({data:[153,38,86]}));await p.waitForTimeout(160)}
 }
 await p.waitForFunction(()=>active===-1&&!movie.paused,null,{timeout:5000})
 console.log('Turn',idx+1,'passed')
}
await p.click('#watch');await p.evaluate(()=>movie.currentTime=201.35)
await p.waitForFunction(()=>movie.currentTime>202.5,null,{timeout:6000})
await p.click('#join');await p.evaluate(()=>movie.currentTime=201.28)
await p.waitForSelector('#turn:visible');await p.click('#skip')
await p.waitForFunction(()=>movie.currentTime>202.5)
await p.click('#puzzle')
await p.waitForFunction(()=>movie.currentTime>=951&&!movie.paused)
await p.evaluate(()=>movie.currentTime=971.2)
await p.waitForSelector('#doors:visible')
await p.click('#doors button:first-child')
await p.waitForSelector('#doors button.heard')
await p.screenshot({path:'/tmp/lula/paper/curtains.png'})
await p.waitForTimeout(2200)
await p.click('#doors button:last-child')
await p.waitForFunction(()=>active===-1&&!movie.paused&&finished.has(4),null,{timeout:6000})
console.log("Both curtain replies passed")
assert.deepEqual(errors,[])
console.log('Watch, rewind, skip passed')
}finally{await b.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)})
