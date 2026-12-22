const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1110,height:800},reducedMotion:'reduce'})
    page.setDefaultTimeout(Number(process.env.ATLAS_TEST_TIMEOUT || 30000))
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const dates=page.locator('#dates')
    for(const [place,day,ids] of [
      ['oak-ridge',1,['morning','featured','evening']],
      ['town-square',1,['morning','featured','evening']],
      ['culps-hill',2,['morning','featured','evening']],
      ['culps-hill',3,['predawn','morning','featured']],
      ['leister-house',2,['featured','council']],
      ['cemetery-ridge',3,['morning','midday','featured','crossing','evening']]
    ]){
      await page.goto(base+'?place='+place+'&day='+day)
      await page.waitForSelector('#moment:visible')
      await page.evaluate(async()=>{
        const {field}=await import('./scenery.js')
        field.parent.onBeforeRender=(_,__,camera)=>{window.camera=[...camera.matrixWorld.elements,...camera.projectionMatrix.elements]}
      })
      await page.focus('canvas')
      await page.keyboard.press('ArrowRight')
      const stories=new Set()
      let original,modern
      for(const id of ids){
        await page.selectOption('#moment',id)
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
        const state=await page.evaluate(async()=>{
          const {field}=await import('./scenery.js')
          const sun=field.parent.children.find(c=>c.isDirectionalLight)
          return {beam:sun.intensity,tint:sun.color.toArray(),matrix:window.camera,light:sun.position.y-sun.target.position.y,
            options:[...document.querySelector('#focus').options].map(o=>o.value),
            story:document.querySelector('#story').textContent,
            logs:!!field.getObjectByName('timber') && document.querySelector('#place').value==='1',crowd:!!field.getObjectByName('Distant figures'),
            count:field.getObjectByName('tunic')?.count??0,mist:field.getObjectByName('Atmosphere')?.count??0}
        })
        original??=state.matrix
        assert.equal(original.length,32)
        assert.deepEqual(state.matrix,original)
        stories.add(state.story)
        assert.equal(state.light<0,id==='predawn' || id==='council')
        assert.equal(state.beam===0,state.light<=0)
        if(state.beam>0){
          const [red,green,blue]=state.tint
          assert(red>green && green>blue)
          if(id==='evening')assert(blue<.36 && state.beam<2.1)
          if(id==='midday')assert(blue>.7 && state.beam>2.4)
        }
        assert.equal(state.logs,place==='culps-hill' && (day===3 || id!=='morning'))
        assert.equal(state.options.includes('earth'),state.logs)
        assert.equal(state.crowd,place==='oak-ridge' && id==='featured' || place==='cemetery-ridge' && ['featured','crossing'].includes(id))
        assert.equal(state.options.includes('crowd'),place==='cemetery-ridge' && id==='featured')
        if(place==='town-square'){
          assert.equal(state.count,id==='featured'?18:0)
          assert.equal(state.options.includes('withdrawal'),id==='featured')
        }else assert.equal(state.options.includes('person'),state.count>0)
        if(state.crowd) assert.equal(state.count,place==='oak-ridge'?64:100)
        if(id==='midday') assert(state.mist>100)
        if(process.argv.includes('--capture')) await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/moments/'+place+'-'+day+'-'+id+'.jpg'),quality:93})
        await dates.getByText('2024').click()
        assert(await page.isHidden('#moment'))
        const photo=await page.locator('canvas').screenshot()
        modern??=photo
        assert(photo.equals(modern),'Aerial changed between periods')
        await dates.getByText('Jul '+day).click()
        assert.equal(await page.inputValue('#moment'),id)
        assert(!new URL(page.url()).searchParams.has('blend'),page.url())
        console.log(place,day,id,state.count,'figures',state.mist,'wisps')
      }
      assert.equal(stories.size,ids.length)
    }
    await page.setViewportSize({width:390,height:844})
    await page.reload()
    await page.waitForSelector('#moment:visible')
    assert.equal(await page.inputValue('#moment'),'evening')
    assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
    if(process.argv.includes('--capture')) await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/moments/mobile.jpg')})
    assert.deepEqual(errors,[])
  }finally{
    // Chrome helpers can retain the Playwright pipe after disconnection.
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>process.stderr.write(String(e.stack??e)+'\n',()=>process.exit(1)))
