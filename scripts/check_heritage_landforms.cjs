const {chromium}=require(require.resolve('playwright',{paths:[process.cwd()]})),fs=require('fs')
;(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
fs.mkdirSync('artifacts/heritage-landforms',{recursive:true})
for(const id of process.argv.length>2?process.argv.slice(2):[447,181,1094,303,355,509,1264,1161,403,800,684,63,137,155,1007,9,1,1100,1000,820,1386,740,629,877,577,487]){
 const p=await b.newPage({viewport:{width:process.env.MOBILE?390:960,height:process.env.MOBILE?780:600}})
 const errors=[],tiles={}
 p.on('pageerror',e=>errors.push(e.name))
 p.on('console',m=>{if(m.type()==='error'&&m.text().includes('Shader'))errors.push(m.text().slice(0,350))})
 p.on('response',r=>{const a=r.url().match(/World_Imagery\/MapServer\/tile\/(\d+)\//);if(a)tiles[a[1]]=(tiles[a[1]]||0)+1})
 await p.route('**/*',async r=>{
 const path=new URL(r.request().url()).pathname
 if(process.env.PREVIEW && (path.includes('/surfaces/landform')||path.endsWith('/earth-approach.js')))return r.fulfill({path:'/tmp/unesco-home-quiet'+path})
 if(path.endsWith('/inspect.js')){
 let s=process.env.PREVIEW?fs.readFileSync('/tmp/unesco-home-quiet'+path,'utf8'):await (await r.fetch()).text()
 return r.fulfill({contentType:'text/javascript',body:s+`
window.testEarth=earth;
window.checkLandform=()=>{
 const probe=camera.clone(), aim=new THREE.Vector3(), pose={}
 let min=Infinity, last=Infinity,highest=-Infinity
 if(anchor.summitMetres){
   const height=earth.ground.geometry.userData.zeroMetres+earth.inspectionGroundHeight(0,0)*anchor.terrainScale
   if(!(Math.abs(height-anchor.summitMetres)<.2))throw Error('Summit calibration '+height)
 }
 for(let i=0;i<=160;i++){
   terrainInspection(pose,aim,i/160)
   if(anchor.landscapeNote && pose.distance>last+.00001)throw Error('Backing up')
   last=pose.distance
   placeCamera(probe,pose,aim)
   const hull=escortPosition(probe,pose.distance,new THREE.Vector3())
   const datum=earth.ground.geometry.userData.zeroMetres
   highest=Math.max(highest,datum+Math.max(probe.position.y,hull.y)*anchor.terrainScale)
   const agl=(hull.y-earth.inspectionGroundHeight(hull.x,hull.z))*anchor.terrainScale
   if(!(agl>10))throw Error('Low vehicle '+agl+' at '+i)
   const {x,y,z}=probe.position
   min=Math.min(min,(y-earth.inspectionGroundHeight(x,z))*anchor.terrainScale)
 }
 return {min,highest}
}`})
 }
 return r.continue()})
 await p.goto('https://astrarium.castalia.institute/unesco/?site='+id,{waitUntil:'commit'})
 await p.waitForFunction(()=>window.testEarth?.ground.userData.hasRegionalElevation && window.testEarth.ground.userData.hasRegionalImagery && window.testEarth.localTerrainReady(),null,{timeout:80000})
 const data=await p.evaluate(()=>{const u=testEarth.ground.userData;return [u.imagery,u.hasRegionalImagery,u.focusLevel,document.querySelector('#models').value]})
 if(await p.locator('#street-panel').isVisible())await p.locator('#street-close').click()
 const clearance=await p.evaluate(()=>window.checkLandform())
 if(!(clearance.highest<=12192))throw Error('Altitude exceeded at '+id+' '+clearance.highest)
 if(!(clearance.min>10))throw Error('Low camera at '+id)
 console.log(id,clearance)
 await p.waitForTimeout(3200)
 console.log(id,data,errors)
 await p.screenshot({path:'artifacts/heritage-landforms/live'+(process.env.MOBILE?'phone-':'')+id+'.jpg'})
 if(errors.length)throw new Error(errors.join(', '))
 await p.close()
}
}finally{await Promise.race([b.close(),new Promise(resolve=>b.once('disconnected',resolve))])}})().then(()=>process.exit(0)).catch(e=>{console.error(e.name,e.message.slice(0,100));process.exitCode=1})
