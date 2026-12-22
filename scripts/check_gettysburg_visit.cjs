// End-to-end test of the live Nautilus handoff and the full 72-second journey.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:950,height:720}})
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    const base=process.argv.find(arg=>arg.startsWith('http')) || 'http://127.0.0.1:8764/'
    await page.goto(new URL('saucer-world.html?course=earth&destination=gettysburg',base).href,
      {waitUntil:'domcontentloaded',timeout:60000})
    await page.waitForFunction(()=>!document.querySelector('#gettysburgVisit')?.hidden,null,{timeout:60000})
    assert.match(await page.textContent('#plottedCourse'),/Gettysburg/)
    await page.evaluate(()=>document.querySelector('#navigationDrawer').open=true)
    await page.click('#gettysburgVisit')
    await page.waitForSelector('#dates button')
    assert.equal(await page.inputValue('#era'),'0')
    await page.click('#tour')
    await page.waitForFunction(()=>document.querySelector('#progress').value>0)
    await page.click('#tour')
    const paused=await page.$eval('#progress',e=>e.value)
    await page.waitForTimeout(400)
    assert.equal(await page.$eval('#progress',e=>e.value),paused)
    await page.click('#tour')
    for(const site of ['Oak Ridge','Culp’s Hill','Cemetery Ridge']){
      await page.waitForFunction(name=>document.querySelector('h2').textContent===name &&
        document.querySelector('#layer').textContent.includes('Interpretation'),site,{timeout:50000})
      console.log(site,await page.textContent('#position'))
      if(process.argv.includes('--capture')){
        const index=['Oak Ridge','Culp’s Hill','Cemetery Ridge'].indexOf(site)
        await page.waitForFunction(threshold=>document.querySelector('#progress').value>=threshold,(index+.65)/3)
        assert.equal(await page.textContent('article h2'),site)
        const path=require('node:path').resolve(__dirname,'../artifacts/gettysburg')
        require('node:fs').mkdirSync(path,{recursive:true})
        await page.screenshot({path:path+'/tour-'+(index+1)+'.jpg',quality:90})
      }
    }
    await page.waitForFunction(()=>document.querySelector('#progress').hidden,null,{timeout:35000})
    assert.equal(await page.$eval('#progress',e=>e.value),1)
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().then(()=>{
  // Chrome helpers on macOS may retain the stderr pipe after browser.close().
  process.stdout.write('Complete\n',()=>process.exit(0))
},error=>{
  process.stderr.write(String(error.stack??error)+'\n',()=>process.exit(1))
})
