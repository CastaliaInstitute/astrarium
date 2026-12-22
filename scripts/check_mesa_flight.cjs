const {chromium}=require(require.resolve('playwright',{paths:[process.cwd()]})),fs=require('fs')
const folder='artifacts/heritage-southwest/'
fs.mkdirSync(folder,{recursive:true})
;(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{const root='/tmp/unesco-home-quiet'
for(const id of process.argv.slice(2)){
 const p=await b.newPage({viewport:{width:process.env.MOBILE?390:960,height:process.env.MOBILE?780:600}})
 const errors=[],tiles={}
 p.on('pageerror',e=>errors.push(e.name))
 p.on('console',m=>{if(m.type()==='error'&&m.text().includes('Shader'))errors.push(m.text().slice(0,350))})
 p.on('response',r=>{const a=r.url().match(/World_Imagery\/MapServer\/tile\/(\d+)\//);if(a)tiles[a[1]]=(tiles[a[1]]||0)+1})
 await p.route('**/*',async r=>{
 const path=new URL(r.request().url()).pathname
 if(path.endsWith('/inspect.js')){
 let s=process.env.LIVE?await (await r.fetch()).text():fs.readFileSync(root+path,'utf8')
 return r.fulfill({contentType:'text/javascript',body:s.replace('const elapsed = animation.elapsed;', 'const elapsed = window.seek ?? animation.elapsed; window.drew=elapsed;')+`
window.testEarth=earth;
window.sample=()=>{
 const hull=scene.getObjectByName('Nautilus')
 const axis=new THREE.Vector3(1,0,0).applyQuaternion(hull.quaternion)
 const lights=scene.children.filter(c=>c.isSpotLight&&c.visible)
 const cos=lights.map(l=>l.target.position.clone().sub(l.position).normalize().dot(axis))
 const height=(x,z)=>earth.ground.geometry.userData.zeroMetres+(anchor.metresPerUnit ?? 1/asset.scale.x)*earth.inspectionGroundHeight(x,z)
 const levels=anchor.earthwork||anchor.park||anchor.precinct?[height(0,-.5),height(.5,0)]:anchor.grandCanyon?[height(.8,0),height(.6,-.4),height(-.2,-.4)]:[height(0,-.4),height(0,.6),height(-.2,-.4)]
 if(anchor.canopy){
   const group=earth.ground.getObjectByName('Surveyed canopy')
   if(group?.children.length!==(anchor.park==='28'?3:2))throw Error('Missing forest')
   if(anchor.park==='28' && !group.getObjectByName('Old Faithful spray'))throw Error('Missing eruption')
   for(const mesh of group.children.slice(0,2)){
     if(!mesh.isInstancedMesh || mesh.count!==({134:1400,1341:605,28:451,354:8,150:1214,151:424}[anchor.park]) || !mesh.instanceMatrix.array.every(Number.isFinite))throw Error('Invalid forest')
   }
 }
 if(anchor.precinct==='1496'){
   const forest=earth.ground.getObjectByName('Surveyed canopy')
   const house=forest?.getObjectByName('Fallingwater')
   if(!house || !forest.getObjectByName('Bear Run') || forest.userData.canopy!==1355 || !house.geometry.attributes.position.data.array.every(Number.isFinite))throw Error('Missing Fallingwater')
 }else if(anchor.precinct){
   const group=earth.ground.getObjectByName('Mapped neighbourhood')
   if(anchor.precinct==='14967'){
     if(group?.userData.buildings!==76||group.userData.canopy!==57)throw Error('Museum surroundings')
     const museum=group.getObjectByName('Guggenheim rotunda and annex')
     museum.geometry.computeBoundingBox()
     if(Math.abs(museum.geometry.boundingBox.max.y-41.725)>.03)throw Error('Annex roof')
   }else if(['14965','14966'].includes(anchor.precinct)){
     const [buildings,trees,vertices,top]=anchor.precinct==='14965'?[19,245,125835,12.38]:[22,131,48255,11.38]
     if(group?.children.length!==4||group.userData.buildings!==buildings||group.userData.canopy!==trees)throw Error('Missing western estate')
     const roof=group.children[1].geometry.attributes.position
     let peak=-Infinity
     for(let i=0;i<roof.count;i++)peak=Math.max(peak,roof.getY(i))
     if(roof.count!==vertices||Math.abs(peak-top)>.01)throw Error('Wrong roof surface')
     for(const m of group.children.slice(0,2))if(!m.geometry.attributes.position.data.array.every(Number.isFinite))throw Error('Bad surface')
   }else if(anchor.precinct==='14964'){
     if(group?.children.length!==4||group.userData.canopy!==251)throw Error('Missing estate')
     const pos=group.children[1].geometry.attributes.position
     let max=-Infinity
     for(let i=0;i<pos.count;i++)max=Math.max(max,pos.getY(i))
     if(Math.abs(max-9.95)>.01)throw Error('Estate roof '+max)
   }else if(anchor.precinct==='353'||anchor.precinct==='3531'){
     if(group?.children.length!==2 || group.userData.buildings!==(anchor.precinct==='353'?4:373))throw Error('Missing masonry')
     for(const mesh of group.children)if(!mesh.geometry.attributes.position.data.array.every(Number.isFinite))throw Error('Invalid wall')
   }else{
   if(group?.children.length!==(anchor.precinct==='14963'?5:3))throw Error('Missing landmark')
   const pos=group.children.at(-1).geometry.attributes.position
   let top=-Infinity
   for(let j=0;j<pos.count;j++)top=Math.max(top,pos.getY(j))
   if(anchor.chicago){
     const expected=anchor.precinct==='14963'?-.3854:anchor.precinct==='14961'?10.875:13.61
     if(!(Math.abs(top-expected)<.05))throw Error('Roof elevation '+top)
   }
   if(anchor.precinct==='442'||anchor.precinct==='4421'){
     let floor=Infinity
     for(let j=0;j<pos.count;j++)floor=Math.min(floor,pos.getY(j))
     if(!Number.isFinite(top-floor)||top-floor<13.5)throw Error('Invalid portico')
     const wall=group.children[0].geometry.attributes.position
     let highest=-Infinity
     for(let j=0;j<wall.count;j++){
       const x=wall.getX(j),z=wall.getZ(j)
       if(anchor.precinct==='442' && x>60 && x<86 && z>-207 && z<-175)highest=Math.max(highest,wall.getY(j))
     }
     if(anchor.precinct==='442' && Math.abs(top-highest+5.99-13.59)>.06)throw Error('Monticello dome height '+(top-highest+5.99))
   }
   if(anchor.precinct==='78' && Math.abs(top-51.39055)>3)throw Error('Unexpected tower height '+top)
   }
 }
 return {cos,levels,datum:earth.ground.geometry.userData.zeroMetres,mesh:asset.visible,grid:earth.ground.geometry.parameters.widthSegments}
}`})
 }
 if(!process.env.LIVE){
 if(path==='/unesco/')return r.fulfill({path:root+'/unesco/index.html'})
 if(path.endsWith('/palace-frame.js')||path.endsWith('/cliff-palace.js')||path.endsWith('/piazza-blocks.js')||path.endsWith('/nautilus-escort.js')||path.endsWith('/earth-approach.js')||path.endsWith('/earth-imagery.js')||path.includes('/surfaces/')&&fs.existsSync(root+path))return r.fulfill({path:root+path})
 }
 return r.continue()})
 const chicago={14961:'robie-house',14962:'unity-temple',14963:'herbert-jacobs-house',14964:'taliesin',14965:'hollyhock-house',14966:'taliesin-west',14967:'guggenheim'}[id]
 const ohio={"16891": "great-circle-earthworks-usgs-terrain-1m.glb", "16892": "high-bank-works-usgs-terrain-1m.glb", "16893": "hopeton-earthworks-usgs-terrain-1m.glb", "16894": "hopewell-mound-group-usgs-terrain-1m.glb", "16895": "mound-city-usgs-terrain-1m.glb", "16896": "octagon-earthworks-usgs-terrain-1m.glb", "16897": "seip-earthworks-usgs-terrain-1m.glb"}[id]
 const slug={14661:'concepcion',14662:'espada',14664:'san-juan',14665:'valero'}[id]
 const mission=slug && 'mission-'+slug+'-usgs-terrain-1m.glb'
 await p.goto('https://astrarium.castalia.institute/unesco/?site='+(chicago?'1496&model='+chicago+'-usgs-terrain-1m.glb':id==='1341'?'134&model=redwood-tall-trees-grove-usgs-terrain-1m.glb':id==='4421'?'442&model=university-of-virginia-usgs-terrain-1m.glb':id==='3531'?'353&model=chaco-canyon-usgs-terrain-1m.glb':ohio?'1689&model='+ohio:mission?'1466&model='+mission:/^\d+$/.test(id)?id:id==='grand-canyon'?'75':id==='el-capitan'?'308':'27&model='+id),{waitUntil:'commit'})
 await p.waitForFunction(()=>window.testEarth?.ground.userData.hasRegionalElevation && window.testEarth.localTerrainReady(),null,{timeout:80000})
 const data=await p.evaluate(()=>{const u=testEarth.ground.userData;return [u.imagery,u.hasRegionalImagery,u.focusLevel,document.querySelector('#models').value]})
 if(chicago && data[3]!==chicago+'-usgs-terrain-1m.glb')throw Error('Wrong Wright building')
 if(ohio && data[3]!==ohio)throw Error("Wrong earthwork "+data[3])
 if(mission && data[3]!==mission)throw Error('Wrong mission '+data[3])
 if(await p.locator('#street-panel').isVisible())await p.locator('#street-close').click()
 for(const n of [1,5,9,14,18]){
 await p.evaluate(t=>window.seek=t,n)
 await p.waitForFunction(t=>window.drew===t,n)
 const v=await p.evaluate(()=>window.sample())
 console.log(id,n,v)
 if(!v.levels.every(Number.isFinite))throw Error("Invalid terrain sample")
 if(v.cos.length!==2||v.cos.some(c=>!(c>.40)))throw Error('Beam behind nose')
 const survey={14967:[32.717102,37.150917,30.415333],14965:[150.63428,126.04621,125.86593],14966:[487.82864,492.98575,491.8366],14963:[306.9074,311.0401,298.05838],14964:[237.70671,214.87503,217.3403],14961:[179.759,180.397,180.264],14962:[192.187,191.344,189.556],1496:[411.847,452.951,414.831],134:[71.502,119.498,105.183],1341:[38.115,33.14,49.073],442:[247.88,263.295,222.445],4421:[172.358,171.423,157.855],353:[1719.484,1723.827,1715.502],3531:[1869.503,1905.052,1872.086],"16891": [262.908, 262.331, 262.615], "16892": [194.877, 192.353, 191.896], "16893": [193.341, 191.986, 192.774], "16895": [194.077, 187.507, 188.504], "16894": [215.21, 226.112, 214.703], "16896": [269.431, 267.06, 266.258], "16897": [216.507, 215.84, 213.235],'14661':[184.897,185.833,184.966],'14662':[161.912,151.776,159.455],'14664':[157.529,158.252,162.428],'14665':[199.154,199.276,201.118],'1466':[180.094,177.181,177.697],'78':[10.278,8.002,7.811],'1468':[90.404,98.859,93.791],'28':[2249.286,2236.667,2245.471],'151':[183.838,187.194,184.344],'354':[1368,1367.49,1367.49],'150':[218.111,181.518,196.295],'198':[124.726,126.318,126.055],'1435':[30.392,29.421,30.930],'1689':[274.674,265.350,265.774]}[id]
 if(survey&&(v.mesh||[v.datum,...v.levels].some((h,i)=>!(Math.abs(h-survey[i])<.2))))throw Error('Earthwork calibration')
 if(id==='grand-canyon'&&(v.mesh||Math.abs(v.datum-2133.405)>.1||Math.abs(v.levels[0]-1314)>5||Math.abs(v.levels[1]-1546)>5||Math.abs(v.levels[2]-2140)>3))throw Error('South Rim terrain mismatch')
 // Independent nearest 1 m USGS samples north, south and northwest of the Nose.
 // The displayed 2 m grid uses bilinear resampling.
 if(id==='el-capitan'){
   const surveyHeights=[2253.4675,1207.251,2288.582]
   if(v.mesh||Math.abs(v.datum-1671.558)>.1||
      surveyHeights.some((height,i)=>!(Math.abs(v.levels[i]-height)<1)))
     throw Error('Yosemite terrain mismatch')
 }
 if(id==='cliff-palace'&&!await p.evaluate(()=>{
   const group=testEarth.ground.getObjectByName('Cliff Palace')
   const mesh=group?.children[1]
   return mesh?.material.map && mesh.geometry.attributes.position.count>12000 &&
     mesh.geometry.attributes.position.array.every(Number.isFinite)
 }))throw Error('Missing Cliff Palace masonry')
 if(id==='cliff-palace'&&(v.mesh||Math.abs(v.datum-2022.173)>.01))throw Error('Cliff registration')
 await p.screenshot({path:folder+id+(process.env.MOBILE?'-phone-':'-')+n+'.jpg'})}
 console.log(id,data,tiles,errors)
 if(errors.length||!data[1]||!data[3])throw Error('Missing surface at '+id)
 await p.close()
}
}finally{await Promise.race([b.close(),new Promise(resolve=>b.once('disconnected',resolve))])}})().then(() => process.exit(process.exitCode ?? 0)).catch(e=>{console.error(e.name,e.message.slice(0,100));process.exitCode=1})
