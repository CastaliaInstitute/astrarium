const {chromium}=require(require.resolve('playwright',{paths:[process.cwd()]})),fs=require('fs')
;(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{const root='/tmp/unesco-home-quiet'
fs.mkdirSync('artifacts/heritage-blocks',{recursive:true})
for(const id of process.argv.slice(2)){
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
window.testEarth=earth;
window.checkStreets=async()=>{
 const data=await (await fetch('surfaces/blocks-'+anchor.blocks+'.json')).json()
 const metres=anchor.terrainScale
 const boxes=data.map(([id,f,points])=>{
 const box=new THREE.Box3()
 let grade=-Infinity
 for(const [x,z,h] of points){
   grade=Math.max(grade,earth.inspectionGroundHeight(x/metres,z/metres)*metres)
   box.expandByPoint(new THREE.Vector3(x,h,z))
 }
 box.min.y=grade-2
 box.max.y+=grade
 return box
 })
 const eye=camera.clone(),aim=new THREE.Vector3(),pose={}
 let prev=Infinity,min=Infinity
 for(let j=0;j<=190;j++){
   terrainInspection(pose,aim,j/190)
   placeCamera(eye,pose,aim)
   const pt=eye.position.clone().multiplyScalar(metres)
   const along=pt.x*Math.sin(anchor.course)+pt.z*Math.cos(anchor.course)
   if(along>prev+.01)throw Error('Course reversed')
   prev=along
   for(const box of boxes)min=Math.min(min,box.distanceToPoint(pt))
 }
 return min
}`})
 }
 if(!process.env.LIVE){
 if(path==='/unesco/')return r.fulfill({path:root+'/unesco/index.html'})
 if(path.endsWith('/piazza-blocks.js')||path.endsWith('/earth-approach.js')||path.endsWith('/earth-imagery.js')||path.includes('/surfaces/')&&fs.existsSync(root+path))return r.fulfill({path:root+path})
 }
 return r.continue()})
 await p.goto('https://astrarium.castalia.institute/unesco/?site='+id,{waitUntil:'commit'})
 await p.waitForFunction(()=>window.testEarth?.ground.userData.hasElevation && window.testEarth.localTerrainReady(),null,{timeout:80000})
 const count=await p.evaluate(()=>testEarth.ground.getObjectByName('Mapped neighbourhood')?.userData.buildings)
 console.log(id,count)
 if(!count)throw Error('No buildings')
 if(!['174','395','863'].includes(id)){
 const clearance=await p.evaluate(()=>window.checkStreets())
 console.log('Minimum clearance',clearance)
 if(!(clearance>10))throw Error('Insufficient clearance')
 }
 const data=await p.evaluate(()=>{const u=testEarth.ground.userData;return [u.imagery,u.hasRegionalImagery,u.focusLevel,document.querySelector('#models').value]})
 if(await p.locator('#street-panel').isVisible())await p.locator('#street-close').click()
 for(const n of [1,2,3,4,5]){await p.waitForTimeout(3100);await p.screenshot({path:'artifacts/heritage-blocks/site'+id+(process.env.MOBILE?'-phone-':'-')+n+'.jpg'})}
 console.log(id,data,tiles,errors)
 if(!data[1]||errors.length)throw Error('Missing imagery or model')
 await p.close()
}
}finally{await b.close()}})().catch(e=>{console.error(e.name,e.message.slice(0,100));process.exitCode=1})
