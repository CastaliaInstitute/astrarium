const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict')
const id=process.argv[2],dir='artifacts/fort-'+id,root='/tmp/unesco-home-quiet'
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
  function idName(){return {231:'Red Fort',251:'Agra Fort',255:'Fatehpur Sikri'}[anchor?.blocks]}
  window.clearance=()=>{
    const tomb=earth.ground.getObjectByName(idName());
    const m=new THREE.Matrix4(),box=new THREE.Box3(),boxes=[];
    tomb.updateWorldMatrix(true,true);
    for(const child of tomb.children){
      if(child.material.transparent)continue;
      child.geometry.computeBoundingBox();
      for(let i=0;i<(child.count||1);i++){
        if(child.isInstancedMesh)child.getMatrixAt(i,m);else m.identity();
        boxes.push(child.geometry.boundingBox.clone().applyMatrix4(m.premultiply(child.matrixWorld)));
      }
    }
    const hull=scene.getObjectByName('Nautilus');
    const clone=hull.clone();
    clone.position.set(0,0,0);clone.rotation.set(0,0,0);clone.scale.setScalar(1);
    const sphere=new THREE.Box3().setFromObject(clone).getBoundingSphere(new THREE.Sphere());
    const radius=sphere.radius+sphere.center.length();
    let gap=Infinity, at;
    for(let i=0;i<=100;i++){
      const aim=new THREE.Vector3(),pose={},eye=camera.clone();
      terrainInspection(pose,aim,i/100);
      placeCamera(eye,pose,aim);
      const ship=escortPosition(eye,gardenSeparation(pose.distance,i/100),new THREE.Vector3());
      for(const b of boxes){
        const d=(b.distanceToPoint(ship)-radius*.05*ship.distanceTo(eye.position)*Math.min(1,camera.aspect))*anchor.terrainScale;
        if(d<gap){gap=d;at=i}
      }
    }
    return [gap,at,!!tomb.getObjectByName('Mihrab jali')];
  }
  window.stats=()=>{
    const hall=earth.ground.getObjectByName(idName());
    if(!hall||!earth.localTerrainReady())return;
    return [hall.getObjectByName('stone').count>300, hall.getObjectByName('arch').count>20,anchor.lat,anchor.lon,!!earth.ground.material.map]
  }`})
 }
 if(!process.env.LIVE&&(path==='/unesco/'||/\/(earth-approach.js|piazza-blocks.js|blocks-2[35][15].json|mughal.js)$/.test(path)||path.includes('/specimens/')))return r.fulfill({path:root+path+(path==='/unesco/'?'index.html':'')})
 return r.continue()
})
await p.goto('https://astrarium.castalia.institute/unesco/?site='+id,{waitUntil:'commit'})
const data=await(await p.waitForFunction(()=>window.stats?.(),null,{timeout:45000})).jsonValue()
assert.deepEqual(data,[true,true,...{231:[28.65588,77.238736],251:[27.178976,78.022541],255:[27.094174,77.662879]}[id],true])
const clearance=await p.evaluate(()=>window.clearance())
console.log('Conservative hull clearance and screen',clearance)
assert.equal(clearance[2],id==='232')
assert(clearance[0]>5)
for(const n of [0,20,35,50,65,80,95]){
 await p.evaluate(n=>window.seek=n/100,n)
 await p.waitForFunction(n=>window.drew===n/100,n)
 await p.screenshot({path:dir+'/'+(mobile?'phone-':'')+n+'.jpg'})
}
assert.deepEqual(errors,[])
console.log(data)
}finally{await Promise.race([browser.close(),new Promise(resolve=>browser.once("disconnected",resolve))])}
})().then(()=>process.exit(0)).catch(e=>{console.error(e.message.slice(0,350));process.exit(1)})
