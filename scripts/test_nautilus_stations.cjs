const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
async function check(){
 const browser=await chromium.launch()
 try{
  const page=await browser.newPage({viewport:{width:1340,height:800}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const url='https://astrarium.castalia.institute/lcars/saucer-world.html?camera=reality&atlas=earth&v=507'
  await page.route('**/lcars/**',r=>{
    const u=new URL(r.request().url())
    if(u.pathname.endsWith('/saucer-world.js'))return r.abort()
    if(process.env.STAGE){
      const f=path.join(process.env.STAGE,path.basename(u.pathname))
      if(fs.existsSync(f))return r.fulfill({path:f})
    }
    return r.continue()
  })
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:90000})
  for(const station of ['flight','navigation','science','warp']){
    await page.locator('#world>.astrolabeMirror[data-station='+station+']').click()
    const drawer=page.locator('#'+station+'Drawer')
    await drawer.locator('.dialTools button[title="Full screen"]').click()
    await drawer.locator('section.display-panel').first().waitFor()
    const rect=await drawer.locator('.display-panel').first().boundingBox()
    assert(Math.abs(rect.width/rect.height-16/9)<.01&&rect.width>1300)
    console.log(station,rect)
    await page.evaluate(async()=>{if(document.fullscreenElement)await document.exitFullscreen()})
    await drawer.locator('.dialTools button').last().click()
  }
  assert.deepEqual(errors,[])
  const hotas=await page.evaluate(async()=>{
    const {createHotas}=await import('./saucer-hotas.js?v=505')
    const device={index:0,id:'Atlas HOTAS',axes:[0,0,1],buttons:[{pressed:false}]}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[device]})
    const sample=createHotas(document.body)
    const still=sample.poll(true)
    device.axes=[.7,-.9,-1];device.buttons[0].pressed=true
    const moved=sample.poll(true)
    return [still?.throttle==null,moved?.throttle,moved?.pressed[0],sample.yaw>0,sample.pitch<0]
  })
  assert.deepEqual(hotas,[true,100,true,true,true])
  console.log('Synthetic BLE HID input passed')
  if(process.env.BRIDGE){
    await page.locator('#world>.astrolabeMirror[data-station=flight]').click()
    const pending=page.waitForEvent('popup')
    await page.locator('#connectBoards').click()
    const popup=await pending
    await popup.locator('#allow').click({timeout:20000})
    await page.waitForFunction(()=>document.getElementById('connectBoards').textContent.includes('3 online'))
    await page.waitForSelector('#world>.astrolabeMirror[data-source=usb]',{state:'attached'})
    console.log('Three USB boards. Matched dials',await page.locator('#world>.astrolabeMirror[data-source=usb]').count())
    await popup.close()
  }
 }finally{await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1})
