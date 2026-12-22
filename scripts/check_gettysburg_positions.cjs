const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({reducedMotion:'reduce'})
    const errors=[]
    page.setDefaultTimeout(90000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('requestfailed',r=>errors.push(r.url()))
    await page.goto('http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3')
    await page.waitForSelector('#moment:visible')
    await page.evaluate(async()=>{await navigator.serviceWorker.register('./offline.js');await navigator.serviceWorker.ready})
    await page.context().setOffline(true)
    await page.reload()
    const sheet=page.locator('#battlefield')
    const capture=async label=>{
      if(process.argv.includes('--capture'))await sheet.screenshot({path:'artifacts/gettysburg/positions-'+label+'.jpg',quality:94})
    }
    for(const width of [1200,390]){
      await page.setViewportSize({width,height:width===390?844:900})
      await page.click('#mapOpen')
      await page.click('#troopMap')
      await page.click('#mapEvents')
      for(const day of [1,2,3]){
        await page.click('#eventDates button:nth-child('+day+')')
        await page.waitForFunction(d=>document.querySelector('.mapSource').textContent.startsWith('July '+d+' '),day)
        const layer=page.locator('.mapFrame image[href="./positions-'+day+'.webp"]')
        await layer.evaluate(async node=>{
          const image=new Image()
          image.src=node.getAttribute('href')
          await image.decode()
          if(image.width!==3072 || image.height!==4096)throw Error('Missing map')
        })
        assert(await layer.isVisible())
        assert(await sheet.evaluate(s=>s.scrollWidth<=s.clientWidth))
        await capture(width+'-'+day)
      }
      const stop=page.getByRole('button',{name:'Cemetery Ridge',exact:true})
      await stop.focus()
      assert(await stop.evaluate(n=>n.offsetWidth>70))
      await page.click('#stopLabels')
      assert.equal(await page.getAttribute('#stopLabels','aria-pressed'),'true')
      await page.click('#stopLabels')
      await page.click('#mapEvents')
      await page.click('#chooseWalk')
      assert(await page.isHidden('#stopLabels'))
      await page.click('#mapCloser')
      await capture(width+'-detail')
      await page.click('.mapChoice button:last-child')
      assert(await page.isHidden('#troopKey'))
      await page.keyboard.press('Escape')
      console.log(width,'all three sheets, zoom and offline switching passed')
    }
    assert.deepEqual(errors,[])
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
