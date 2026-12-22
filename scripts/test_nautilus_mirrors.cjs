// Run with node scripts/test_nautilus_mirrors.cjs [URL]. LAYOUT=1 omits WebGL.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
async function verify(){
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1100,height:760}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  if(process.env.LAYOUT)await page.route('**/saucer-world.js*',route=>route.abort())
  await page.goto(process.argv[2]||'https://astrarium.castalia.institute/lcars/saucer-world.html?camera=reality&atlas=earth&v=507',{waitUntil:'domcontentloaded',timeout:90000})
  await page.waitForSelector('#world>.astrolabeMirror',{timeout:60000})
  if(!process.env.LAYOUT)await page.waitForSelector('#world.atlasOrbit',{timeout:90000})
  for(const [width,height] of [[1100,760],[390,844],[844,390]]){
   await page.setViewportSize({width,height})
   const data=await page.evaluate(()=>Array.from(document.querySelectorAll('#world>.astrolabeMirror'),m=>{
    const c=m.querySelector('canvas'),r=c.getBoundingClientRect()
    return {station:m.dataset.station,source:m.dataset.source,x:r.x,y:r.y,w:r.width,h:r.height,res:[c.width,c.height],pixels:c.getContext('2d').getImageData(233,233,1,1).data[3]}
   }))
   assert.equal(data.length,4)
   for(const a of data){
    assert.deepEqual(a.res,[466,466])
    assert.equal(a.pixels,255)
    assert(Math.abs(a.w-a.h)<1)
    assert(['flight','warp'].includes(a.station)?a.x<22:a.x+a.w>width-22)
    assert(a.w<=(width===1100?210:100))
    for(const b of data)if(a!==b)assert(Math.abs(a.x-b.x)>=a.w-1||Math.abs(a.y-b.y)>=a.h-1)
   }
   console.log(width,height,data.map(a=>a.station+' '+a.source+' '+Math.round(a.w)))
   if(process.env.SNAPSHOT)await page.screenshot({path:process.env.SNAPSHOT+width+'.png'})
   assert.equal(await page.locator('.display-handle:visible').count(),0)
   for(const {station} of data){
    const dial=page.locator('#world>.astrolabeMirror[data-station="'+station+'"]')
    const drawer=page.locator('#'+station+'Drawer')
    await dial.click({timeout:10000})
    await drawer.locator('.display-panel').waitFor({timeout:5000})
    const box=await drawer.locator('.display-panel').boundingBox()
    assert(Math.abs(box.width/box.height-16/9)<.01)
    if(station==='flight'){
     await drawer.locator('.dialTools button').first().click()
     await page.waitForSelector('.astrolabeZoom[open]')
     await page.keyboard.press('Escape')
    }
    await drawer.locator('.dialTools button').last().click()
    assert.equal(await drawer.getAttribute('open'),null)
   }
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
}
verify().catch(e=>{console.error(e);process.exitCode=1})
