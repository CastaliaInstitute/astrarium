const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({reducedMotion:'reduce'})
    const errors=[]
    page.setDefaultTimeout(90000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const capture=async name=>{
      if(process.argv.includes('--capture'))await page.screenshot({path:'artifacts/gettysburg/copse-'+name+'.jpg',quality:95})
    }
    for(const [width,day] of [[1160,3],[390,1],[900,2]]){
      await page.setViewportSize({width,height:860})
      await page.goto(base+'?place=cemetery-ridge&day='+day+'&detail=copse')
      await page.waitForFunction(()=>document.querySelector('#focus').value==='copse')
      assert.match(await page.innerText('#story'),/granite/i)
      const stats=await page.evaluate(async()=>{
        const {field}=await import('./scenery.js')
        const {copse}=await import('./parcels.js')
        const {buildings}=await import('./walk.js')
        const {blocked}=buildings(Array.from({length:7},(_,i)=>({x:i*1000,z:0})))
        const vegetation=field.parent.getObjectByName('Vegetation 3')
        const count=name=>vegetation.children.filter(m=>m.name.startsWith(name)).reduce((n,m)=>n+m.count,0)
        const hits=[...copse.trees,...copse.ledges].filter(([x,z])=>blocked(2000+z,-x))
        return {hits:hits.length,rocks:count('fieldstone'),shrubs:count('sapling'),leaves:count('litter')}
      })
      console.log(width,stats)
      assert(stats.hits===15 && stats.rocks===8 && stats.shrubs>50 && stats.leaves>1000)
      await capture('view-'+width)
      if(day===3){
        await page.selectOption('#moment','midday')
        assert.equal(await page.inputValue('#focus'),'copse')
      }
      await page.click('#plan')
      await page.click('#splitEras')
      await page.waitForSelector('#eraTitle:visible')
      assert.equal(await page.innerText('#eraTitle'),'Copse of Trees · July '+day)
      const [x,z]=new URL(page.url()).searchParams.get('pin').split(',').map(Number)
      assert(Math.hypot(x-348.5476,z-828.21)<.01)
      const images=await page.evaluate(async()=>Promise.all(['todayPlan','pastPlan'].map(async id=>{
        const img=document.getElementById(id)
        await img.decode()
        return [img.naturalWidth,img.naturalHeight,img.src.length]
      })))
      assert.deepEqual(images[0].slice(0,2),images[1].slice(0,2))
      assert.notEqual(images[0][2],images[1][2])
      await capture('compare-'+width)
      await page.keyboard.press('Escape')
      await page.click('#walk')
      await page.waitForSelector('#walk[aria-pressed=true]')
      await page.waitForFunction(()=>new URL(location.href).searchParams.has('pose'))
      const [a,b]=new URL(page.url()).searchParams.get('pose').split(',').map(Number)
      assert(Math.hypot(x-a,z-b)<2)
      await capture('walk-'+width)
    }
    assert.deepEqual(errors,[])
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
