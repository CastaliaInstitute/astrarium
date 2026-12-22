const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1120,height:840},reducedMotion:'reduce'})
    page.setDefaultTimeout(240000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    await page.goto(base+'?place=cemetery-ridge&day=3&detail=descent&at=0')
    await page.waitForFunction(()=>document.querySelector('#focus').value==='descent')
    await page.evaluate(async()=>{
      const {field,crowdPoint}=await import('./scenery.js')
      const T=await import('../vendor/three.module.js')
      const scene=field.parent,original=scene.onAfterRender
      window.stopMonitor=()=>{scene.onAfterRender=original}
      scene.onAfterRender=function(r,s,c){
        original.apply(this,arguments)
        const [a,b]=crowdPoint()
        const target=new T.Vector3(a,0,b).applyMatrix4(field.matrixWorld)
        window.metrics={range:Math.hypot(target.x-c.position.x,target.z-c.position.z),camera:c.position.toArray()}
      }
    })
    const seek=async t=>page.evaluate(async t=>{
      const slider=document.querySelector('#time')
      slider.value=t
      slider.dispatchEvent(new Event('input'))
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      return window.metrics
    },t)
    for(const width of [1120,390]){
      await page.setViewportSize({width,height:840})
      let previous=100
      const frames=[]
      for(const t of [0,3,6,9,12]){
        const m=await seek(t)
        console.log(width,t,m.range)
        assert(m.range<previous)
        previous=m.range
        if(process.argv.includes('--capture'))await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/descent-'+width+'-'+t+'.jpg'),quality:94})
        frames.push(m)
      }
      assert(frames[0].range>40 && previous<4)
      assert.deepEqual(await seek(6),frames[2])
      assert(!new URL(page.url()).searchParams.has('orbit'))
      assert.equal(new URL(page.url()).searchParams.get('at'),'6')
    }
    await page.mouse.move(180,220)
    await page.mouse.wheel(0,-200)
    await page.waitForFunction(()=>new URL(location.href).searchParams.has('orbit'))
    const manual=await seek(4)
    const later=await seek(9)
    assert.deepEqual(later.camera,manual.camera)
    assert(Math.abs(later.range-manual.range)>1)
    await page.selectOption('#focus','crowd')
    await page.selectOption('#focus','descent')
    assert.equal(await page.inputValue('#time'),'0')
    assert.equal(await page.textContent('#run'),'Play')
    assert((await seek(0)).range>40)
    await page.click('#run')
    await page.waitForFunction(()=>document.querySelector('#run').textContent==='Replay')
    assert((await page.evaluate(()=>window.metrics.range))<4)
    await page.evaluate(()=>window.stopMonitor())
    await page.selectOption('#moment','evening')
    assert.equal(await page.locator('#focus option[value=descent]').count(),0)
    await page.emulateMedia({reducedMotion:'no-preference'})
    await page.goto(base+'?chapter=across-fields')
    await page.waitForSelector('#journey:visible')
    await page.evaluate(async()=>{
      const {field,crowdPoint}=await import('./scenery.js')
      const T=await import('../vendor/three.module.js')
      const scene=field.parent,original=scene.onAfterRender
      window.ranges=[]
      scene.onAfterRender=function(r,s,c){
        original.apply(this,arguments)
        if(document.querySelector('#chapters').selectedIndex!==19){
          scene.onAfterRender=original
          return
        }
        const [a,b]=crowdPoint()
        const p=new T.Vector3(a,0,b).applyMatrix4(field.matrixWorld)
        window.ranges.push(Math.hypot(p.x-c.position.x,p.z-c.position.z))
      }
    })
    await page.click('#tour')
    await page.waitForFunction(()=>document.querySelector('#chapters').selectedIndex===20)
    const ranges=await page.evaluate(()=>window.ranges)
    console.log('Tour descent',ranges.length,ranges[0],ranges.at(-1))
    assert(ranges.length>10 && ranges[0]>40 && ranges.at(-1)<4)
    assert.deepEqual(errors,[])
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
