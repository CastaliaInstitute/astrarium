const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({reducedMotion:'reduce'})
    page.setDefaultTimeout(90000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const base=process.argv.find(a=>a.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    await page.goto(base+'?place=cemetery-ridge&day=3&detail=wall')
    await page.waitForSelector('aside.closeView h1:visible')
    assert.equal(await page.inputValue('#focus'),'wall')
    for(const [width,height] of [[940,760],[320,700],[740,360]]){
      await page.setViewportSize({width,height})
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
      const section=await page.locator('section').boundingBox()
      for(const selector of ['aside h1','#position','#layer']){
        const b=await page.locator(selector).boundingBox()
        assert(b && b.y+b.height-section.y<62 && b.x+b.width<width-50,selector+JSON.stringify(b))
      }
      if(process.argv.includes('--capture'))await page.locator('section').screenshot({path:'artifacts/gettysburg/stone-close-'+width+'.jpg',quality:95})
    }
    await page.click('#expand')
    assert(await page.isHidden('section aside'))
    await page.click('#restore')
    await page.click('#plan')
    await page.waitForSelector('aside:not(.closeView)')
    assert.deepEqual(errors,[])
    console.log('Wall detail, compact heading, full view and plan passed')
  }finally{
    await Promise.all(browser.contexts().map(c=>c.close()))
    await browser.close()
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
