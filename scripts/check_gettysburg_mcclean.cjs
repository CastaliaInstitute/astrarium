const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
  const {mcHouse,mcBarn,buildMcClean}=await import('../parent-pwa/battles/mcclean.js')
  const {buildings}=await import('../parent-pwa/battles/walk.js')
  const {blocked}=buildings(Array.from({length:5},(_,i)=>({x:i*1000,z:i*1000})))
  const parts=[]
  buildMcClean((...part)=>parts.push(part),()=>165)
  for(const [lot,w,d,u,v] of [[mcHouse,25,20,166,113],[mcBarn,40,55,123,199]]){
    // Measurements from the Oak Ridge crop at (581,30).
    assert(Math.abs(lot.x-(581+u-512)*.5015)<.2 && Math.abs(lot.z-(30+v-512)*.6506)<.2)
    assert.equal(lot.w,w*.3048)
    assert.equal(lot.d,d*.3048)
    assert(blocked(lot.x,lot.z))
    const c=Math.cos(lot.yaw),s=Math.sin(lot.yaw)
    for(const offset of [0,1]){
      const x=lot.w/2+offset,z=lot.d/2
      assert.equal(blocked(lot.x+x*c+z*s,lot.z-x*s+z*c),!offset)
    }
    assert(parts.filter(([,color,x,y,z])=>Math.hypot(x-lot.x,z-lot.z)<12).length>100)
  }
  assert(!blocked(-13,-21) && !blocked(15,-34))
  assert(Math.abs(Math.hypot(mcHouse.x-mcBarn.x,mcHouse.z-mcBarn.z)-60.96)<3)
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({reducedMotion:'reduce'})
    page.setDefaultTimeout(240000)
    const errors=[]
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto('http://127.0.0.1:8764/battles/?place=oak-ridge&day=1&detail=farm')
    await page.waitForFunction(()=>document.querySelector('#focus').value==='farm')
    for(const width of [1200,390]){
      await page.setViewportSize({width,height:820})
      for(const [detail,label] of [['farm','McClean house'],['redBarn','McClean barn']]){
        await page.selectOption('#focus',detail)
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
        assert.equal(await page.textContent('article h2'),label)
        assert.equal(new URL(page.url()).searchParams.get('detail'),detail)
        if(process.argv.includes('--capture'))await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/mcclean-'+detail+'-'+width+'.jpg'),quality:94})
        console.log(width,label,await page.textContent('#position'))
      }
    }
    await page.reload()
    await page.waitForFunction(()=>document.querySelector('#focus').value==='redBarn')
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
