const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict')
const dir='artifacts/angkor',root='/tmp/unesco-home-quiet'
fs.mkdirSync(dir,{recursive:true})
;(async()=>{
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const mobile=!!process.env.MOBILE
const p=await browser.newPage({viewport:mobile?{width:390,height:800}:{width:960,height:600}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error'&&m.text().includes('Shader'))errors.push(m.text().slice(0,300))})
await p.route('**/*',async r=>{
 const path=new URL(r.request().url()).pathname
 if(path.endsWith('/inspect.js')){
  const code=process.env.LIVE?await (await r.fetch()).text():fs.readFileSync(root+path,'utf8')
  return r.fulfill({contentType:'text/javascript',body:code.replace('terrainInspection(motion, target, 1 - (holdUntil - now) / terrainDuration());','terrainInspection(motion,target,window.seek);window.drew=window.seek;holdUntil=now+19000*(1-window.seek);')+`
  window.seek=0;
  window.stats=()=>{
    const hall=earth.ground.getObjectByName('Angkor Wat');
    if(!hall||!earth.localTerrainReady())return;
    return [hall.userData.towers.length,hall.children[1].count,hall.getObjectByName("Aerial courtyard").visible,anchor.lat,anchor.lon,!!earth.ground.material.map]
  }`})
 }
 if(!process.env.LIVE&&(path==='/unesco/'||/\/(earth-approach.js|piazza-blocks.js|blocks-668.json|angkor.js)$/.test(path)||path.includes('/specimens/')))return r.fulfill({path:root+path+(path==='/unesco/'?'index.html':'')})
 return r.continue()
})
await p.goto('https://astrarium.castalia.institute/unesco/?site=668',{waitUntil:'commit'})
const data=await(await p.waitForFunction(()=>window.stats?.(),null,{timeout:45000})).jsonValue()
assert.deepEqual(data,[5,90,true,13.412452,103.866935,true])
for(const n of [0,20,35,50,65,80,95]){
 await p.evaluate(n=>window.seek=n/100,n)
 await p.waitForFunction(n=>window.drew===n/100,n)
 await p.screenshot({path:dir+'/'+(mobile?'phone-':'')+n+'.jpg'})
}
assert.deepEqual(errors,[])
console.log(data)
}finally{await Promise.race([browser.close(),new Promise(resolve=>browser.once("disconnected",resolve))])}
})().then(()=>process.exit(0)).catch(e=>{console.error(e.message.slice(0,350));process.exitCode=1})
