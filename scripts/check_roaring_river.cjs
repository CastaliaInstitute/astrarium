const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict')
const dir='artifacts/heritage-sculptures',root='/tmp/unesco-home-quiet'
fs.mkdirSync(dir,{recursive:true})
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:process.env.MOBILE?{width:390,height:780}:{width:1000,height:680}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
await p.route('**/*',async r=>{
 const path=new URL(r.request().url()).pathname
 if(!process.env.LIVE && path.endsWith('/cave-build.js'))return r.fulfill({path:root+path})
 if(path.endsWith('/inspect.js')){
  const code=process.env.LIVE?await (await r.fetch()).text():fs.readFileSync(root+path,'utf8')
  return r.fulfill({contentType:'text/javascript',body:code+`
  window.check=()=>anchor && !asset && earth.localTerrainReady() && holdUntil && performance.now()>holdUntil-8000 &&
    [anchor.lat,anchor.lon,anchor.viewAngle,!!earth.ground.material.map];
  window.jar=()=>{
    let triangles=0;
    asset?.traverse(m=>{if(m.isMesh && m.material.map?.image)triangles+=m.geometry.index.count/3});
    return triangles;
  }`})
 }
 if(!process.env.LIVE&&(path==='/unesco/'||path.includes('/specimens/')))return r.fulfill({path:root+path+(path==='/unesco/'?'index.html':'')})
 return r.continue()
})
await p.goto('https://astrarium.castalia.institute/unesco/?site=150'+(process.env.DIRECT?'&model=study-roaring-river.glb':'')+'',{waitUntil:'commit'})
await p.waitForFunction(()=>window.jar?.()===115292,null,{timeout:120000})
for(let n=0;n<3;n++){
 await p.waitForTimeout(n?2600:500)
 await p.screenshot({path:dir+'/roaring-river-'+n+(process.env.MOBILE?'-phone':'')+'.jpg'})
}
console.log('Roaring River textured mesh passed')
assert.deepEqual(errors,[])
}finally{await Promise.race([b.close(),new Promise(resolve=>b.once('disconnected',resolve))])}
})().then(()=>process.exit(0)).catch(e=>{console.error(e.message.slice(0,350));process.exit(1)})
