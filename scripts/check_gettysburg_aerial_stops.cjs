const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base=process.argv.find(v=>v.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1060,height:820}})
    page.setDefaultTimeout(120000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(base+'?arrival=atlas')
    await page.waitForSelector('#nearbyStops button:visible')
    await page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      field.parent.onBeforeRender=(_,scene,camera)=>window.eye=camera
      window.layerLabels=[]
      new MutationObserver(()=>layerLabels.push(document.querySelector('#layer').textContent))
        .observe(document.querySelector('#layer'),{childList:true})
    })
    for(const width of [320,390,1060]){
      await page.setViewportSize({width,height:width===320?690:820})
      await page.waitForFunction(()=>window.eye && Math.abs(eye.aspect-innerWidth/document.querySelector('section canvas').clientHeight)<.001)
      const visible=await page.evaluate(async()=>{
        const {project}=await import('./terrain.js')
        const {leister}=await import('./leister.js')
        const {brian}=await import('./brian.js')
        const T=await import('../vendor/three.module.js')
        const dem=new Uint16Array(await(await fetch('./elevation.u16')).arrayBuffer())
        const bounds=document.querySelector('section canvas').getBoundingClientRect()
        const shown=[]
        for(const b of document.querySelectorAll('#nearbyStops button:not([hidden])')){
          const rect=b.getBoundingClientRect()
          const i=Number(b.dataset.site)
          shown.push(i)
          for(const el of document.querySelectorAll('#nearbyStops button,#landing,#return1863,#mapOpen,#views,#focus,#tour,#travel')){
            if(b===el || el.hidden)continue
            const r=el.getBoundingClientRect()
            if(r.width && r.height && rect.left<r.right && rect.right>r.left && rect.top<r.bottom && rect.bottom>r.top)
              throw Error('Overlap at '+b.textContent+' and '+el.textContent)
          }
          if(i!==3 && i!==5)continue
          const p=i===3?leister:brian
          const {x,z}=project(p.lat,p.lon)
          const u=(x/6847.2+.5)*768,v=(z/8882.4+.5)*768
          const col=Math.floor(u),row=Math.floor(v),a=u-col,t=v-row,k=row*769+col
          const y=(a+t<=1?dem[k]*(1-a-t)+dem[k+1]*a+dem[k+769]*t:
            dem[k+770]*(a+t-1)+dem[k+1]*(1-t)+dem[k+769]*(1-a))/10
          const pixel=new T.Vector3(x,y,z).project(eye),line=b.previousElementSibling
          if(Math.hypot(parseFloat(line.style.left)-bounds.width*(1+pixel.x)/2,
            parseFloat(line.style.top)+1-bounds.height*(1-pixel.y)/2)>.1)throw Error('Marker drift '+i)
        }
        return shown
      })
      console.log(width,visible)
      assert(visible.includes(3))
      if(width>320)assert(visible.includes(5))
      if(process.argv.includes('--capture'))await page.locator('section').screenshot({path:'artifacts/gettysburg/aerial-'+width+'.jpg'})
    }
    await page.click('#nearbyStops [data-site="5"]')
    await page.waitForSelector('#time:enabled')
    assert(await page.isHidden('#nearbyStops'))
    assert.equal(await page.inputValue('#place'),'5')
    assert.equal(new URL(page.url()).searchParams.get('place'),'brian-farm')
    assert(await page.evaluate(()=>layerLabels.some(t=>t.includes('Comparison'))))
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.goto(base+'?arrival=nautilus')
    await page.focus('#nearbyStops [data-site="3"]')
    await page.keyboard.press('Enter')
    await page.waitForSelector('#time:enabled')
    assert.equal(await page.inputValue('#place'),'3')
    assert.equal(await page.innerText('#dates [aria-pressed=true]'),'Jul 2')
    assert.equal(await page.inputValue('#era'),'100')
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
