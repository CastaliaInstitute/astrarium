const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
 try {
  for(const [query,expected] of [['tour=yosemite&camera=reality','follow'],['tour=everest&camera=cockpit','cockpit'],['atlas=earth&camera=reality','reality'],['launch=orbit','follow']]){
   const p=await browser.newPage()
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   // Exercise startup and camera selection without the continuous GPU loop.
   await p.route('**/saucer-world.js*',async route=>{
    const response=await route.fetch()
    await route.fulfill({response,body:(await response.text()).replace('renderer.setAnimationLoop(now => {','renderer.setAnimationLoop(now => { return;')})
   })
   await p.goto('http://localhost:8951/saucer-world.html?'+query,{waitUntil:'domcontentloaded'})
   await p.locator('#pilotBar:not([hidden])').waitFor({state:'attached'})
   const camera=p.locator('#cameraView')
   assert.equal(await camera.inputValue(),expected,query)
   if(query.startsWith('tour=')){
    await p.locator('[data-lens=cockpit]').dispatchEvent('click')
    assert.equal(await camera.inputValue(),'cockpit')
    await p.locator('[data-lens=follow]').dispatchEvent('click')
    assert.equal(await camera.inputValue(),'follow')
   }
   assert.deepEqual(errors,[])
   console.log(query,expected)
   await p.close()
  }
 }finally{await browser.close()}
})()
