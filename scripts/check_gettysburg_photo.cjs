const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const url=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1200,height:960}})
    page.setDefaultTimeout(Number(process.env.ATLAS_TEST_TIMEOUT || 30000))
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const link=url+'?place=leister-house&day=2&detail=photo'
    await page.goto(link)
    await page.waitForSelector('#comparison[open]')
    if(process.argv.includes('--offline')){
      await page.evaluate(async()=>{
        await navigator.serviceWorker.register('../sw.js')
        await navigator.serviceWorker.ready
      })
      await page.context().setOffline(true)
      await page.reload()
    }
    for(const width of [1200,390]){
      if(width===390){
        await page.setViewportSize({width,height:844})
        await page.selectOption('#focus','photo')
      }
      await page.waitForSelector('#comparison[open]')
      const size=await page.locator('#comparison img').evaluateAll(async images=>{
        await Promise.all(images.map(i=>i.decode()))
        return images.map(i=>[i.naturalWidth,i.naturalHeight])
      })
      assert.deepEqual(size,[[1088,822],[1024,789]])
      assert(await page.locator('#comparison').evaluate(d=>d.scrollWidth<=d.clientWidth))
      const unique=new Set()
      for(const [button,value] of [['onlyModel',0],['onlyPrint',100],['both',50]]){
        await page.click('#'+button)
        assert.equal(await page.inputValue('#wipe'),String(value))
        const opts=process.argv.includes('--capture')?{path:path.resolve(__dirname,'../artifacts/gettysburg/print-'+button+'-'+width+'.png')}:{}
        const shot=await page.locator('.printFrame').screenshot(opts)
        unique.add(require('node:crypto').createHash('sha256').update(shot).digest('hex'))
      }
      assert.equal(unique.size,3)
      await page.focus('#wipe')
      await page.keyboard.press('ArrowRight')
      assert.equal(await page.inputValue('#wipe'),'51')
      await page.keyboard.press('Escape')
      await page.waitForSelector('#comparison',{state:'hidden'})
      await page.waitForFunction(()=>document.querySelector('#focus').value==='house')
      assert(!new URL(page.url()).searchParams.has('detail'))
      assert.equal(await page.locator('canvas').evaluate(c=>c.width),width)
      console.log(width,'photo, reconstruction, split, keyboard and return passed')
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>process.stderr.write(String(e.stack??e)+'\n',()=>process.exit(1)))
