const {chromium}=require('playwright'),fs=require('fs'),assert=require('node:assert/strict')
const id=process.argv[2],dir='artifacts/centre-'+id,root='/tmp/unesco-home-quiet'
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
  function idName(){return 'Mapped neighbourhood'}
  window.clearance=()=>{
    const tomb=earth.ground.getObjectByName(idName()),boxes=[];
    tomb.updateWorldMatrix(true,true);
    for(const child of tomb.children){
      const pos=child.geometry.attributes.position;
      for(let i=0;i<pos.count;i+=3){
        const box=new THREE.Box3();
        for(let j=i;j<i+3;j++)box.expandByPoint(new THREE.Vector3().fromBufferAttribute(pos,j));
        boxes.push(box.applyMatrix4(child.matrixWorld));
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
    return [gap,at,boxes.length];
  }
  window.stats=()=>{
    const hall=earth.ground.getObjectByName(idName());
    if(!hall||!earth.localTerrainReady())return;
    if(!earth.ground.userData.hasRegionalImagery)return;
    return [anchor.blocks,hall.userData.buildings,(!["116","119","1268"].includes(anchor.blocks)||hall.getObjectByName({116:"Great Mosque of Djenné",119:"Djingareyber Mosque",1268:"Great Mosque of Agadez"}[anchor.blocks])?.geometry.attributes.position.count>5000)&&hall.children.every(c=>!!c.material.map && c.geometry.attributes.position.array.every(Number.isFinite))]
  }`})
 }
 if(!process.env.LIVE&&(path==='/unesco/'||/\/(earth-approach.js|djenne.js|piazza-blocks.js|blocks-\d+.json|mughal.js)$/.test(path)||path.includes('/specimens/')))return r.fulfill({path:root+path+(path==='/unesco/'?'index.html':'')})
 return r.continue()
})
await p.goto('https://astrarium.castalia.institute/unesco/?site='+id,{waitUntil:'commit'})
const data=await(await p.waitForFunction(()=>window.stats?.(),null,{timeout:45000})).jsonValue()
assert.equal(String(data[0]),id)
assert(data[1]>10&&data[2])
const clearance=await p.evaluate(()=>window.clearance())
console.log(id, data, clearance)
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
