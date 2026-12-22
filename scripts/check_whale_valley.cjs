const {chromium}=require(require.resolve('playwright',{paths:[process.cwd()]}))
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:process.env.MOBILE?{width:390,height:780}:{width:960,height:600}})
p.on('pageerror',e=>console.log(e.message.slice(0,90)))
await p.route('**/*',async r=>{
const path=new URL(r.request().url()).pathname
const file='/tmp/unesco-home-quiet'+path+(path==='/unesco/'?'index.html':'')
if(path.endsWith('/inspect.js')){
const s=process.env.LIVE?await (await r.fetch()).text():require('fs').readFileSync(file,'utf8')
return r.fulfill({contentType:'text/javascript',body:s.replace('terrainInspection(motion, target, 1 - (holdUntil - now) / terrainDuration());', 'terrainInspection(motion,target,(window.seek??1)/18);window.drew=window.seek;')+`
window.readyValley=()=>!!earth.ground.getObjectByName('Whale Valley fossil trail') && earth.localTerrainReady() && earth.ground.userData.hasRegionalImagery;
window.testValley=()=>{
 const skull=destination('1186','wadi-al-hitan-basilosaurus-wh074-cranium.glb');
 if(skull.lat!==anchor.lat || skull.lon!==anchor.lon || skull.blocks)throw Error('Separate flight to skull');
 const bed=earth.ground.getObjectByName('Whale Valley fossil trail');
 const parts=bed.children[0];
 if(parts.count<900||!parts.material.map||!bed.children[1].material.map)throw Error('Missing fossil surfaces');
 const m=new THREE.Matrix4(),pos=new THREE.Vector3(),scale=anchor.terrainScale;
 for(let i=0;i<parts.count;i++){
  parts.getMatrixAt(i,m);
  pos.setFromMatrixPosition(m);
  const above=pos.y-earth.inspectionGroundHeight(pos.x/scale,pos.z/scale)*scale;
  if(!(above>=-.001&&above<.2))throw Error('Detached fossil '+i);
 }
 const testCam=camera.clone(),aim=new THREE.Vector3(),pose={};
 let min=Infinity;
 for(let i=0;i<=310;i++){
  terrainInspection(pose,aim,i/310);
  placeCamera(testCam,pose,aim);
  const ship=escortPosition(testCam,pose.distance,new THREE.Vector3());
  for(const v of [ship,testCam.position])min=Math.min(min,(v.y-earth.inspectionGroundHeight(v.x,v.z))*scale);
 }
 if(!(min>.25))throw Error('Ground clearance '+min);
 return {pieces:parts.count,min};
}`})
}
if(!process.env.LIVE&&(/(whales|landforms|earth-approach|piazza-blocks).js$/.test(path)||path==='/unesco/'||path.includes('/surfaces/')))return r.fulfill({path:file})
return r.continue()
})
await p.goto('https://astrarium.castalia.institute/unesco/?site=1186',{waitUntil:'commit'})
await p.waitForFunction(()=>window.readyValley?.(),null,{timeout:55000})
console.log(await p.evaluate(()=>testValley()))
for(const n of [3,5,7,9,11,13,15]){
await p.evaluate(t=>window.seek=t,n)
await p.waitForFunction(t=>window.drew===t,n,{timeout:5000})
await p.screenshot({path:'artifacts/heritage-southwest/whale-'+(process.env.MOBILE?'phone-':'')+n+'.jpg'})
}
}finally{await b.close()}
})()
