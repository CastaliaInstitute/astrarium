const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const checkFrame=require('./gettysburg_frame.cjs')
const base=process.argv.find(v=>v.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
    page.setDefaultTimeout(90000)
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
    await page.addInitScript(()=>{
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async url=>{
        if(window.deny)throw Error('unavailable')
        window.copied=url
      }}})
    })
    const shot=async()=>{
      await page.mouse.move(1,1)
      await page.focus('#modelReset')
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
      return page.locator('#studio canvas').screenshot()
    }
    await page.goto(base+'?model=horse&inspect=0.65&private=omit')
    await page.waitForSelector('#strideTime:visible')
    assert.equal(await page.inputValue('#strideTime'),'0.65')
    for(const [kind,state,action,field] of [
      ['horse','0.65',null,'horse'],['horse','0.65','#bridle','horse'],['carriage','0.42','#recoilTime','carriage'],
      ['limber',null,null,'limber'],['canteen',null,null,'canteen'],['team',null,null,'team'],['rifle','stock','#stockDetail','climber'],['rifle','barrel','#rimDetail','climber'],['soldier','pack','#packDetail','person'],
      ['trench','stand','[data-stance=stand]','trench'],['wagon','cargo','#uncover','wagon']
    ]){
      if(['limber','team','canteen'].includes(kind))await page.click('[data-kind='+kind+']')
      if(action){
        if(action!=='#bridle')await page.click('[data-kind='+kind+']')
        if(kind==='carriage')await page.locator(action).fill(state)
        else await page.click(action)
      }
      if(kind==='trench')await page.click('#sectionView')
      else{
        await page.focus('#studio canvas')
        await page.keyboard.press('ArrowLeft')
      }
      await page.click('#modelIn')
      const before=await shot()
      await page.click('#copyModel')
      const url=new URL(await page.evaluate(()=>window.copied))
      assert.equal(url.searchParams.get('model'),kind)
      assert.equal(url.searchParams.get('inspect'),state)
      assert(url.searchParams.has('modelView'))
      assert([...url.searchParams.keys()].every(k=>['model','inspect','modelView','section'].includes(k)))
      if(kind==='trench')assert.equal(url.searchParams.get('section'),'side')
      if(action==='#bridle')assert.equal(url.searchParams.get('section'),'bridle')
      if(kind==='horse' && !action)assert(Math.abs(Number(url.searchParams.get('modelView').split(',')[0])-1.15)<1e-6)
      await page.goto(url.href)
      await page.waitForSelector('#models[open]')
      assert.equal(await page.inputValue('#focus'),field)
      const after=await shot()
      await checkFrame(page,before,after,kind+' restored')
    }
    await page.evaluate(()=>window.deny=true)
    await page.click('#copyModel')
    await page.waitForSelector('#modelAddress:visible')
    assert.equal(new URL(await page.inputValue('#modelAddress')).searchParams.get('inspect'),'cargo')
    await page.keyboard.press('Escape')
    await page.waitForFunction(()=>!new URL(location.href).searchParams.has('model'))
    assert.equal(await page.inputValue('#focus'),'wagon')
    await page.goto(base+'?model=constructor&modelView=NaN,0,1')
    await page.waitForSelector('#focus:enabled')
    assert(await page.isHidden('#models'))
    assert.deepEqual(errors,[])
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
