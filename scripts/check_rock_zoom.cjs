const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  for(const mode of ['pinch','offline','switch']){
   const p=await browser.newPage({viewport:{width:390,height:780},hasTouch:true,isMobile:true})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   let full=0,release
   const wait=new Promise(resolve=>release=resolve)
   await p.route('**/*',async r=>{
     const path=new URL(r.request().url()).pathname
     if(path.endsWith('/rock-1654-3.webp')){
       full++
       if(mode==='offline')return r.abort()
       if(mode==='switch')await wait
     }
     if(process.env.PREVIEW&&(path==='/unesco/'||path.endsWith('/inspect.js')||path.endsWith('/fossils.js')||path.includes('/specimens/')))
       return r.fulfill({path:'/tmp/unesco-home-quiet'+path+(path==='/unesco/'?'index.html':'')})
     return r.continue()
   })
   await p.goto('https://astrarium.castalia.institute/unesco/?site=1654',{waitUntil:'commit'})
   const item=p.locator('[data-specimen-site="1654"]:not([hidden])')
   await item.waitFor({state:'attached',timeout:40000})
   await p.locator('#scienceDrawer > summary').click()
   await item.locator('summary').click()
   await item.locator('img').first().evaluate(i=>i.decode())
   await item.locator('figure > a').first().click()
   const pic=p.locator('#fossil-viewer img')
   await pic.waitFor({timeout:5000})
   const initial=await pic.evaluate(i=>i.width)
   assert.equal(full,0)
   const cdp=await p.context().newCDPSession(p)
   const box=await p.locator('.plate-stage').boundingBox()
   const touch=(type,d)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:d?[-1,1].map((v,i)=>({id:i+1,x:box.x+box.width/2+v*d,y:box.y+box.height/2})):[]})
   await touch('touchStart',40)
   await touch('touchMove',85)
   await touch('touchEnd',0)
   await p.waitForFunction(w=>document.querySelector('#fossil-viewer img')?.width>w*1.5,initial,{timeout:5000})
   if(mode==='pinch')await p.waitForFunction(()=>document.querySelector('#fossil-viewer img')?.naturalWidth===4096,null,{timeout:12000})
   if(mode==='switch'){
     await p.locator('[data-next]').click()
     release()
     await p.waitForTimeout(1200)
     assert.match(await pic.getAttribute('alt'),/Onega/)
   }
   if(mode==='offline')assert.equal(await pic.evaluate(i=>i.naturalWidth),1600)
   assert.equal(full,1)
   assert.deepEqual(errors,[])
   console.log(mode,await pic.evaluate(i=>[i.width,i.naturalWidth]))
   await p.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,260));process.exitCode=1})
