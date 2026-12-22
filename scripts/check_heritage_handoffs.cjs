const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const root='/tmp/unesco-home-quiet'
const dest='artifacts/heritage-handoffs'
fs.mkdirSync(dest,{recursive:true})
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 for(const id of process.argv.length>2?process.argv.slice(2):[181,114,517,492]){
 const p=await b.newPage({viewport:{width:800,height:500}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.name))
 await p.route('**/*',async r=>{
 const path=new URL(r.request().url()).pathname
 if(path.endsWith('/earth-approach.js')||path.endsWith('/inspect.js')){
 let s=process.env.LIVE?await (await r.fetch()).text():fs.readFileSync(root+path,'utf8')
 if(path.endsWith('/earth-approach.js'))s=s.replace('return { ground, locate,','return { transitPose, modelScale:()=>modelMetres, ground, locate,')
 else s+=`
 window.measureFlight=()=>{
 if(!anchor||!earth.ground.userData.hasElevation||!earth.localTerrainReady()||transit)return null
 const arrival=approachPose(),departure=plannedExit()
 if(!arrival||!departure)return null
 const arc=flightArc({...anchor,lon:anchor.lon-.1},anchor)
 const f={arc,arrival,distance:arc.angle/Math.PI}
 const R=6371008.8
 const zero=earth.ground.geometry.userData.zeroMetres
 const scale=earth.modelScale()
 const origin=new THREE.Vector3()
 const up=earth.worldPose(origin,origin).aim.normalize()
 const ground=earth.inspectionGroundHeight(0,0)
 const localEye=trackingCamera.position
 const endpoint=earth.transitPose(f,1)
 const exit=earth.transitPose({...f,departure},0)
 return {zero,datum:zero+ground*scale,expected:zero+localEye.y*scale,actual:departure.eye.dot(up)*R-R,
 old:Math.max(.00002*R,(localEye.y-ground)*scale),clearance:arrival.clearance,
 arrivalError:endpoint.eye.distanceTo(arrival.eye)*R,exitError:exit.eye.distanceTo(departure.eye)*R,
 model:modelList.value}
 }`
 return r.fulfill({contentType:'text/javascript',body:s})
 }
 if(!process.env.LIVE&&path==='/unesco/')return r.fulfill({path:root+path+'index.html'})
 return r.continue()})
 await p.goto('https://astrarium.castalia.institute/unesco/?site='+id,{waitUntil:'commit'})
 const m=await (await p.waitForFunction(()=>window.measureFlight?.(),null,{timeout:90000})).jsonValue()
 console.log(id,JSON.stringify(m,(k,v)=>typeof v==='number'?Math.round(v*100)/100:v))
 assert(Math.abs(m.actual-m.expected)<.01)
 assert(m.arrivalError<.01&&m.exitError<.01)
 assert(m.clearance>=16&&m.clearance<=160)
 assert.deepEqual(errors,[])
 if(await p.locator('#street-panel').isVisible()){
   await p.locator('#street-close').click()
   await p.waitForTimeout(1000)
 }
 await p.screenshot({path:dest+'/'+id+'.jpg'})
 await p.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,240));process.exitCode=1})
