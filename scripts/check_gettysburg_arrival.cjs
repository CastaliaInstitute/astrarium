const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1060,height:820}})
  page.setDefaultTimeout(Number(process.env.ATLAS_TEST_TIMEOUT || 30000))
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
  const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
  await page.goto(base+'?arrival=atlas')
  await page.waitForSelector('#return1863')
  const snap=async name=>{
    if(process.argv.includes('--capture'))await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/arrival-'+name+'.jpg'),quality:92})
  }
  const clearTarget=async()=>{
    const ring=await page.locator('#landing').boundingBox()
    const action=await page.locator('#return1863').boundingBox()
    assert(ring && action && ring.y+ring.height<action.y)
    assert.equal(await page.textContent('#landing span'),await page.textContent('main h2'))
  }
  await clearTarget()
  await snap('modern')
  await page.evaluate(async()=>{
    const {field}=await import('./scenery.js')
    const dem=new Uint16Array(await(await fetch('./elevation.u16')).arrayBuffer())
    function ground(x,z){
      const u=(x/6847.2+.5)*768,v=(z/8882.4+.5)*768
      const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=769*j+i
      return (a+b<=1?dem[k]*(1-a-b)+dem[k+1]*a+dem[k+769]*b:
        dem[k+770]*(a+b-1)+dem[k+1]*(1-b)+dem[k+769]*(1-a))/10
    }
    window.samples=[]
    field.parent.onBeforeRender=(_,__,camera)=>{
      const era=document.querySelector('#era').valueAsNumber
      const ring=document.querySelector('#landing')
      const {x,y,z}=camera.position
      const time=document.querySelector('#time')
      window.samples.push({era,altitude:y-ground(x,z),clock:time.valueAsNumber,enabled:!time.disabled,marker:ring.hidden?null:[ring.style.left,ring.style.top],position:[...camera.matrixWorld.elements],layer:document.querySelector('#layer').textContent})
    }
  })
  await page.click('#return1863')
  await page.waitForFunction(()=>document.querySelector('#era').valueAsNumber>5)
  await snap('blend')
  await page.waitForFunction(()=>window.samples.at(-1).era===100 && window.samples.at(-1).enabled && window.samples.at(-1).clock>.25)
  await page.waitForTimeout(500)
  await snap('historical')
  const inspect=async()=>{
    const data=await page.evaluate(()=>samples.splice(0))
    const mid=data.filter(d=>d.era>0 && d.era<100)
    console.log(data.length,'frames,',mid.length,'aligned frames')
    assert(mid.length>=2)
    assert(mid[0].marker)
    for(const sample of mid)assert.deepEqual(sample.marker,mid[0].marker)
    assert(mid.every(d=>d.position.every((v,i)=>Math.abs(v-mid[0].position[i])<.0001)))
    assert(!data.some(d=>d.layer.includes('Warren')))
    return data
  }
  const down=await inspect()
  assert(await page.isHidden('#landing'))
  const first=down.findIndex(d=>d.enabled)
  assert(first>0 && down.slice(0,first+1).every(d=>d.clock===0))
  assert(down.at(-1).altitude>1.6 && down.at(-1).altitude<5)
  console.log('Arrival height above local terrain',down.at(-1).altitude)
  await page.locator('#time').fill('12')
  await page.click('#dates button:first-child')
  await page.waitForSelector('#return1863')
  const up=await inspect()
  assert(up.at(-1).altitude>1400)
  await page.click('#return1863')
  await page.waitForFunction(()=>samples.at(-1)?.enabled && samples.at(-1).clock>.25)
  const replay=await inspect()
  assert.equal(replay.find(d=>d.enabled).clock,0)
  assert(!new URL(page.url()).searchParams.has('at'))
  await page.click('#dates button:first-child')
  await page.waitForSelector('#return1863')
  await page.click('#dates button:nth-child(2)')
  await page.waitForFunction(()=>document.querySelector('#era').valueAsNumber>2)
  await page.click('#view')
  await page.waitForTimeout(500)
  assert.equal(await page.inputValue('#era'),'100')
  const before=await page.evaluate(()=>samples.at(-1).position)
  await page.waitForTimeout(2300)
  assert.deepEqual(await page.evaluate(()=>samples.at(-1).position),before)
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.setViewportSize({width:360,height:795})
  await page.click('#dates button:first-child')
  await page.waitForSelector('#return1863')
  await clearTarget()
  await snap('mobile')
  await page.click('#return1863')
  assert.equal(await page.inputValue('#era'),'100')
  assert.deepEqual(errors,[])
  console.log('Arrival, reverse, interruption and reduced motion passed')
 }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
