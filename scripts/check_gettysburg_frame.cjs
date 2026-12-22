const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1000,height:800},reducedMotion:'reduce'})
    page.setDefaultTimeout(180000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const base=process.argv.find(v=>v.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    const params=()=>new URL(page.url()).searchParams
    const scrub=t=>page.locator('#time').evaluate((el,t)=>{
      el.value=t
      el.dispatchEvent(new Event('input'))
    },t)
    const sample=()=>page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      const group=field.getObjectByName('Distant figures')
      return [group.instanceMatrix,...['leftPose','rightPose','gesture','bearing','posture'].map(k=>group.geometry.attributes[k])].map(a=>{
        let hash=0
        for(const n of new Uint32Array(a.array.buffer))hash=Math.imul(hash^n,16777619)
        return hash
      })
    })
    await page.goto(base+'?place=cemetery-ridge&day=3&detail=crowd')
    await page.waitForFunction(()=>document.querySelector('#focus').value==='crowd')
    await page.focus('canvas')
    await page.keyboard.press('ArrowLeft')
    await scrub(4.25)
    assert.equal(params().get('at'),'4.25')
    const orbit=params().get('orbit')
    assert(orbit)
    const frame=await sample()
    await page.emulateMedia({reducedMotion:'no-preference'})
    await page.reload()
    await page.waitForFunction(()=>document.querySelector('#time').value==='4.25')
    assert.equal(await page.textContent('#run'),'Play')
    assert.equal(params().get('orbit'),orbit)
    assert.deepEqual(await sample(),frame)
    await page.click('#run')
    assert(!params().has('at'))
    await page.waitForFunction(()=>document.querySelector('#time').valueAsNumber>4.3)
    await page.click('#run')
    assert(Number(params().get('at'))>4.25)
    await scrub(12)
    assert.equal(await page.textContent('#run'),'Replay')
    await page.locator('#dates').getByText('Jul 2').click()
    assert(!params().has('at'))
    assert.deepEqual(errors,[])
    console.log('Paused pose and orbit reload, resume, pause, end and date change passed')
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
