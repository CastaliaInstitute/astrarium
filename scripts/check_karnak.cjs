const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict')
const dir='artifacts/karnak',root='/tmp/unesco-home-quiet'
fs.mkdirSync(dir,{recursive:true})
;(async()=>{
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const mobile=!!process.env.MOBILE
const p=await browser.newPage({viewport:mobile?{width:390,height:800}:{width:960,height:600}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
await p.route('**/*',async r=>{
 const path=new URL(r.request().url()).pathname
 if(path.endsWith('/inspect.js')){
  const code=process.env.LIVE?await (await r.fetch()).text():fs.readFileSync(root+path,'utf8')
  return r.fulfill({contentType:'text/javascript',body:code.replace('terrainInspection(motion, target, 1 - (holdUntil - now) / terrainDuration());','terrainInspection(motion,target,window.seek);window.drew=window.seek;holdUntil=now+19000*(1-window.seek);')+`
  window.seek=0;
  window.stats=()=>{
    const hall=earth.ground.getObjectByName('Karnak Great Hypostyle Hall');
    if(!hall||!earth.localTerrainReady())return;
    return [hall.children[0].count,hall.children[1].count,anchor.lat,anchor.lon,!!earth.ground.material.map]
  }`})
 }
 if(!process.env.LIVE&&(path==='/unesco/'||/\/(earth-approach.js|piazza-blocks.js|blocks-87.json)$/.test(path)||path.includes('/specimens/')))return r.fulfill({path:root+path+(path==='/unesco/'?'index.html':'')})
 return r.continue()
})
await p.goto('https://astrarium.castalia.institute/unesco/?site=87',{waitUntil:'commit'})
const data=await(await p.waitForFunction(()=>window.stats?.(),null,{timeout:45000})).jsonValue()
assert.deepEqual(data,[12,122,25.718578,32.657928,true])
for(const n of [0,35,43,48,50,53,56,60,66,70,88]){
 await p.evaluate(n=>window.seek=n/100,n)
 await p.waitForFunction(n=>window.drew===n/100,n)
 await p.screenshot({path:dir+'/'+(mobile?'phone-':'')+n+'.jpg'})
}
assert.deepEqual(errors,[])
console.log(data)
}finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,350));process.exitCode=1})
