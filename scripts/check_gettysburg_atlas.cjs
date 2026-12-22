const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/'
;(async()=>{
  const {battlefieldStops,battlefieldModels,marchVisits,angle}=await import('../parent-pwa/battles/atlas.js')
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1300,height:850},reducedMotion:'reduce'})
    page.setDefaultTimeout(90000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    // The standalone static server has no multiplayer backend.
    await page.route('**/api/**',r=>r.fulfill({status:200,json:{}}))
    const search=page.locator('#atlasQuery')
    const results=page.locator('#atlasHits button')
    const open=async()=>{
      await page.goto(base+'saucer-world.html?camera=reality&atlas=Gettysberg',{waitUntil:'domcontentloaded'})
      await results.first().waitFor()
      assert.equal(await results.first().textContent(),'Military Battles · Gettysburg')
      assert.equal(await results.count(),23)
    }
    await open()
    const course=await page.evaluate(async()=>{
      const {findNamedDestination,resolveCourse}=await import('./saucer-destinations.js?v=445')
      const names=['Gettysberg','Gettysburg','Battle of Gettysburg']
      const normalize=name=>name.toLowerCase()
      return {ids:names.map(name=>findNamedDestination(normalize(name),normalize)?.id),
        target:await resolveCourse(new URLSearchParams('course=earth&destination=gettysburg'))}
    })
    assert.deepEqual(course.ids,['gettysburg','gettysburg','gettysburg'])
    assert.deepEqual([course.target.latitude,course.target.longitude],[angle.lat,angle.lon])
    for(const q of ['Gettysburg','Battle of Gettysburg','Gettysberg','Military Battles','American Civil War']){
      await search.fill(q)
      assert.equal(await results.first().textContent(),'Military Battles · Gettysburg')
    }
    await search.fill('')
    assert(await results.filter({hasText:'Gettysburg'}).isVisible())
    await search.fill('Gettysberg')
    if(process.argv.includes('--capture'))await page.screenshot({path:'artifacts/gettysburg/atlas-search.jpg'})
    await search.press('Enter')
    await page.waitForSelector('#return1863:visible')
    assert.equal(new URL(page.url()).searchParams.get('arrival'),'nautilus')
    assert.match(await page.innerText('#return1863'),/July 3/)
    const terms=['Oak Ridge','Culps Hill',"Pickett's Charge",'Lydia Leister','Town Square','Brian Farm','Little Round Top']
    for(const [index,{slug,day}] of battlefieldStops.entries()){
      if(index===6)await page.setViewportSize({width:390,height:844})
      await open()
      await search.fill(terms[index])
      await results.first().waitFor()
      if(index===6 && process.argv.includes('--capture'))await page.screenshot({path:'artifacts/gettysburg/atlas-search-mobile.jpg'})
      await results.first().click()
      await page.waitForSelector('#return1863:visible')
      const url=new URL(page.url())
      assert.equal(url.searchParams.get('place'),slug)
      assert.equal(url.searchParams.get('view'),'aerial')
      assert.equal(await page.inputValue('#era'),'0')
      assert.match(await page.innerText('#return1863'),new RegExp('July '+day+', 1863'))
      await page.click('#return1863')
      await page.waitForFunction(()=>document.querySelector('#era').value==='100')
      assert.equal(await page.inputValue('#place'),String(index))
      assert.equal(new URL(page.url()).searchParams.get('day'),String(day))
      console.log(terms[index],slug,day)
    }
    await open()
    for(const [id,name,terms] of battlefieldModels){
      await search.fill('Gettysburg '+terms.split(' ')[0])
      assert.equal(await results.filter({hasText:'Gettysburg 3D · '+name}).count(),1,id)
    }
    await search.fill('Gettysberg trenches')
    await results.first().click()
    await page.waitForSelector('#studio canvas')
    assert.equal(await page.innerText('#modelTitle'),'Culp’s Hill earthworks')
    await open()
    await search.fill('Emmitsburg Road')
    await search.press('Enter')
    await page.waitForFunction(()=>document.querySelector('#focus')?.value==='road')
    assert.equal(await page.inputValue('#moment'),'fences')
    assert.equal(await page.inputValue('#time'),'5')
    assert.equal(await page.innerText('.chapter h2'),'Emmitsburg Road')
    await open()
    for(const {title,figure,at,view} of marchVisits){
      await search.fill(title)
      await search.press('Enter')
      await page.waitForSelector(view==='ranks'?'#backToRoad:visible':'#lineView:visible')
      const q=new URL(page.url()).searchParams
      assert.equal(q.get('figure'),String(figure))
      assert.equal(q.has('line'),view==='line')
      assert.equal(q.has('ranks'),view==='ranks')
      assert.equal(await page.inputValue('#time'),String(at))
      console.log(title,figure,at)
      await open()
    }
    await search.fill('wall advance')
    await search.press('Enter')
    await page.waitForFunction(()=>document.querySelector('#focus')?.value==='passage')
    assert.equal(await page.getAttribute('#time','max'),'24')
    assert.equal(await page.inputValue('#time'),'0')
    await page.goto(base+'saucer-world.html?camera=reality&atlas=battles',{waitUntil:'domcontentloaded'})
    const marker=page.locator('#skyLabels .battle')
    await marker.waitFor()
    assert(await page.isChecked('#layer-battle'))
    await page.click('#dockLayers')
    await page.uncheck('#layer-battle')
    await marker.waitFor({state:'hidden'})
    await page.click('#battleCenter')
    await marker.waitFor()
    const pin=await marker.boundingBox()
    assert(Math.abs(pin.x+pin.width/2-195)<3 && Math.abs(pin.y+pin.height/2-422)<3)
    if(process.argv.includes('--capture'))await page.screenshot({path:'artifacts/gettysburg/atlas-battle-pin.jpg'})
    await marker.click()
    await page.waitForSelector('#return1863:visible')
    assert.equal(new URL(page.url()).searchParams.get('arrival'),'nautilus')
    assert.deepEqual(errors,[])
    console.log('Atlas search, course and seven arrivals passed')
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
