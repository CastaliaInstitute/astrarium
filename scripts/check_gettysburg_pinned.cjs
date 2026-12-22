const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
    page.setDefaultTimeout(Number(process.env.ATLAS_TEST_TIMEOUT || 30000))
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    const params=()=>new URL(page.url()).searchParams
    const travel=page.locator('#return1863')
    await page.goto(base+'?place=leister-house&day=2&moment=council&view=aerial')
    await travel.waitFor()
    assert.equal(params().get('moment'),'council')
    if(process.argv.includes('--capture'))await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/arrival-pinned.jpg')})
    const places=['oak-ridge','culps-hill','cemetery-ridge','leister-house','town-square','brian-farm','little-round-top']
    for(const site of [3,4,0,1,5,6,2]){
      await travel.waitFor()
      assert.equal(params().get('place'),places[site])
      assert.equal(params().get('view'),'aerial')
      assert.equal(await page.inputValue('#era'),'0')
      assert.equal(await page.inputValue('#place'),String(site))
      await travel.click()
      await page.waitForSelector('#reset[aria-pressed=true]')
      assert.equal(await page.inputValue('#era'),'100')
      assert.equal(params().get('place'),places[site])
      assert.equal(params().get('day'),'2')
      assert(!params().has('view'))
      if(site===3)assert.equal(await page.inputValue('#moment'),'council')
      await page.click('#flight')
      await page.locator('#dates button').first().click()
      await travel.waitFor()
      const next={3:4,4:0,0:1,1:5,5:6,6:2}[site]
      if(next!==undefined)await page.selectOption('#place',String(next))
    }
    await page.reload()
    await travel.waitFor()
    assert.equal(await page.inputValue('#place'),'2')
    await page.click('#view')
    assert(!params().has('view'))
    assert.deepEqual(errors,[])
    console.log('Pinned aerial arrival at all seven sites, council period, reload and release passed')
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
