const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
 try{
 for(const speech of [true,false]){
 const p=await browser.newPage({viewport:speech?{width:1280,height:800}:{width:390,height:844}})
 p.setDefaultTimeout(15000)
 p.on('pageerror',e=>console.log(e.message.slice(0,120)))
 await p.addInitScript(enabled=>{
   window.webkitSpeechRecognition=undefined
   window.SpeechRecognition=enabled?class {
     start(){window.testRecognizer=this;this.onstart()}
     abort(){}
   }:undefined
 },speech)
 // Keep software WebGL rendering from starving microphone events in headless CI.
 await p.route('**/saucer-world.js*',async route=>{
   const response=await route.fetch()
   await route.fulfill({response,body:(await response.text()).replace('renderer.setAnimationLoop(now => {','renderer.setAnimationLoop(now => { return;')})
 })
 await p.goto('http://localhost:8951/saucer-world.html?camera=reality&atlas=earth',{waitUntil:'domcontentloaded'})
 const input=p.locator('#pilotText'),mic=p.locator('#pilotMic')
 await p.locator('#pilotToggle').waitFor()
 assert.equal(await input.isVisible(),false)
 await p.locator('#pilotToggle').click()
 await input.waitFor()
 assert.equal(await mic.isEnabled(),speech)
 if(speech){
   await mic.click()
   await p.getByText('Listening…',{exact:true}).filter({visible:true}).first().waitFor()
   await mic.click()
   await p.evaluate(()=>window.testRecognizer.onresult({results:[{isFinal:true,0:{transcript:'show map'}}]}))
   assert.equal(await p.locator('#navigationDrawer[open]').count(),0)
   console.log(await p.locator('#pilotReply').textContent())
   await p.locator('#pilotReply').filter({hasText:'Microphone off'}).waitFor()
   await mic.click()
   await p.evaluate(()=>window.testRecognizer.onresult({results:[{isFinal:true,0:{transcript:'Throttle fifty percent'}}]}))
   console.log(await p.locator('#pilotReply').innerText())
   assert.match(await p.locator('#pilotReply').innerText(),/50/)
 }
 await input.fill('show map')
 await input.press('Enter')
 await p.locator('#navigationDrawer[open] .display-panel').waitFor()
 console.log(speech?'Desktop passed':'Mobile passed')
 await p.close()
 }
 }finally{await browser.close()}
})()
