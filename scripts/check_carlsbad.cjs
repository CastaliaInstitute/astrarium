const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict')
const folder='artifacts/carlsbad',root='/tmp/unesco-home-quiet',mobile=!!process.env.MOBILE
fs.mkdirSync(folder,{recursive:true})
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:mobile?{width:390,height:800}:{width:960,height:600}})
const errors=[]
p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
p.on('console',m=>{if(/Shader|Cave unavailable/i.test(m.text())) console.log(m.text().slice(0,250))})
await p.route('**/*',async r=>{
 const path=new URL(r.request().url()).pathname
 if(!process.env.LIVE && path.endsWith('/cave-build.js'))return r.fulfill({path:root+path})
 if(['/inspect.js','/carlsbad.js','/mammoth.js'].some(n=>path.endsWith(n))){
   let code=process.env.LIVE?await (await r.fetch()).text():fs.readFileSync(root+path,'utf8')
   if(path.endsWith('/inspect.js'))code+='\nwindow.trip=()=>[underground,guided,cavern?.distance,cavern?.length];'
   if(path.endsWith('/carlsbad.js'))code=code.replace('distance=Math.min(finish,distance+speed*dt);','distance=window.seek??Math.min(finish,distance+speed*dt);window.drew=distance;')+'\nwindow.stations=visits;'
   return r.fulfill({contentType:'text/javascript',body:code})
 }
 if(!process.env.LIVE && path==='/unesco/')return r.fulfill({path:root+path+'index.html'})
 if(!process.env.LIVE && path.includes("/specimens/"))return r.fulfill({path:root+path})
 return r.continue()
})
await p.goto('https://astrarium.castalia.institute/unesco/?site=721'+(process.env.SURFACE?'':'&cave='+(process.env.SHORT?'1':'geology')),{waitUntil:'commit'})
await p.waitForFunction(()=>window.trip?.()[0]&&window.drew>0,null,{timeout:85000})
const stations=await p.evaluate(()=>window.stations)
console.log(await p.evaluate(()=>trip()),stations.length)
const shot=async i=>p.screenshot({path:folder+'/'+(mobile?'phone-':'')+i+'.jpg'})
const seek=async n=>{
 await p.evaluate(n=>window.seek=n,n)
 await p.waitForFunction(n=>window.drew===n,n)
}
await p.waitForTimeout(650)
for(let i=0;i<stations.length;i++){
 await seek(stations[i][0]+1)
 assert.equal(await p.locator('#cave-chart output').textContent(),stations[i][1])
 assert((await p.locator('#geology-notes strong').textContent()).includes(stations[i][1]))
 await shot(i)
}
assert(await p.locator('#cave-locator').isHidden())
await p.locator('#navigationDrawer > summary').click()
await p.locator('#cave-chart').waitFor({state:'visible'})
await p.waitForTimeout(350)
assert(await p.locator('#carlsbad-links').isVisible())
assert(!await p.locator('#mammoth-links').isVisible())
await shot('nav')
await p.locator('#navigationDrawer > summary').click()
await p.locator('#scienceDrawer > summary').click()
await p.waitForTimeout(350)
await shot('science')
await p.locator('#scienceDrawer > summary').click()
await p.evaluate(()=>delete window.seek)
await p.locator("#scene").focus()
await p.keyboard.down('w')
await p.waitForFunction(()=>!trip()[1])
const held=await p.evaluate(()=>trip()[2])
await p.waitForFunction(d=>trip()[2]>d+.4,held)
await p.keyboard.up('w')
assert(await p.locator('#cave-locator').isHidden())
await p.locator('#navigationDrawer > summary').click()
await p.locator('#cave-chart').waitFor({state:'visible'})
await p.locator('#resume').click()
await p.waitForFunction(()=>trip()[1])
await seek(await p.evaluate(()=>trip()[3]))
await p.waitForFunction(()=>!trip()[0])
assert(await p.locator('#cave-locator').isHidden())
assert.deepEqual(errors,[])
console.log('Carlsbad guided and manual passed')
}finally{await Promise.race([b.close(),new Promise(resolve=>b.once('disconnected',resolve))])}
})().then(()=>process.exit(0)).catch(e=>{console.error(e.message.slice(0,450));process.exit(1)})
