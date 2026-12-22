// Run against parent-pwa served on localhost. Add --offline to exercise the full app shell.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const url=process.argv.find(v=>v.startsWith('http')) || 'http://127.0.0.1:8764/battles/'
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({reducedMotion:'reduce'})
  page.setDefaultTimeout(Number(process.env.ATLAS_TEST_TIMEOUT || 30000))
  const errors=[]
  const out=require('node:path').resolve(__dirname,'../artifacts/gettysburg')
  const capture=async name=>{
    if(!process.argv.includes('--capture')) return
    require('node:fs').mkdirSync(out,{recursive:true})
    await page.screenshot({path:out+'/'+name+'.jpg',quality:92})
  }
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
  await page.goto(url)
  const position=()=>page.locator('#position').textContent()
  async function ready(){
    await page.waitForSelector('#dates [aria-pressed=true]')
    await page.waitForFunction(()=>document.querySelector('#position').textContent.includes('°'))
    assert.deepEqual(errors,[])
  }
  await ready()
  if(process.argv.includes('--offline')){
    await page.evaluate(async()=>{
      const registration=await navigator.serviceWorker.register('../sw.js')
      await new Promise((resolve,reject)=>{
        const worker=registration.installing
        if(!worker) return resolve()
        worker.onstatechange=()=>{
          if(worker.state==='activated') resolve()
          if(worker.state==='redundant') reject(Error('Shell installation failed'))
        }
      })
      await navigator.serviceWorker.ready
    })
    await page.context().setOffline(true)
    await page.goto(url+'?arrival=nautilus')
    await ready()
    assert.equal(await page.inputValue('#era'),'0')
    console.log('Offline arrival loaded')
  }
  for(const [width,height] of [[1200,800],[390,844]]){
   await page.setViewportSize({width,height})
   const places=new Set()
   for(const label of ['2024','Jul 1','Jul 2','Jul 3']){
    await page.locator('#dates').getByText(label,{exact:true}).click()
    await page.waitForFunction(l=>document.querySelector('#dates [aria-pressed=true]')?.textContent===l,label)
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
    if(width===1200) await capture({'2024':'modern','Jul 1':'oak','Jul 2':'hill','Jul 3':'ridge'}[label])
    if(label!=='2024'){
      places.add(await position())
      const options=await page.locator('#focus option').evaluateAll(items=>items.map(o=>o.value).filter(Boolean))
      assert.deepEqual(options,{
        'Jul 1':['person','wagon','wheel','horse','farm','redBarn'],
        'Jul 2':['person','pair','earth','house'],
        'Jul 3':['person','wagon','wheel','horse','wall','angle','ridge','descent','crowd','house']
      }[label])
      const models=new Set()
      for(const option of options){
        await page.selectOption('#focus',option)
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
        const image=await page.locator('canvas').screenshot()
        if(width===1200 && option==='person' && process.argv.includes('--capture')){
          await page.click('#expand')
          await page.waitForFunction(()=>document.querySelector('canvas').clientHeight===innerHeight)
          await page.mouse.move(600,400)
          await page.mouse.wheel(0,-2000)
          await page.waitForTimeout(280)
          await capture('portrait-'+label.at(-1))
          await page.click('#restore')
          await page.waitForFunction(()=>!document.fullscreenElement)
          await page.selectOption('#focus','')
          await page.selectOption('#focus',option)
        }
        if(option==='house'){
          assert.match(await position(),/39.81444° N · 77.23210° W/)
          assert.equal(await page.textContent('article h2'),'Lydia Leister House')
          await page.click('#survey')
          await page.waitForSelector('#drawings[open]')
          await page.locator('#drawings img').evaluateAll(imgs=>Promise.all(imgs.map(i=>{i.loading='eager';return i.decode()})))
          assert.equal(await page.locator('#drawings img').count(),3)
          if(width===1200) await capture('survey')
          await page.keyboard.press('Escape')
          await page.waitForSelector('#drawings',{state:'hidden'})
          if(width===390) await capture('leister-mobile')
        }
        if(width===1200) await capture(label.replace(' ','').toLowerCase()+'-'+option)
        if(width===390 && label==='Jul 2' && option==='person') await capture('mobile')
        assert(image.length>25000,'Missing rendered model '+option)
        models.add(require('node:crypto').createHash('sha256').update(image).digest('hex'))
      }
      assert.equal(models.size,options.length)
    }
   }
   assert.equal(places.size,3)
   await page.locator('#dates').getByText('Jul 3',{exact:true}).click()
   await page.click('#flight')
   await page.waitForFunction(()=>document.querySelector('#layer').textContent.includes('Warren'))
   if(width===1200) await capture('warren')
   assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
   await page.click('#view')
   await page.waitForFunction(()=>document.querySelector('#position').textContent.startsWith('39.81300° N · 77.23636° W'))
   const before=await position()
   await page.click('#expand')
   await page.waitForFunction(()=>document.body.classList.contains('expanded') &&
     document.querySelector('canvas').clientHeight===innerHeight &&
     document.querySelector('#caption').textContent.includes('Cemetery Ridge'))
   assert.equal(await page.locator('main').isVisible(),false)
   if(width===1200) await capture('full-view')
   await page.click('#restore')
   await page.waitForFunction(()=>!document.fullscreenElement && !document.body.classList.contains('expanded'))
   assert.equal(await position(),before)
   await page.focus('canvas')
   await page.keyboard.press('w')
   await page.waitForFunction(v=>document.querySelector('#position').textContent!==v,before)
   const moved=await position()
   const scene=await page.locator('canvas').screenshot()
   assert(scene.length>25000,'Expected detailed rendered landscape')
   await page.locator('#era').press('Home')
   await page.waitForFunction(()=>document.querySelector('#kind').textContent.includes('2024'))
   assert.equal(await position(),moved)
   assert(!scene.equals(await page.locator('canvas').screenshot()))
   await page.click('#reset')
   await page.click('#notes')
   await page.keyboard.press('Escape')
   await page.waitForFunction(v=>document.querySelector('#position').textContent===v,before)
   console.log(width+'px · locations, movement, era and reset passed')
  }
  assert.deepEqual(errors,[])
 }finally{
   // Chrome can disconnect while Playwright waits for inherited pipes.
   await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
     if(browser.isConnected()) reject(new Error('Chrome did not disconnect'))
     else resolve()
   },8000))])
 }
})().then(()=>{
  // Chrome helpers on macOS can retain stderr after the browser has exited.
  process.stdout.write('Battle viewer checks complete\n',()=>process.exit(0))
},error=>{
  process.stderr.write(String(error.stack??error)+'\n',()=>process.exit(1))
})
