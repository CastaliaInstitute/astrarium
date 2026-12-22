const {chromium}=require(require.resolve('playwright',{paths:[process.cwd()]})),fs=require('fs')
;(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{const root='/tmp/unesco-home-quiet'
fs.mkdirSync('artifacts/heritage-machu',{recursive:true});for(const id of [274]){
 const p=await b.newPage({viewport:{width:960,height:600}})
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
 window.clearances=()=>{
  let clear=[],below=0,total=0,bases=new Map()
  asset.updateMatrixWorld(true)
  asset.traverse(o=>{
   if(!o.isMesh)return
   const p=o.geometry.attributes.position,v=new THREE.Vector3()
   for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld)
    const key=p.getX(i)+','+p.getZ(i)
    const y=(v.y-earth.inspectionGroundHeight(v.x,v.z))/asset.scale.x
    const b=bases.get(key)||[Infinity,-Infinity]
    b[0]=Math.min(b[0],y);b[1]=Math.max(b[1],y);bases.set(key,b)
   }
  })
  for(const [lo,hi] of bases.values())if(hi-lo>2){total++;if(lo>0)below++}
  for(const aspect of [1.6,.5]){
   const a=camera.aspect;camera.aspect=aspect
   for(let i=0;i<=190;i++){
    const v=inspectionTrack(i/10,false,false,new THREE.Vector3())
    const h=earth.inspectionGroundHeight(v.x,v.z)
    clear.push([i/10,(v.y-h)/asset.scale.x,aspect])
   }
   camera.aspect=a
  }
  return {min:clear.sort((a,b)=>a[1]-b[1]).slice(0,4),floating:below,total}
 }`})
 }
 if(!process.env.LIVE){
 if(path==='/unesco/')return r.fulfill({path:root+'/unesco/index.html'})
 if(path.endsWith('/earth-approach.js')||path.endsWith('/earth-imagery.js')||path.includes('/surfaces/')&&fs.existsSync(root+path))return r.fulfill({path:root+path})
 }
 return r.continue()})
 await p.goto('https://astrarium.castalia.institute/unesco/?site='+id,{waitUntil:'commit'})
 await p.waitForFunction(()=>window.testEarth?.ground.userData.hasRegionalElevation && window.testEarth.localTerrainReady(),null,{timeout:80000})
 const result=await p.evaluate(()=>window.clearances());console.log(result)
 const data=await p.evaluate(()=>{const u=testEarth.ground.userData;return [u.imagery,u.hasRegionalImagery,u.focusLevel,document.querySelector('#models').value]})
 if(await p.locator('#street-panel').isVisible())await p.locator('#street-close').click()
 for(const n of [1,2,3,4,5]){await p.waitForTimeout(3100);await p.screenshot({path:'artifacts/heritage-machu/machu'+id+'-'+n+'.jpg'})}
 console.log(id,data,tiles,errors)
 if(result.total<30000||result.floating||result.min[0][1]<10||errors.length||!data[1])throw Error('Terrain fit failure')
 await p.close()
}
}finally{await b.close()}})().catch(e=>{console.error(e.name,e.message.slice(0,100));process.exitCode=1})
