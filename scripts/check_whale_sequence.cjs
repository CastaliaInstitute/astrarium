const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await browser.newPage({viewport:{width:900,height:620}})
 const errors=[]
 p.on('pageerror',err=>errors.push(err.name))
 p.setDefaultTimeout(160000)
 await p.goto('https://astrarium.castalia.institute/unesco/?site=1186',{waitUntil:'commit'})
 const dir='artifacts/heritage-plates/'
 await p.locator('#tour-startup').waitFor({state:'hidden'})
 await p.waitForFunction(()=>document.getElementById('models')?.value==='wadi-al-hitan-basilosaurus-wh074-cranium.glb')
 await p.waitForTimeout(7000)
 assert(!await p.locator('#fossil-viewer').isVisible())
 await p.screenshot({path:dir+'whale-skull.jpg'})
 for(const name of ['dorudon','whale-valley']){
 await p.waitForFunction(name=>document.querySelector('#fossil-viewer[open] img')?.src.endsWith(name+'.webp'),name)
 await p.screenshot({path:dir+name+'-auto.jpg'})
 console.log('presented',name)
 }
 await p.locator('#fossil-viewer').waitFor({state:'hidden'})
 assert.deepEqual(errors,[])
 console.log('returned to tour')
 }finally{await browser.close()}
})().catch(e=>{console.error(e.name,e.message.slice(0,120));process.exitCode=1})
