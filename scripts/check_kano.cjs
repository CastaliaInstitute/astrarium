const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const file=p=>require('url').pathToFileURL('artifacts/'+p).href
;(async()=>{
 const {strokeTracker}=await import('../parent-pwa/kano-conductor.mjs')
 const events=[]
 const tracker=strokeTracker((...args)=>events.push(args),()=>{})
 const sample=(a,t,sign=1)=>tracker.sample(new DataView(new Int16Array([sign*1000*Math.cos(a),0,sign*1000*Math.sin(a),0]).buffer),t)
 tracker.reset()
 const press=()=>{tracker.button(1);tracker.button(0)}
 sample(0,0);press();sample(.01,10);press()
 sample(.5,20);press()
 sample(0,30,-1);sample(.5,100,-1);sample(.5,150)
 sample(0,170);sample(.5,200)
 sample(.17,400);sample(.38,600)
 assert.equal(events.length,2)
 assert(events[0][1]>events[1][1])
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const page=await browser.newPage()
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.context().setOffline(true)
 await page.addInitScript(()=>{
  const device=new EventTarget()
  window.chars={}
  device.gatt={connect:async()=>{device.gatt.connected=true;return device.gatt},disconnect(){this.connected=false;device.dispatchEvent(new Event('gattserverdisconnected'))},
    getPrimaryService:async()=>({getCharacteristic:async id=>{
      const c=window.chars[id.slice(4,8)]=new EventTarget()
      c.startNotifications=async()=>{}
      return c
    }})}
  Object.defineProperty(navigator,'bluetooth',{value:{requestDevice:async()=>device}})
  window.send=(id,...d)=>{const c=chars[id];c.value=new DataView(new Int16Array(d).buffer);c.dispatchEvent(new Event('characteristicvaluechanged'))}
  window.swing=()=>{send('0002',1000,0,0,0);send('0002',866,500,0,0)}
  window.press=()=>{send('000d',1);send('000d',0)}
  window.played=0
  const start=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...a){played++;return start.apply(this,a)}
 })
 for(const [url,setup] of [['docents/Mission-planner.html','#devices'],['chichen/Little-Shadow.html','#little-devices']]){
 await page.goto(file(url))
 if(setup==='#little-devices')await page.waitForSelector('[data-ready]',{timeout:60000})
 if(setup==='#devices'){
  const practice=page.getByRole('button',{name:'Practice matching instead'})
  if(await practice.count())await practice.click()
 }
 await page.click(setup+' summary')
 await page.click('[data-w=pair]')
 await page.waitForSelector('[data-w=reset]:enabled')
 await page.evaluate(()=>{send('0002',1000,0,0,0);press();send('0002',866,500,0,0);press()})
 await page.waitForTimeout(350)
 await page.evaluate(()=>swing())
 assert.equal(await page.locator('meter').evaluate(m=>m.value),1)
 assert.equal(await page.evaluate(()=>played),1)
 if(setup==='#devices'){
  assert(await page.getByRole('button',{name:'Choose left'}).isDisabled())
  await page.evaluate(()=>press())
  assert.equal(await page.locator('meter').evaluate(m=>m.value),0)
  await page.click('[data-id=stop]')
  await page.evaluate(()=>swing())
  assert.equal(await page.locator('meter').evaluate(m=>m.value),0)
 }else{
  await page.selectOption('#little-sound','silent')
  await page.click('#little-start')
  await page.evaluate(async()=>{window.j=await window.journey;j.stage.sample(80)})
  await page.waitForTimeout(350)
  await page.evaluate(()=>swing())
  assert.equal(await page.evaluate(()=>played),1)
  assert((await page.evaluate(()=>j.stage.state.target.y))<.3)
 }
 console.log(url,'passed')
 }
 assert.deepEqual(errors,[])
 }catch(e){console.error(e);throw e}finally{await browser.close()}
})()
