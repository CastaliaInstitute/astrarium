const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const page=await browser.newPage({viewport:{width:390,height:844}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const url=process.argv[2]
 if(!url)await page.context().setOffline(true)
 await page.addInitScript(()=>{
  window.calls=[]
  const say=speechSynthesis.speak.bind(speechSynthesis)
  speechSynthesis.speak=u=>{
    window.calls.push([u.lang,u.voice?.name,u.voice?.localService,u.text])
    return say(u)
  }
 })
 await page.goto(url||pathToFileURL('artifacts/chichen/First-Flights.html').href)
 const desk=page.locator('#desk')
 await desk.waitFor({timeout:90000})
 assert(await desk.evaluate(el=>el.scrollWidth<=el.clientWidth))
 for(const lang of ['en','es','yua']){
  await page.selectOption('#language',lang)
  await page.click('#test')
  await page.waitForFunction(()=>/Preview finished|Playing the recorded/.test(document.querySelector('#voice-note').innerText),null,{timeout:14000})
  console.log(await page.innerText('#voice-note'))
 }
 await page.evaluate(async()=>{window.show=await window.journey})
 const state=()=>page.evaluate(async()=> (await window.journey).playback)
 const go=t=>page.evaluate(async t=>(await window.journey).go(t),t)
 const wait=k=>page.waitForFunction(k=>window.show.playback[k],k,{timeout:9000})
 for(const [id,pause,end] of [['water',112.9,114.9],['dogs',129,138.9],['ball',161.8,167.95],['light',227,249],['all',null,284]]){
  await page.selectOption('#language',id==='water'?'es':id==='dogs'?'en':'silent')
  await page.selectOption('#mission',id)
  if(id!=='all')await page.locator('#travel').setChecked(id==='light')
  await page.click('#begin')
  assert.equal(await page.locator('body').innerText(),'')
  if(id==='light'){
   await go(93.95)
   await page.waitForFunction(()=> window.show.playback.time>=182)
  }
  if(pause){
   await go(pause-.05);await wait('invitation')
   assert.equal((await state()).time,pause)
   if(id==='light'){
    await page.mouse.move(190,300);await page.mouse.down()
    await page.mouse.move(340,300)
    const right=(await state()).time
    await page.mouse.move(50,300);await page.mouse.up()
    assert(right-(await state()).time>19)
   }
   await page.mouse.click(160,240)
   assert.equal((await state()).paused,false)
  }
  if(id==='light'){
   await go(end-.05)
   await page.waitForFunction(()=>window.show.playback.time>=250)
   await go(283.95)
  }else await go(end-.05)
  await wait('finished')
  assert.equal((await state()).time,id==='light'?284:end)
  assert.equal(await page.locator('body').innerText(),'')
  await page.mouse.click(160,240)
  assert(!(await state()).finished)
  if(id==='dogs'){
    await page.mouse.down();await desk.waitFor({timeout:5000});await page.mouse.up()
  }else await page.keyboard.press('Escape')
  await desk.waitFor()
  console.log(id,'passed')
 }
 const calls=await page.evaluate(()=>window.calls)
 assert(calls.every(c=>c[2]===true))
 assert(calls.some(c=>c[3].includes('agua'))&&calls.some(c=>c[3].includes('paw')))
 console.log(calls.map(c=>c.slice(0,2)))
 assert.deepEqual(errors,[])
 }finally{await browser.close()}
})()
