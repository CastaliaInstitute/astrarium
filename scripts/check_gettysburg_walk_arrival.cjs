const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const p=await browser.newPage({viewport:{width:390,height:844},
      geolocation:{latitude:39.813,longitude:-77.23636,accuracy:7},permissions:['geolocation']})
    p.setDefaultTimeout(Number(process.env.ATLAS_TEST_TIMEOUT||90000))
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    await p.goto(base+'?arrival=atlas')
    await p.waitForSelector('#return1863')
    const choose=async()=>{
      await p.click('#mapOpen')
      await p.click('#chooseWalk')
      await p.waitForSelector('#walkPlace')
    }
    await choose()
    await p.click('#locateMe')
    await p.waitForFunction(()=>document.querySelector('#fixStatus').textContent.includes('Cemetery Ridge'))
    await p.click('#troopMap')
    for(const value of ['2/featured','3/midday']){
      await p.selectOption('#walkMoment',value)
      assert.match(await p.textContent('.mapSource'),new RegExp('July '+value[0]))
    }
    await p.focus('.mapFrame')
    await p.keyboard.press('q')
    await p.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      window.samples=[]
      field.parent.onBeforeRender=(_,__,camera)=>{
        const time=document.querySelector('#time')
        samples.push({era:document.querySelector('#era').valueAsNumber,clock:time.valueAsNumber,
          enabled:!time.disabled,m:camera.matrixWorld.elements.slice(),url:location.href})
      }
    })
    await p.click('#descendHere')
    await p.waitForFunction(()=>samples.some(s=>s.era===100 && s.enabled && s.clock>.12))
    await p.click('#run')
    const frames=await p.evaluate(()=>samples)
    const aligned=frames.filter(s=>s.era>0 && s.era<100)
    assert(aligned.length>=2)
    for(const s of aligned){
      assert.deepEqual(s.m,aligned[0].m)
      assert.equal(s.clock,0)
    }
    const last=frames.at(-1).m
    assert(frames.some(s=>s.era===0 && s.m[13]-last[13]>350))
    assert(Math.abs(last[12]-311.5476)<.001 && Math.abs(last[14]-777.21)<.001)
    assert(Math.abs(Math.atan2(last[8],last[10])-Math.PI/12)<.001)
    for(const s of frames)assert.doesNotMatch(s.url,/[?&](pose|orbit|pin|view|blend)=/)
    assert.equal(await p.inputValue('#moment'),'midday')
    await choose()
    await p.click('#descendHere')
    await p.waitForSelector('#landing')
    assert(await p.locator('#landing').evaluate(el=>Number(getComputedStyle(el).opacity)>.9))
    await p.click('#mapOpen')
    assert(await p.isHidden('#landing'))
    assert.equal(await p.inputValue('#era'),'100')
    await p.emulateMedia({reducedMotion:'reduce'})
    await p.goto(base+'?arrival=atlas')
    await p.waitForSelector('#return1863')
    await choose()
    await p.focus('.mapFrame')
    await p.keyboard.press('ArrowDown')
    await p.selectOption('#walkMoment','3/crossing')
    await p.click('#descendHere')
    await p.waitForSelector('#walk[aria-pressed=true]')
    assert(await p.isHidden('#landing'))
    assert.equal(Number(await p.inputValue('#time')),0)
    const pose=new URL(p.url()).searchParams.get('pose')
    assert(pose)
    await p.reload()
    await p.waitForSelector('#walk[aria-pressed=true]')
    assert.equal(new URL(p.url()).searchParams.get('pose'),pose)
    assert.equal(await p.inputValue('#moment'),'crossing')
    assert.deepEqual(errors,[])
    console.log('Private arrival, aligned dissolve, heading, interruption, reduced motion and manual reload passed')
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
