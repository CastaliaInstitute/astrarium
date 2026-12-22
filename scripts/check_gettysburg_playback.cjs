const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const url=process.argv.find(a=>a.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1200,height:800},reducedMotion:'reduce'})
    page.setDefaultTimeout(240000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const portrait=process.argv.includes('--portrait')
    const detail=portrait?'person':process.argv.includes('--defenders')?'defenders':'crowd'
    const query=portrait?'?place=culps-hill&day=2&detail=person&at=0&orbit=1700.15193,-0.82221,-1.6515927,0.08,0.86,1.38325':
      '?place=cemetery-ridge&day=3&detail='+detail+'&at=0'
    await page.goto(url+query)
    await page.waitForFunction(detail=>document.querySelector('#focus').value===detail,detail)
    console.log(await page.evaluate(()=>{
      const gl=document.querySelector('canvas').getContext('webgl2')
      const ext=gl.getExtension('WEBGL_debug_renderer_info')
      return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
    }))
    for(const width of [1200,390]){
      await page.setViewportSize({width,height:width===390?844:800})
      const result=await page.evaluate(async()=>{
        const {field}=await import('./scenery.js')
        const scene=field.parent,original=scene.onAfterRender
        const run=document.querySelector('#run'),slider=document.querySelector('#time')
        const frame=()=>new Promise(r=>requestAnimationFrame(r))
        slider.value=0
        slider.dispatchEvent(new Event('input'))
        await frame()
        await frame()
        const times=[]
        scene.onAfterRender=function(...args){
          original.apply(this,args)
          times.push(performance.now())
        }
        const start=performance.now()
        run.click()
        while(run.textContent!=='Replay' && performance.now()-start<60000)await frame()
        await frame()
        await frame()
        scene.onAfterRender=original
        const ms=times.at(-1)-start
        const gaps=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b)
        return {frames:times.length,elapsed:ms/1000,fps:times.length*1000/ms,
          median:gaps[Math.floor(gaps.length*.5)],p95:gaps[Math.floor(gaps.length*.95)],
          end:slider.valueAsNumber}
      })
      console.log(width,result)
      assert.equal(result.end,12)
      assert(result.frames>1)
    }
    assert.deepEqual(errors,[])
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
