const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
  const {scenes}=await import('../parent-pwa/battles/scenes.js')
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({reducedMotion:'reduce'})
    page.setDefaultTimeout(120000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    await page.goto(base+'?arrival=atlas')
    await page.waitForSelector('#return1863')
    const open=()=>page.click('#browseScenes')
    const cards=page.locator('.sceneGrid button:visible')
    for(const width of [1200,740,390,320]){
      await page.setViewportSize({width,height:width===740?340:width===320?690:850})
      assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
      await open()
      assert.equal(await cards.count(),36)
      assert(await page.evaluate(()=>{
        const grid=document.querySelector('.sceneGrid')
        const n=getComputedStyle(grid).gridTemplateColumns.split(' ').length
        const images=Array.from(grid.querySelectorAll('.sceneImage'),node=>node.getBoundingClientRect())
        return images.every((box,i)=>box.width>90 && box.height>50 &&
          Math.abs(box.top-images[i-i%n].top)<1)
      }),'Uneven or collapsed thumbnails')
      assert(await page.evaluate(()=>document.querySelector('#scenes').scrollWidth<=document.querySelector('#scenes').clientWidth))
      if(process.argv.includes('--capture'))await page.screenshot({path:'artifacts/gettysburg/scenes-'+width+'.jpg',quality:92})
      await page.keyboard.press('Escape')
      assert(await page.isVisible('#return1863'))
    }
    await open()
    const place=page.locator('#scenePlace')
    assert.equal(await place.locator('option').count(),10)
    await place.selectOption({label:'Seminary Ridge'})
    assert.equal(await cards.count(),2)
    assert.deepEqual(await cards.locator('strong').allTextContents(),['Confederate gun line','Behind the guns'])
    await place.selectOption({label:'Emmitsburg Road'})
    assert.equal(await page.innerText('#sceneCount'),'3 scenes')
    assert.deepEqual(await cards.locator('strong').allTextContents(),['Through the fence gaps','Across Emmitsburg Road','March to Cemetery Ridge'])
    await page.locator('#scenes nav button').nth(3).click()
    assert.equal(await place.inputValue(),'')
    assert.equal(await page.innerText('#sceneCount'),'22 scenes')
    await place.selectOption({label:'Cemetery Ridge'})
    assert.equal(await cards.count(),14)
    if(process.argv.includes('--capture'))await page.screenshot({path:'artifacts/gettysburg/scene-filter.jpg'})
    await page.keyboard.press('Escape')
    for(const [i,[day,site,period,detail,t,title,perspective]] of scenes.entries()){
      await open()
      await page.locator('#scenes nav button').nth(day).click()
      assert.equal(await cards.count(),day===3?22:7)
      await cards.filter({hasText:title}).click()
      assert.equal(await page.inputValue('#place'),String(site))
      assert.equal(await page.inputValue('#moment'),period)
      assert.equal(await page.inputValue('#focus'),detail)
      assert.equal(await page.inputValue('#time'),String(t))
      assert.equal(await page.textContent('#run'),'Play')
      assert.equal(new URL(page.url()).searchParams.get('detail'),detail)
      if(detail==='passage')assert.equal(await page.getAttribute('#time','max'),'24')
      if(title==='Over the breastworks'){
        assert.equal(await page.innerText('#rise'),'Crouch')
        assert.equal(new URL(page.url()).searchParams.get('station'),'gap4,1,1')
      }
      if(perspective?.figure!==undefined){
        const q=new URL(page.url()).searchParams
        assert.equal(q.get('figure'),String(perspective.figure))
        assert.equal(q.get('march'),'1')
        assert.equal(q.has('line'),perspective.view==='line')
        assert.equal(q.has('ranks'),perspective.view==='ranks')
        assert.equal(q.has('eyes'),perspective.view!=='ranks')
      }else if(title==='At eye level'){
        await page.waitForSelector('#rankEye[aria-pressed=true]')
        assert(new URL(page.url()).searchParams.has('eyes'))
      }else if(detail==='formations')await page.waitForSelector('#formationArrows:visible')
      console.log(i,title)
    }
    await page.reload()
    await page.waitForSelector('#moment:visible')
    assert.equal(await page.inputValue('#focus'),'crossing')
    assert.equal(await page.inputValue('#time'),'9.55')
    await page.goto(base+'?chapter=oak-ridge&at=7')
    await page.waitForSelector('#journey:visible')
    await open()
    await cards.last().click()
    await page.click('#backStory')
    assert.equal(new URL(page.url()).searchParams.get('chapter'),'oak-ridge')
    assert.equal(await page.inputValue('#time'),'7')
    assert.deepEqual(errors,[])
    console.log('Scene browser, date filters, deep links and story return passed')
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
