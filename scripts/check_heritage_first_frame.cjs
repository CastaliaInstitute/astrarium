const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs'), path=require('node:path')
const root=process.argv[2]
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const page=await browser.newPage({viewport:{width:960,height:620}})
 let outage=true,failed=0
 const errors=[]
 page.on('pageerror',e=>errors.push(e.name))
 await page.route('**/*',async r=>{
   const url=new URL(r.request().url())
   if(url.hostname==='tiles.maps.eox.at')return r.abort()
   if(outage&&url.pathname.includes('/World_Imagery/MapServer/tile/')){
     failed++
     return r.abort()
   }
   if(root&&url.hostname==='astrarium.castalia.institute'){
     const f=path.join(root,url.pathname==='/unesco/'?'unesco/index.html':url.pathname)
     if(fs.existsSync(f)&&fs.statSync(f).isFile())return r.fulfill({path:f})
   }
   return r.continue()
 })
 await page.goto('https://astrarium.castalia.institute/unesco/?site=286',{waitUntil:'commit'})
 await page.waitForFunction(()=>document.getElementById('phase')?.textContent.includes('Inspecting the site terrain'),null,{timeout:75000})
 await page.waitForTimeout(2400)
 assert.ok(failed>0)
 assert.ok(await page.locator('#tour-startup').isVisible())
 outage=false
 await page.locator('#tour-startup').waitFor({state:'hidden',timeout:70000})
 await page.screenshot({path:'artifacts/heritage-sculptures/recovered.jpg'})
 assert.deepEqual(errors,[])
 console.log('Recovered after',failed,'blocked tile requests')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,180));process.exitCode=1})
