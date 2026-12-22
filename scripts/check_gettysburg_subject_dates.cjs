const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1050,height:830},reducedMotion:'reduce'})
    page.setDefaultTimeout(120000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
    const base=process.argv.find(v=>v.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    const query=()=>new URL(page.url()).searchParams
    await page.route(base+'field.js',async route=>{
      const response=await route.fetch()
      await route.fulfill({response,body:(await response.text()).replace(
        'const camera=new T.PerspectiveCamera','const camera=window.testCamera=new T.PerspectiveCamera')})
    })
    const watch=()=>page.waitForFunction(()=>window.testCamera && document.querySelector('#focus').value!=='')
    const view=()=>page.evaluate(async()=>{
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      const camera=window.testCamera
      return [...camera.position.toArray(),...camera.quaternion.toArray(),camera.zoom]
    })
    const compare=(from,to,trench=false)=>{
      assert(from && to)
      from.forEach((x,i)=>{
        if(trench && i===1)return
        assert(Math.abs(x-to[i])<.0001,'Camera component '+i+' moved from '+x+' to '+to[i])
      })
    }
    for(const [place,day,period,detail] of [
      ['culps-hill',3,'morning','trench'],['oak-ridge',1,'featured','wagon'],
      ['cemetery-ridge',3,'midday','carriage'],['cemetery-ridge',3,'featured','passage']
    ]){
      if(detail==='wagon')await page.setViewportSize({width:390,height:844})
      await page.goto(base+'?place='+place+'&day='+day+'&moment='+period+'&detail='+detail+'&at=5')
      await watch()
      await page.waitForFunction(d=>document.querySelector('#focus').value===d,detail)
      if(detail==='trench'){
        await page.fill('#station','4')
        await page.click('#across')
        await page.click('#rise')
      }
      await page.fill('#time','7')
      const next=await view()
      await page.fill('#time','6')
      const original=await view()
      await page.click('#dates button:first-child')
      const modern=await view()
      assert.equal(query().get('detail'),detail)
      assert.equal(query().get('blend'),'0')
      assert.equal(query().get('at'),'6')
      compare(original,modern,detail==='trench')
      if(detail==='trench')assert(modern[1]-original[1]>.25)
      await page.fill('#era','47')
      const mid=await view()
      compare(original,mid,detail==='trench')
      assert.equal(query().get('blend'),'47')
      await page.reload()
      await watch()
      await page.waitForFunction(()=>document.querySelector('#era').value==='47')
      compare(mid,await view())
      await page.locator('#dates button').nth(day).click()
      compare(original,await view())
      assert.equal(await page.inputValue('#time'),'6')
      assert.equal(await page.inputValue('#focus'),detail)
      if(detail==='trench')assert.equal(query().get('station'),'gap4,1,1')
      if(['passage','wagon'].includes(detail)){
        await page.click('#run')
        await page.waitForFunction(()=>document.querySelector('#time').valueAsNumber>6.3)
        await page.fill('#time','7')
        const resumed=await view()
        compare(next,resumed)
        assert(Math.hypot(...resumed.slice(0,3).map((x,i)=>x-original[i]))>.1)
      }
      console.log(detail,'paused and restored')
    }
    assert.deepEqual(errors,[])
  }finally{
    await Promise.all(browser.contexts().map(c=>c.close()))
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
