const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const origin=process.argv[2]||'http://127.0.0.1:8900'
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
 try{
  const p=await browser.newPage({viewport:{width:1280,height:880}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='warning')console.log(m.text().slice(0,110))})
  await p.goto(origin+'/episode-missions.html#S1E04')
  await p.locator('.toolbar button').first().click()
  await p.waitForFunction(()=>document.querySelector('.sources span').textContent.includes('Playing'),null,{timeout:33000})
  const status=await p.locator('.sources span').innerText()
  console.log(status)
  assert.match(status,/GeneralUser GS ·/)
  await p.waitForFunction(()=>soundtrack.position()?.elapsed>1)
  await p.locator('.stage').screenshot({path:'/tmp/episode-player-host.png'})
  await p.click('nav button[data-id="S1E02"]')
  await p.locator('.toolbar button').first().click()
  await p.waitForFunction(()=>document.querySelector('audio').currentTime>.2)
  await p.locator('.toolbar button').nth(1).click()
  await p.route('**/saucer-world.html',async route=>{
   const res=await route.fetch()
   await route.fulfill({response:res,body:(await res.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')})
  })
  await p.goto(origin+'/saucer-world.html')
  await p.evaluate(async()=>{
   const {bindMissions}=await import('./saucer-missions.js')
   window.courses=[]
   window.stopMusic=bindMissions({setCourse:t=>courses.push(t),stopTheme(){}})
   document.querySelector('#missionBank').value='basic'
  })
  await p.waitForFunction(()=>document.querySelectorAll('#missionChoice option').length===69,null,{timeout:4000})
  const result=await p.evaluate(async()=>{
   const choice=document.querySelector('#missionChoice'),load=document.querySelector('#loadMission')
   for(const o of choice.options){
    choice.value=o.value;choice.dispatchEvent(new Event('change'))
    if(!document.querySelector('a[href*="episode-missions.html#"]'))throw Error(o.value)
    const buttons=document.querySelector('#missionStatus').nextElementSibling.querySelectorAll('button')
    if(buttons.length!==2)throw Error(o.value)
    buttons[0].click()
   }
   for(const id of ['great-wall','study-S2E10','study-S1E10']){
    choice.value=id;choice.dispatchEvent(new Event('change'))
    await load.onclick();stopMusic()
   }
   return courses.map(t=>t.name)
  })
  console.log(result)
  assert.deepEqual(result,['Great Wall at Badaling','Redwood National and State Parks'])
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})()
