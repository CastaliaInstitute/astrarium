// Observe the real scheduled leg without changing the animation clock.
const {chromium}=require('playwright')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const root='/tmp/unesco-home-quiet'
const output='artifacts/heritage-handoffs'
fs.mkdirSync(output,{recursive:true})
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
   const p=await b.newPage({viewport:{width:800,height:500}})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.name))
   await p.route('**/*',async r=>{
     const path=new URL(r.request().url()).pathname
     if(path.endsWith('/inspect.js')){
       const code=process.env.LIVE?await (await r.fetch()).text():fs.readFileSync(root+path,'utf8')
       return r.fulfill({contentType:'text/javascript',body:code.replace(
         'const progress = transit.elapsed / transit.duration;',
         'const progress = transit.elapsed / transit.duration; window.leg.push([progress,arrivalReady,modelList.value]);')
         + '\nwindow.leg=[];window.inspection=()=>!transit && animation?.elapsed>2 && earth.localTerrainReady() && modelList.value;'})
     }
     if(!process.env.LIVE && path==='/unesco/')return r.fulfill({path:root+path+'index.html'})
     if(!process.env.LIVE && (path.endsWith('/earth-approach.js')||path.endsWith('/piazza-blocks.js')||path.includes('/surfaces/'))&&fs.existsSync(root+path))return r.fulfill({path:root+path})
     return r.continue()
   })
   await p.goto('https://astrarium.castalia.institute/unesco/?site=1496&model=robie-house-usgs-terrain-1m.glb',{waitUntil:'commit'})
   for(const name of ['robie-house','unity-temple']){
     await p.waitForFunction(n=>window.inspection?.()===n+'-usgs-terrain-1m.glb',name,{timeout:180000})
     console.log('Inspecting',name)
     await p.screenshot({path:output+'/'+name+'.jpg'})
   }
   const frames=await p.evaluate(()=>window.leg)
   assert(frames.length>8 && frames.at(-1)[0]>=1)
   assert(frames.every(([phase,ready,file],i)=>phase>=(frames[i-1]?.[0]??0)&&(phase<=.78||ready)&&file.startsWith('unity-temple')))
   assert.deepEqual(errors,[])
   console.log('Transit frames',frames.length,'ready at',frames.find(f=>f[1])[0])
 }finally{await Promise.race([b.close(),new Promise(resolve=>b.once("disconnected",resolve))])}
})().then(()=>process.exit(process.exitCode ?? 0)).catch(e=>{console.error(e.message.slice(0,250));process.exitCode=1})
