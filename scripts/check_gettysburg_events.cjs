const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1160,height:910},reducedMotion:'reduce'})
    page.setDefaultTimeout(240000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    await page.goto(base+'?place=culps-hill&day=3&moment=predawn&view=aerial')
    await page.waitForSelector('#return1863')
    const initial=page.url()
    const {chronology,moments}=await import('../parent-pwa/battles/chronology.js')
    for(const width of [1160,390]){
      await page.setViewportSize({width,height:width===390?844:910})
      await page.click('#mapOpen')
      await page.click('#mapEvents')
      assert.equal(await page.inputValue('#eventPeriod'),'predawn')
      let total=0
      for(let i=0;i<7;i++){
        await page.click('.stopPin[data-site="'+i+'"]')
        for(let day=1;day<=3;day++){
          await page.locator('#eventDates button').nth(day-1).click()
          const options=moments[i+'-'+day]
          if(options){
            for(const m of options){
              await page.selectOption('#eventPeriod',m.id)
              assert.equal(await page.textContent('#eventAccount'),m.story)
              total++
            }
          }else{
            assert(await page.isHidden('#eventPeriod'))
            assert.equal(await page.textContent('#eventAccount'),chronology[i][day-1])
            total++
          }
        }
      }
      assert.equal(total,45)
      assert.equal(page.url(),initial)
      await page.click('.stopPin[data-site="3"]')
      await page.locator('#eventDates button').nth(1).click()
      await page.selectOption('#eventPeriod','council')
      assert(await page.locator('#battlefield').evaluate(el=>el.scrollWidth<=el.clientWidth))
      if(process.argv.includes('--capture'))await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/events-'+width+'.jpg'),quality:93})
      if(width===1160){
        await page.keyboard.press('Escape')
        assert.equal(page.url(),initial)
        assert(await page.isVisible('#return1863'))
      }
      console.log(width,total,'map accounts passed')
    }
    await page.click('#eventVisit')
    assert.equal(await page.inputValue('#place'),'3')
    assert.equal(await page.inputValue('#moment'),'council')
    assert.equal(await page.inputValue('#era'),'100')
    assert.equal(new URL(page.url()).searchParams.get('day'),'2')
    const orbit=()=>new URL(page.url()).searchParams.get('orbit')?.split(',').map(Number)
    assert.equal(orbit()[4],16)
    assert.match(await page.textContent('#story'),/generals/)
    for(const [site,day,id,distance] of [[4,1,'featured',15],[1,2,'featured',5.2],[2,3,'featured',17],[2,3,'fences',13],[5,3,null,14]]){
      await page.click('#mapOpen')
      await page.click('#mapEvents')
      await page.click('.stopPin[data-site="'+site+'"]')
      await page.locator('#eventDates button').nth(day-1).click()
      if(id)await page.selectOption('#eventPeriod',id)
      const text=await page.textContent('#eventAccount')
      await page.click('#eventVisit')
      assert.equal(await page.textContent('#story'),text)
      assert.equal(orbit()[4],distance)
      if(process.argv.includes('--capture'))await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/event-arrival-'+site+'.jpg'),quality:93})
    }
    await page.emulateMedia({reducedMotion:'no-preference'})
    await page.goto(base+'?place=oak-ridge&day=1&view=aerial')
    await page.waitForSelector('#return1863')
    await page.click('#mapOpen')
    await page.click('#mapEvents')
    await page.click('.stopPin[data-site="4"]')
    await page.selectOption('#eventPeriod','featured')
    await page.click('#eventVisit')
    await page.waitForFunction(()=>{const n=document.querySelector('#era').valueAsNumber;return n>0 && n<100})
    await page.waitForFunction(()=>document.querySelector('#era').value==='100' && document.querySelector('#landing').hidden)
    assert.equal(orbit()[4],15)
    assert.equal(await page.inputValue('#place'),'4')
    const destination=orbit()
    const text=await page.textContent('#story')
    await page.reload()
    await page.waitForFunction(()=>document.querySelector('#place').value==='4' && document.querySelector('#moment').value==='featured')
    assert.deepEqual(orbit(),destination)
    assert.equal(await page.textContent('#story'),text)
    assert.equal(await page.inputValue('#era'),'100')
    assert.deepEqual(errors,[])
    console.log('Map visit from aerial to council passed')
  }finally{
    await Promise.all(browser.contexts().map(context=>context.close()))
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
