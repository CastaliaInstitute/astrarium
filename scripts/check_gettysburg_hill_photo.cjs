const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const path=require('node:path')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1200,height:850},reducedMotion:'reduce'})
    page.setDefaultTimeout(240000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const base=process.argv.find(a=>a.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    await page.goto(base+'?place=culps-hill&day=2&detail=earth&at=3')
    await page.waitForSelector('#survey:visible')
    if(process.argv.includes('--offline')){
      await page.evaluate(async()=>{
        await navigator.serviceWorker.register('../sw.js')
        await navigator.serviceWorker.ready
      })
      await page.context().setOffline(true)
      await page.reload()
      await page.waitForSelector('#survey:visible')
    }
    const photo=page.locator('#hillPlate')
    for(const width of [1200,390]){
      await page.setViewportSize({width,height:850})
      assert.equal(await page.textContent('#survey'),'1863 photo')
      const position=await page.textContent('#position')
      // Match keyboard focus before comparing. Escape restores focus to
      // the trigger, whose browser outline is painted over the canvas.
      await page.focus('canvas')
      await page.mouse.move(1,1)
      const before=await page.locator('canvas').screenshot()
      await page.click('#survey')
      await photo.waitFor()
      const stats=await photo.evaluate(async d=>{
        const images=[...d.querySelectorAll('img')]
        await Promise.all(images.map(i=>i.decode()))
        return {sizes:images.map(i=>[i.naturalWidth,i.naturalHeight]),overflow:d.scrollWidth-d.clientWidth,
          data:images[1].src.length}
      })
      assert.deepEqual(stats.sizes,[[1024,955],[1024,955]])
      assert(stats.data>100000 && stats.overflow<=1)
      assert.match(await page.innerText('#hillCaption'),/July 2 · Afternoon/)
      if(process.argv.includes('--capture'))await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/hill-photo-'+width+'.jpg'),quality:94})
      await page.keyboard.press('Escape')
      await photo.waitFor({state:'hidden'})
      assert.equal(await page.textContent('#position'),position)
      assert.equal(await page.inputValue('#time'),'3')
      // Match keyboard focus before comparing. Escape restores focus to
      // the trigger, whose browser outline is painted over the canvas.
      await page.focus('canvas')
      await page.mouse.move(1,1)
      const after=await page.locator('canvas').screenshot()
      assert(before.equals(after),'Changed view after closing photograph')
      console.log(width,'comparison and camera restoration passed')
    }
    await page.selectOption('#focus','person')
    await page.waitForSelector('#survey',{state:'hidden'})
    await page.selectOption('#moment','morning')
    assert.equal(await page.locator('#focus option[value=earth]').count(),0)
    await page.locator('#dates').getByText('Jul 3').click()
    await page.selectOption('#focus','earth')
    await page.click('#survey')
    await photo.waitFor()
    assert.match(await page.innerText('#hillCaption'),/July 3/)
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
