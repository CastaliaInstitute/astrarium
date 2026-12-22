const assert=require('node:assert/strict')
const {chromium}=require('playwright')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:320,height:690},reducedMotion:'reduce'})
    page.setDefaultTimeout(90000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const base=process.argv.find(v=>v.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    await page.goto(base+'?place=cemetery-ridge&day=3&moment=fences&detail=formations&figure=53&march=1&at=63&eyes=0,-0.07,1')
    const q=()=>new URL(page.url()).searchParams
    await page.waitForSelector('#rankEye:visible')
    for(const [width,height] of [[320,690],[740,350],[1120,850]]){
      await page.setViewportSize({width,height})
      await page.click('#expand')
      if(width===1120){
        await page.press('#fullCompare','Enter')
        assert(await page.locator('#era').evaluate(el=>document.activeElement===el))
        await page.keyboard.press('ArrowLeft')
        assert.equal(await page.inputValue('#era'),'99')
        await page.keyboard.press('Escape')
        await page.waitForSelector('#fullDates',{state:'hidden'})
        assert(await page.isVisible('#restore'))
      }
      await page.click('#fullCompare')
      await page.waitForSelector('#fullDates #era:visible')
      assert.equal(await page.locator('#era').count(),1)
      for(const selector of ['#fullModern','#era','#fullHistoric','#fullCompare','#restore']){
        const b=await page.locator(selector).boundingBox()
        assert(b && b.x>=0 && b.x+b.width<=width && b.y>=0 && b.y+b.height<=height,selector+JSON.stringify(b))
      }
      await page.click('#fullModern')
      assert.equal(q().get('blend'),'0')
      assert.equal(await page.getAttribute('#fullModern','aria-pressed'),'true')
      await page.fill('#era','47')
      assert.equal(q().get('blend'),'47')
      await page.waitForFunction(()=>document.querySelector('#caption').textContent.includes('Comparison'))
      if(process.argv.includes('--capture'))await page.screenshot({path:'artifacts/gettysburg/full-dates-'+width+'.jpg',quality:94})
      await page.click('#fullHistoric')
      assert.equal(q().get('at'),'63')
      assert.equal(q().get('figure'),'53')
      assert(q().has('eyes') && !q().has('blend'))
      await page.click('#restore')
      await page.waitForSelector('.slider #era:visible')
      assert.equal(await page.inputValue('#era'),'100')
      console.log(width,'comparison and return passed')
    }
    await page.click('#expand')
    await page.click('#cinemaPlay')
    await page.waitForFunction(()=>document.querySelector('#time').valueAsNumber>63.2)
    await page.click('#fullCompare')
    const at=await page.inputValue('#time')
    await page.waitForTimeout(400)
    assert.equal(await page.inputValue('#time'),at)
    await page.click('#cinemaPlay')
    assert(await page.isHidden('#fullDates'))
    await page.waitForFunction(t=>document.querySelector('#time').valueAsNumber>+t,at)
    assert.deepEqual(errors,[])
  }finally{
    await Promise.all(browser.contexts().map(c=>c.close()))
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
