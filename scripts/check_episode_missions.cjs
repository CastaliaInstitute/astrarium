const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const fs=require('node:fs')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.context().setOffline(true)
  const dir='artifacts/docents/'
  const rows=JSON.parse(fs.readFileSync(dir+'Episode-missions.json'))
  const {resolveCourse}=await import('../parent-pwa/saucer-destinations.js')
  const plans=new Set(JSON.parse(fs.readFileSync(dir+'Mission-plans.json')).map(p=>p.id))
  let n=0
  for(const r of rows){
   for(const a of r.anchors)assert(plans.has(a.id))
   for(const c of r.courses){
    const target=await resolveCourse(new URLSearchParams(c.query))
    assert(target,c.name)
    n++
   }
  }
  console.log(n,'course links resolved')
  await page.goto(pathToFileURL(dir+'Episode-missions.html').href)
  assert.deepEqual(errors,[])
  assert.equal(await page.locator('nav button').count(),69)
  await page.evaluate(()=>{
   for(const b of document.querySelectorAll('nav button')){
    b.click()
    const r=rows.find(x=>x.id===b.dataset.id)
    if(document.querySelector('h2').textContent!==r.title)throw Error(r.id)
    for(const side of [0,1]){
     document.querySelectorAll('article .grid button')[side].click()
     if(document.querySelector('output').textContent!==r.choices[side].result)throw Error(r.id+' choice')
    }
    if(document.documentElement.scrollWidth>innerWidth)throw Error('overflow '+r.id)
   }
  })
  await page.fill('#q','Dragon Kite')
  await page.click('article h2')
  await page.keyboard.press('ArrowLeft')
  assert.match(await page.locator('output').innerText(),/tails/)
  await page.evaluate(()=>window.dispatchEvent(new CustomEvent('astrarium-midi',{detail:[191,80,127]})))
  assert.match(await page.locator('output').innerText(),/reflections/i)
  await page.fill('#q','')
  await page.selectOption('#midiStatus','Theme or movement')
  assert.equal(await page.locator('nav button').count(),rows.filter(r=>r.midiStatus==='Theme or movement').length)
  await page.fill('#q','zzzzxyz')
  assert.equal(await page.locator('nav button').count(),0)
  assert.deepEqual(errors,[])
  console.log('69 cards · both branches · MIDI control · keyboard · filters · mobile width passed')
 }finally{await browser.close()}
})()
