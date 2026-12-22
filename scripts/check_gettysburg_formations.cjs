const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    await page.goto(base+'?place=cemetery-ridge&day=3&detail=formations&at=6')
    const slider=page.locator('#time')
    const read=()=>page.evaluate(async()=>{
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
      return [...document.querySelectorAll('#formationArrows i')].filter(i=>!i.hidden).map(i=>{
        const r=i.getBoundingClientRect()
        return [r.x,r.y,new DOMMatrix(getComputedStyle(i).transform).b]
      })
    })
    await page.waitForSelector('#formationArrows:visible')
    assert.equal(await slider.inputValue(),'6')
    for(const width of [1200,390]){
      await page.setViewportSize({width,height:850})
      await slider.fill('0')
      const start=await read()
      assert.equal(start.length,6)
      const overlay=()=>page.evaluate(()=>{
        const layer=document.querySelector('#formationArrows canvas')
        // Read a copy so Chrome won't change the live layer's rasterizer
        // after repeated pixel reads during the rewind check.
        const copy=new OffscreenCanvas(layer.width,layer.height).getContext('2d',{willReadFrequently:true})
        copy.drawImage(layer,0,0)
        const pixels=copy.getImageData(0,0,layer.width,layer.height).data
        let amber=0,blue=0,sum=0
        for(let i=0;i<pixels.length;i+=4){
          if(pixels[i+3]<125)continue
          if(pixels[i]>170 && pixels[i]>pixels[i+2]+45){
            amber++
            sum+=i/4%layer.width
          }
          if(pixels[i+2]>180 && pixels[i+2]>pixels[i]+45)blue++
        }
        return {amber,blue,x:sum/amber}
      })
      const first=await overlay()
      assert(first.amber>300 && first.blue>50,JSON.stringify(first))
      assert(await page.isVisible('#rankKey'))
      assert.equal(start.filter(([,y,b])=>b<-.1).length,3)
      assert.equal(start.filter(([,y,b])=>Math.abs(b)<.01).length,3)
      await slider.fill('12')
      const end=await read()
      assert.equal(end.length,start.length)
      assert((await overlay()).x>first.x+6)
      start.forEach(([x,y,b],i)=>{
        assert(end[i][0]>x+10)
        if(b<-.1)assert(end[i][1]<y-1)
      })
      await slider.fill('0')
      assert.deepEqual(await read(),start)
      assert.deepEqual(await overlay(),first)
      if(process.argv.includes('--capture'))await page.locator('section').screenshot({path:'artifacts/gettysburg/formations-'+width+'.jpg',quality:95})
    }
    await page.selectOption('#focus','wall')
    await page.waitForSelector('#formationArrows',{state:'hidden'})
    assert.equal(await page.locator('section canvas').count(),1)
    assert(!await page.isVisible('#rankKey'))
    await page.selectOption('#moment','morning')
    assert.equal(await page.locator('#focus option[value=formations]').count(),0)
    assert.deepEqual(errors,[])
    console.log('Formation headings, time controls, rewind and date isolation passed')
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
