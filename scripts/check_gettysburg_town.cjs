const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1200,height:860},reducedMotion:'reduce'})
    page.setDefaultTimeout(Number(process.env.ATLAS_TEST_TIMEOUT || 30000))
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto(base+'?place=town-square&day=2&detail=wills')
    await page.waitForSelector('#dates [aria-pressed=true]')
    if(process.argv.includes('--offline')){
      await page.evaluate(async()=>{
        await navigator.serviceWorker.register('../sw.js')
        await navigator.serviceWorker.ready
      })
      await page.context().setOffline(true)
      await page.reload()
    }
    await page.waitForFunction(()=>document.querySelector('#focus').value==='wills')
    for(const width of [1200,390]){
      await page.setViewportSize({width,height:width===390?844:860})
      const capture=async name=>{
        if(!process.argv.includes('--capture'))return
        await page.waitForTimeout(250)
        await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/town-'+name+'-'+width+'.jpg'),quality:93})
      }
      for(const opt of ['residents','wills','depot','platform','street','shops','blocks']){
        await page.selectOption('#focus',opt)
        assert.equal(new URL(page.url()).searchParams.get('detail'),opt)
        if(['depot','platform'].includes(opt)) assert.match(await page.innerText('#story'),/hospital/i)
        if(opt==='shops'){
          const wind=async seconds=>page.evaluate(async seconds=>{
            const {awningClock}=await import('./town.js')
            const {field}=await import('./scenery.js')
            const time=document.querySelector('#time')
            time.value=seconds
            time.dispatchEvent(new Event('input'))
            await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
            const glass=field.parent.getObjectByName('shopGlass')
            const cloth=field.parent.getObjectByName('awning')
            if(glass.castShadow || !cloth.castShadow || !cloth.count)throw Error('Shop shadow mismatch')
            return awningClock.value
          },seconds)
          for(const t of [0,3,6,0])assert.equal(await wind(t),t)

          const display=async value=>page.evaluate(async value=>{
            const {field}=await import('./scenery.js')
            const slider=document.querySelector('#era')
            slider.value=value
            slider.dispatchEvent(new Event('input'))
            await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
            const glass=field.parent.getObjectByName('shopGlass')
            const visible=[]
            glass.parent.traverseVisible(o=>visible.push(o.name))
            return [glass.count,glass.material.transparent,glass.material.depthWrite,
              glass.material.opacity,visible.includes('shopGlass'),visible.includes('planks')]
          },value)
          for(const n of [100,50,0,100]){
            assert.deepEqual(await display(n),[74,true,false,n/100,n>0,n>0])
          }
        }
        await capture(opt)
        if(opt==='platform'){
          await page.click('#walk')
          await page.waitForFunction(()=>new URL(location.href).searchParams.has('pose'))
          const [x,z]=new URL(page.url()).searchParams.get('pose').split(',').map(Number)
          const {town}=await import('../parent-pwa/battles/town.js')
          const {project}=await import('../parent-pwa/battles/terrain.js')
          const anchor=project(town.lat,town.lon)
          assert(Math.hypot(x-anchor.x-33,z-anchor.z+115)<.25,'Walk starts in the platform aisle')
          await capture('aisle')
          await page.click('#view')
        }
        assert.match(await page.innerText('#layer'),/Interpretation/)
      }
      await page.click('#survey')
      await page.waitForSelector('#townPlan[open]')
      await page.locator('#townPlan img').evaluate(img=>img.decode())
      assert.equal(await page.locator('#townPlan rect').count(),150)
      assert.equal(await page.locator('#townPlan .depot').count(),1)
      assert.equal(await page.locator('#townPlan .wills').count(),1)
      await page.click('#zoomLots')
      await capture('plan')
      await page.uncheck('#showLots')
      assert(await page.isHidden('#townPlan svg'))
      await page.check('#showLots')
      await page.click('#zoomLots')
      assert(await page.locator('#townPlan').evaluate(d=>d.scrollWidth<=d.clientWidth))
      await page.keyboard.press('Escape')
      await page.click('#view')
      await page.waitForFunction(()=>document.querySelector('#position').textContent.startsWith('39.83088° N'))
      assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
      const pos=await page.innerText('#position')
      await page.locator('#time').fill('6')
      await capture('ground')
      assert.equal(await page.innerText('#position'),pos)
      console.log(width,'town details and historical plan passed')
    }
    assert.deepEqual(errors,[])
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
