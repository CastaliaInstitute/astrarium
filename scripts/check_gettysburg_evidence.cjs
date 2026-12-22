const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
  const {chapters,evidenceNotes,evidenceTopic}=await import('../parent-pwa/battles/chronology.js')
  const {scenes}=await import('../parent-pwa/battles/scenes.js')
  const expected='farm farm oak brian residents farm hill town leister hill summit hill leister hill hill overview guns hill road charge angle line cross brian residents overview'.split(' ')
  const topics=rows=>rows.map(([day,site,id,detail,,,perspective])=>evidenceTopic(site,day,id,perspective?.view==='line'?'defenders':detail,'field'))
  assert.deepEqual(topics(chapters),expected)
  assert.deepEqual(topics(scenes),'farm farm oak oak oak residents residents hill hill summit summit summit hill leister hill hill brian west limber guns team team road road road road road line charge charge colors line charge cross cross cross'.split(' '))
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:320,height:690},reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.setDefaultTimeout(90000)
    const base=process.argv.find(v=>v.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    const check=async key=>{
      await page.click('#notes')
      assert.equal(await page.innerText('#evidenceTopic'),evidenceNotes[key][0])
      assert.equal(await page.innerText('#evidenceLimit'),evidenceNotes[key][2])
      assert(await page.evaluate(()=>document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth))
      const links=await page.locator('#evidenceLinks a').evaluateAll(list=>list.map(a=>a.href))
      assert(links.length>0 && links.every(h=>h.startsWith('https:')))
      if(process.argv.includes('--capture'))await page.screenshot({path:'artifacts/gettysburg/evidence-'+key+'.jpg'})
      await page.keyboard.press('Escape')
    }
    await page.goto(base+'?arrival=nautilus')
    await page.waitForSelector('#return1863')
    const keys=await page.evaluate(()=>Array.from(document.querySelectorAll('[data-evidence]'),p=>{
      if(!p.querySelector('a[href]'))throw Error(p.dataset.evidence)
      return p.dataset.evidence
    }))
    assert.deepEqual(keys.sort(),Object.keys(evidenceNotes).sort())
    await check('modern')
    await page.click('#return1863')
    await page.waitForSelector('#focus:enabled')
    await check('charge')
    await page.selectOption('#moment','midday')
    await page.selectOption('#focus','water')
    await check('team')
    await page.goto(base+'?chapter=emmitsburg-road&at=5')
    await page.waitForSelector('#storyTime:visible')
    await check('road')
    assert.equal(await page.inputValue('#time'),'5')
    await page.selectOption('#chapters','22')
    await check('cross')
    await page.goto(base+'?place=culps-hill&day=2&detail=canteen&at=3')
    await page.waitForFunction(()=>document.querySelector('#focus')?.value==='canteen')
    await check('canteen')
    assert.deepEqual(errors,[])
    console.log(keys.length,'source groups,',chapters.length,'chapters and',scenes.length,'gallery entries checked')
  }finally{
    await Promise.all(browser.contexts().map(c=>c.close()))
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>
      browser.isConnected()?reject(Error('Chrome did not disconnect')):resolve(),10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
