const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const root='/tmp/unesco-home-quiet'
const dest='artifacts/heritage-handoffs'
fs.mkdirSync(dest,{recursive:true})
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 for(const id of process.argv.length>2?process.argv.slice(2):[492]){
 const p=await b.newPage({viewport:{width:800,height:500}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.name))
 await p.route('**/*',async r=>{
 const path=new URL(r.request().url()).pathname
 if(path.endsWith('/earth-approach.js')||path.endsWith('/inspect.js')){
 let s=process.env.LIVE?await (await r.fetch()).text():fs.readFileSync(root+path,'utf8')
 if(path.endsWith('/earth-approach.js'))s=s.replace('return { ground, locate,','return { distantCamera, transitPose, modelScale:()=>modelMetres, ground, locate,')
 else s+=`
 window.track=[]
 window.startLeg=()=>{
   if(streetInspectionActive)document.getElementById('street-close').click()
   if(!earth.localTerrainReady()||!earth.ground.userData.hasElevation||!anchor||!animation)return false
   const from={...anchor,lon:anchor.lon-.015}
   animation=null
   playlist={control:'simulator',items:[['492','taos-pueblo-north-house-oh3d.glb']],index:0}
   const draw=earth.drawTransit
   earth.drawTransit=(renderer,aspect,flight,t)=>{
     const result=draw(renderer,aspect,flight,t)
     window.track.push([t,earth.localTerrainReady(),Boolean(flight.arrival),flight.arrival?flight.arrival.eye.distanceTo(earth.distantCamera.position)*6371008.8:null,(earth.distantCamera.position.length()-1)*6371008.8])
     return result
   }
   playStop(from)
   return true
 }`
 return r.fulfill({contentType:'text/javascript',body:s})
 }
 if(!process.env.LIVE&&path==='/unesco/')return r.fulfill({path:root+path+'index.html'})
 return r.continue()})
 await p.goto('https://astrarium.castalia.institute/unesco/?site='+id,{waitUntil:'commit'})
 await p.waitForFunction(()=>window.startLeg?.(),null,{timeout:90000})
 await p.waitForFunction(()=>window.track.at(-1)?.[0]>=1,null,{timeout:120000})
 const track=await p.evaluate(()=>window.track)
 console.log('frames',track.length,'end',track.slice(-2),'errors',errors)
 assert(track.at(-1)[3]!==null&&track.at(-1)[3]<.1)
 assert(track.every(([phase,ready,arrived,,alt],i)=>phase>=(track[i-1]?.[0]||0)&&(!arrived||ready)&&alt<12193))
 assert.deepEqual(errors,[])
 await p.waitForTimeout(1300)
 if(await p.locator('#street-panel').isVisible()){
   await p.locator('#street-close').click()
   await p.waitForTimeout(1000)
 }
 await p.screenshot({path:dest+'/arrival.jpg'})
 await p.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,240));process.exitCode=1})
