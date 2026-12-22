const {chromium}=require('playwright')
const assert=require('node:assert/strict'),path=require('node:path')
const out=path.resolve(__dirname,'../../artifacts/curriculum')
const data=require(out+'/Curriculum.json')
const catalog=require('../../parent-pwa/heritage/catalog.json')
const file=require('node:url').pathToFileURL(out+'/Nautilus.html').href
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 const page=await browser.newPage({viewport:{width:390,height:844}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(15000)
 await page.context().setOffline(true)
 await page.goto(file)
 assert.equal(data.lessons.length,1273)
 assert.deepEqual(new Set(data.lessons.map(p=>p.id)),new Set(catalog.map(p=>p.id)))
 for(const key of ['host','site','focus'])assert.equal(new Set(data.lessons.map(p=>p[key])).size,1273,key)
 const audit=await page.evaluate(()=>{
  const errors=[]
  const box=document.createElement('article')
  for(const p of lessons){
   box.innerHTML=card(p)
   if(!box.textContent.includes(p.site)||!box.textContent.includes(p.host)||!box.textContent.includes(p.focus)||/undefined|\bnull\b|@/.test(box.textContent))errors.push(p.id)
   if(p.unit){
    for(const k of ['stage','evidence','a','b','retry','extension','question','risk','test','return','context','access'])if(!p[k]||!box.textContent.includes(p[k]))errors.push([p.id,k])
    if(p.a===p.b||box.querySelectorAll('[data-play]').length!==2)errors.push([p.id,'turn'])
   }else if(box.querySelector('[data-play], [data-go]')||!box.textContent.includes(p.model)||!box.textContent.includes(p.companion.outcome))errors.push([p.id,'review'])
  }
  for(const e of extra)if(!extension(e).includes(safe(e.story)))errors.push(e.id)
  return errors
 })
 assert.deepEqual(audit,[])
 const width=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),page.url())
 await width()
 await page.click('[data-tab=sites]')
 await page.waitForSelector('#results button')
 assert.equal(await page.locator('#results button').count(),1273)
 await width()
 for(const [query,expected] of [['Chichén','Chichen-Itza'],['1689','Hopewell'],['31','Auschwitz'],['483','Chichen-Itza']]){
  await page.fill('#find',query)
  assert((await page.locator('#detail h3').innerText()).includes(expected),query)
  await width()
 }
 await page.click('[data-go="assess/483"]')
 await page.waitForSelector('#score')
 await width()
 await page.evaluate(()=>{
  for(const control of document.querySelectorAll('[data-rate]'))control.value='4'
  document.querySelector('#grade').dispatchEvent(new Event('input'))
 })
 assert.match(await page.innerText('#score'),/100.*Provisional/)
 await page.evaluate(()=>{
  document.querySelectorAll('[data-gate]').forEach(c=>c.checked=true)
  document.querySelectorAll('[data-note]').forEach(c=>c.value='Test only')
  document.querySelector('#grade').dispatchEvent(new Event('input'))
 })
 assert.match(await page.innerText('#score'),/A\+/)
 await page.selectOption('[data-rate="0"]','2')
 assert.match(await page.innerText('#score'),/95.*Provisional/)
 await page.selectOption('[data-rate="0"]','3')
 await page.selectOption('[data-rate="1"]','3')
 assert.match(await page.innerText('#score'),/95.*A\+/)
 await page.reload()
 assert.match(await page.innerText('#score'),/95.*A\+/)
 await page.fill('[data-note="0"]','')
 assert.match(await page.innerText('#score'),/Provisional/)
 const download=page.waitForEvent('download')
 await page.click('#export')
 const record=JSON.parse(require('node:fs').readFileSync(await (await download).path(),'utf8'))
 assert.equal(record.id,'483');assert.equal(record.final,'Provisional')
 await page.click('[data-tab=lab]')
 await page.waitForSelector('#results button')
 assert.equal(await page.locator('#results button').count(),93)
 await width()
 await page.setViewportSize({width:1230,height:790})
 await page.goto(file+'#course')
 await page.waitForSelector('.grid')
 await page.screenshot({path:'/tmp/naut-course.jpg'})
 for(let n=1;n<=6;n++){
  await page.goto(file+'#course/'+n)
  for(let i=0;i<=1;i++){
   await page.click('[data-play="'+n+','+i+'"]')
   await page.waitForFunction(()=>source?.buffer?.length>0)
   assert(await page.evaluate(()=>source.buffer.getChannelData(0).some(v=>Math.abs(v)>.01)))
   await page.click('[data-stop]')
  }
 }
 await page.goto(file+'#sites/483')
 await page.waitForSelector('#result-483')
 await page.screenshot({path:'/tmp/naut-lesson.jpg'})
 assert.deepEqual(errors,[])
 console.log('All 1273 rendered cards, 93 extensions, 12 offline examples, mobile layout, searches, rubric gates, persistence and export passed.')
 }catch(e){console.error(e);process.exitCode=1}finally{await browser.close()}
})()
