const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict')
const folder='artifacts/mammoth', root='/tmp/unesco-home-quiet'
fs.mkdirSync(folder,{recursive:true})
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const mobile=!!process.env.MOBILE
const p=await b.newPage({viewport:mobile?{width:390,height:800}:{width:960,height:600}})
const errors=[]
p.on('pageerror',e=>{if(!errors.length)console.log(e.stack.slice(0,620));errors.push(e.message)})
p.on('console',m=>{if(m.type()==='error'&&m.text().includes('Shader'))console.log(m.text().slice(0,280))})
await p.route('**/*',async r=>{
 const path=new URL(r.request().url()).pathname
 if(!process.env.LIVE && path.endsWith('/cave-build.js'))return r.fulfill({path:root+path})
 if(path.endsWith('/inspect.js')||path.endsWith('/mammoth.js')){
   let code=process.env.LIVE?await (await r.fetch()).text():fs.readFileSync(root+path,'utf8')
   if(path.endsWith('/inspect.js'))code+='\nwindow.trip=()=>[underground,guided,cavern?.distance,cavern?.length];'
   else code=code.replace('distance=Math.min(finish,distance+speed*dt);','distance=window.seek ?? Math.min(finish,distance+speed*dt);window.drew=distance;')
   if(path.endsWith('/mammoth.js') && process.env.TRACE)code=code.replace('renderer.render(scene,camera);',`
     if(!window.trace)window.trace=()=>{
       const frames=[],hull=scene.getObjectByName('Nautilus');
       for(let i=-38;i<finish;i+=.5){
         window.seek=i;
         window.fly.draw(renderer,aspect,.08,true,new Set(),{turn:0,thrust:0},true);
         const {p,side,w,h}=section(i);
         const xyz=hull.position.clone().sub(p);
         const lateral=xyz.dot(side);
         frames.push([i,...camera.position.toArray(),...camera.quaternion.toArray(),lateral,w,xyz.y,h]);
       }
       return frames;
     };
     if(window.seek===undefined)renderer.render(scene,camera);`)
   if(path.endsWith('/inspect.js')&&process.env.TRACE)code+='\nwindow.getFrames=()=>{window.fly=cavern;return window.trace()};'
   if(path.endsWith('/mammoth.js') && process.env.GEO)code+='\nwindow.locations={visits,coffin,shaft,river,dome};'
   if(path.endsWith('/mammoth.js') && process.env.CROSS)code=code.replace('renderer.render(scene,camera);',`
     (window.framesSeen??=[]).push([distance,...camera.position.toArray(),...camera.quaternion.toArray(),scene.getObjectByName('Historic Entrance')?.visible]);
     renderer.render(scene,camera);`)
   return r.fulfill({contentType:'text/javascript',body:code})
 }
 if(!process.env.LIVE && path.endsWith('/mammoth-section.jpg'))return r.fulfill({path:root+path})
 if(!process.env.LIVE && path==='/unesco/')return r.fulfill({path:root+path+'index.html'})
 return r.continue()
})
await p.goto('https://astrarium.castalia.institute/unesco/?site=150'+(process.env.SURFACE?'':process.env.GEO?'&cave=geology':'&cave=1'),{waitUntil:'commit'})
await p.waitForFunction(()=>window.trip?.()[0] && window.drew>-38 && window.drew<0,null,{timeout:process.env.SURFACE?110000:30000})
console.log(await p.evaluate(()=>trip()))
if(process.env.TRACE){
 const frames=await p.evaluate(()=>window.getFrames())
 let worst=0,where,maxStep=0
 for(let i=1;i<frames.length;i++){
   const a=frames[i-1],b=frames[i]
   const step=Math.hypot(...b.slice(1,4).map((v,j)=>v-a[j+1]))
   const angle=2*Math.acos(Math.min(1,Math.abs(b.slice(4,8).reduce((t,v,j)=>t+v*a[4+j],0))))
   if(angle>.085)console.log(b[0],angle);if(angle>worst){worst=angle;where=b[0]}
   maxStep=Math.max(maxStep,step)
   if(b[0]>0)assert(Math.abs(b[8])<b[9] && b[10]>0 && b[10]<b[11],JSON.stringify(b))
 }
 console.log(frames.length,maxStep,worst,where)
 assert(maxStep<1&&worst<.25)
 return
}
if(process.env.CROSS){
 await p.waitForFunction(()=>window.drew>10,null,{timeout:95000})
 const frames=await p.evaluate(()=>window.framesSeen)
 assert(frames[0][0]<-37)
 let step=0,turn=0
 for(let i=1;i<frames.length;i++){
   const a=frames[i-1],b=frames[i]
   assert(b[8] && a[0]<=b[0])
   step=Math.max(step,Math.hypot(...b.slice(1,4).map((n,j)=>n-a[j+1])))
   const dot=b.slice(4,8).reduce((t,x,j)=>t+x*a[j+4],0)
   turn=Math.max(turn,2*Math.acos(Math.min(1,Math.abs(dot))))
 }
 console.log('Threshold',frames.length,step,turn)
 assert(step<.6 && turn<.09)
 assert.deepEqual(errors,[])
 return
}
if(process.env.CRUISE){
 await p.locator('#fossil-viewer').waitFor({state:'visible',timeout:390000})
 assert.deepEqual(errors,[])
 console.log('Full guided flight passed')
 return
}
const seek=async s=>{
 await p.evaluate(n=>window.seek=n,s)
 await p.waitForFunction(n=>window.drew===n,s)
}
if(process.env.GEO){
 const {visits,coffin,shaft,river,dome}=await p.evaluate(()=>window.locations)
 console.log(visits.map(v=>[Math.floor(v[0]),v[1]]),coffin,shaft,river,dome)
 const notes=p.locator('#geology-notes strong')
 const capture=async key=>p.screenshot({path:folder+'/'+(mobile?'phone-':'')+'geo-'+key+'.jpg'})
 for(let i=0;i<visits.length;i++){
   await seek(visits[i][0]+1)
   assert((await notes.textContent()).includes(visits[i][1]))
 }
 for(const [name,d] of Object.entries({coffin:coffin-23,pit:shaft-7,narrow:visits[7][0]+35,river:river-9,dome:dome-9})){
   await seek(d)
   await capture(name)
 }
 await p.locator('#navigationDrawer > summary').click()
 await p.waitForTimeout(500)
 await p.locator('#cave-chart img').evaluate(i=>i.decode())
 await capture('nav')
 await p.locator('#navigationDrawer > summary').click()
 await p.locator('#scienceDrawer > summary').click()
 await p.waitForTimeout(500)
 await capture('science')
 await seek(await p.evaluate(()=>trip()[3]))
 await p.locator('#fossil-viewer').waitFor({state:'visible',timeout:15000})
 assert.deepEqual(errors,[])
 return
}
if(process.env.MAP){
 const nav=p.locator('#navigationDrawer > summary')
 const mini=p.locator('#cave-locator')
 assert(await mini.isHidden())
 const initial=await p.locator('#cave-marker').getAttribute('transform')
 await seek(126)
 assert.notEqual(initial,await p.locator('#cave-marker').getAttribute('transform'))
 await p.screenshot({path:folder+'/'+(mobile?'phone-':'')+'locator.jpg'})
 const pin=p.locator('#cave-marker')
 const before=await pin.getAttribute('transform')
 await p.keyboard.down('d')
 await p.waitForFunction(v=>!window.trip()[1] && document.querySelector('#cave-marker').getAttribute('transform')!==v,before,{timeout:5000})
 await p.keyboard.up('d')
 assert.equal(await p.evaluate(()=>trip()[2]),126)
 await nav.click()
 assert(!await mini.isVisible())
 const box=p.locator('#cave-chart')
 const world=p.locator('#navigationDrawer .world-map')
 const swap=p.locator('#switch-map')
 await box.waitFor({state:'visible'})
 await p.waitForTimeout(600)
 assert(!await world.isVisible())
 let last
 for(const n of [-25,126,222,437]){
   await seek(n)
   const xy=await p.locator('#cave-marker').getAttribute('transform')
   assert(xy&&!xy.includes('NaN')&&xy!==last)
   last=xy
   console.log(n,xy,await box.locator('output').textContent())
   await p.screenshot({path:folder+'/'+(mobile?'phone-':'')+'chart'+n+'.jpg'})
 }
 await swap.click()
 assert(await world.isVisible()&&!await box.isVisible())
 await swap.click()
 assert(await box.isVisible())
 await nav.click()
 await p.locator('#flightDrawer > summary').click()
 await p.locator('#leave-mammoth').click()
 await nav.click()
 assert(await world.isVisible()&&!await box.isVisible()&&!await swap.isVisible())
 assert(await mini.isHidden())
 assert.deepEqual(errors,[])
 return
}
await p.waitForTimeout(750)
for(const s of [-37,-26,-18,-12,-7,-3,0,3,8,54,126,195,222,249,305,365,437,520]){
 await seek(s)
 await p.screenshot({path:folder+'/'+(mobile?'phone-':'')+s+'.jpg'})
}
await p.evaluate(()=>delete window.seek)
await p.keyboard.down('w')
await p.waitForFunction(()=>!trip()[1])
const held=await p.evaluate(()=>trip()[2])
await p.waitForFunction(d=>trip()[2]>d+.4,held)
await p.keyboard.up('w')
const rest=await p.evaluate(()=>trip()[2])
await p.waitForTimeout(320)
assert.equal(await p.evaluate(()=>trip()[2]),rest)
await p.locator('#navigationDrawer > summary').click()
await p.locator('#resume').click()
await p.waitForFunction(d=>trip()[1]&&trip()[2]>d+.1,rest)
await seek(await p.evaluate(()=>trip()[3]))
await p.locator('#fossil-viewer').waitFor({state:'visible',timeout:10000})
assert.deepEqual(errors,[])
console.log('Manual thrust, hover, resume and photographs passed')
}finally{await Promise.race([b.close(),new Promise(r=>b.once('disconnected',r))])}
})().then(()=>process.exit(0)).catch(e=>{console.error(e.message.slice(0,300));process.exit(1)})
