const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const fs=require('node:fs')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
 try{
  const page=await browser.newPage({viewport:{width:1180,height:900}})
  page.setDefaultTimeout(5000);const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.context().setOffline(true)
  const dir='artifacts/docents/'
  const rows=JSON.parse(fs.readFileSync(dir+'Episode-missions.json'))
  await page.goto(pathToFileURL(dir+'Episode-missions.html').href)
  const seen=new Set()
  for(const row of rows){
   await page.locator('nav button[data-id="'+row.id+'"]').click()
   for(const [i,item] of row.playback.entries()){
    if(i)await page.selectOption('.sources select',String(i))
    const key=item.file||item.key
    if(seen.has(key))continue
    seen.add(key)
    await page.locator('.toolbar button').first().click()
    await page.waitForFunction(()=>parseFloat(document.querySelector('.rail div').style.width)>0,null,{timeout:5500}).catch(async e=>{
     throw Error(key+' '+await page.locator('.sources').innerText()+' '+errors.join(' ')+String(e))
    })
    if(item.file){
     assert(await page.locator('audio').evaluate(a=>a.duration>0&&!a.paused))
     await page.locator('audio').evaluate(a=>a.currentTime=10)
     await page.waitForFunction(q=>document.querySelector('.cue').textContent===q,row.question,{timeout:3500})
    }
    await page.click('.branch button:nth-child(2)')
    assert.equal(await page.locator('.cue').innerText(),row.choices[1].result)
    await page.locator('.toolbar button').nth(1).click()
    assert(await page.locator('audio').evaluate(a=>a.paused&&!a.hasAttribute('src')))
   }
  }
  assert.deepEqual(errors,[])
  console.log(seen.size,'distinct tracks started, advanced, accepted branch input and stopped offline')
  await page.click('nav button[data-id=S1E08]')
  await page.locator('.toolbar button').first().click()
  await page.locator('.stage').screenshot({path:'/tmp/episode-stage.png'})
  await page.click('nav button[data-id=S1E03]')
  assert.equal(await page.evaluate(()=>soundtrack.position()),null)
  await page.locator('.toolbar button').first().click()
  await page.locator('.toolbar button').last().click()
  await page.waitForFunction(()=>document.fullscreenElement||document.querySelector('.stage.expanded'))
  await page.keyboard.press('ArrowLeft')
  assert.equal(await page.locator('.cue').innerText(),rows[3].choices[0].result)
  await page.locator('.toolbar button').last().click()
  await page.click('nav button[data-id=S2E07]')
  const rect=await page.locator('.view').boundingBox()
  await page.mouse.move(rect.x+rect.width*.68,rect.y+100)
  await page.mouse.down()
  await page.mouse.move(rect.x+rect.width*.25,rect.y+100,{steps:7})
  await page.mouse.up()
  assert.match(await page.locator('.cue').innerText(),/edge of a field/)
  await page.locator('img.detail').evaluate(img=>img.decode())
  assert.match(await page.locator('img.detail').getAttribute('src'),/machu274-3/)
  console.log('Fullscreen, swipe, site reveal and selection cleanup passed')
 }finally{await browser.close()}
})()
