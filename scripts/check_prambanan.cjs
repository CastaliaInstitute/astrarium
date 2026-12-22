const {chromium}=require(require.resolve('playwright',{paths:[process.cwd()]})),fs=require('fs')
;(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{const root='/tmp/unesco-home-quiet'
fs.mkdirSync('artifacts/heritage-prambanan',{recursive:true})
for(const id of [642]){
 const p=await b.newPage({viewport:{width:process.env.MOBILE?390:960,height:process.env.MOBILE?800:600}})
 const errors=[],tiles={}
 p.on('pageerror',e=>errors.push(e.name))
 p.on('console',m=>{if(m.type()==='error'&&m.text().includes('Shader'))errors.push(m.text().slice(0,350))})
 p.on('response',r=>{const a=r.url().match(/World_Imagery\/MapServer\/tile\/(\d+)\//);if(a)tiles[a[1]]=(tiles[a[1]]||0)+1})
 await p.route('**/*',async r=>{
 const path=new URL(r.request().url()).pathname
 if(path.endsWith('/inspect.js')){
 let s=process.env.LIVE?await (await r.fetch()).text():fs.readFileSync(root+path,'utf8')
 return r.fulfill({contentType:'text/javascript',body:s+`
window.testEarth=earth
window.temples=()=>[anchor.bearing,asset?.userData.monument]
window.checkPath=()=>{
 const probe=camera.clone(), pose={}, aim=new THREE.Vector3()
 const metres=1/asset.scale.x
 let prev=Infinity, clearance=Infinity
 for(let i=0;i<=380;i++){
   inspectionPose(i/20,false,false,pose,aim)
   placeCamera(probe,pose,aim)
   const {x,y,z}=probe.position
   if(z>prev+1e-6)throw Error('Reversed course at '+i/20)
   prev=z
   clearance=Math.min(clearance,(y-earth.inspectionGroundHeight(x,z))*metres)
 }
 return clearance
}`})
 }
 if(!process.env.LIVE){
 if(path==='/unesco/')return r.fulfill({path:root+'/unesco/index.html'})
 if(path.endsWith('/earth-approach.js')||path.endsWith('/earth-imagery.js')||path.includes('/surfaces/')&&fs.existsSync(root+path))return r.fulfill({path:root+path})
 }
 return r.continue()})
 await p.goto('https://astrarium.castalia.institute/unesco/?site='+id,{waitUntil:'commit'})
 await p.waitForFunction(()=>window.testEarth?.ground.userData.hasElevation && window.testEarth.localTerrainReady(),null,{timeout:80000})
 await p.waitForFunction(()=>window.temples()[1]==='prambanan' && !window.temples()[0])
 const clearance=await p.evaluate(()=>window.checkPath())
 if(!(clearance>0))throw Error("Invalid terrain clearance")
 console.log("381 camera samples, minimum terrain clearance in metres",clearance)
 const data=await p.evaluate(()=>{const u=testEarth.ground.userData;return [u.imagery,u.hasRegionalImagery,u.focusLevel,document.querySelector('#models').value]})
 if(await p.locator('#street-panel').isVisible())await p.locator('#street-close').click()
 for(const n of [1,2,3,4,5]){await p.waitForTimeout(3100);await p.screenshot({path:'artifacts/heritage-prambanan/site'+id+(process.env.MOBILE?'-phone-':'-')+n+'.jpg'})}
 console.log(id,data,tiles,errors)
 if(!data[1]||!data[3]||errors.length)throw Error('Missing imagery or model')
 await p.close()
}
}finally{await b.close()}})().catch(e=>{console.error(e.name,e.message.slice(0,100));process.exitCode=1})
