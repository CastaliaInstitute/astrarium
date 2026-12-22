const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base=process.argv.find(v=>v.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1100,height:850}})
    page.setDefaultTimeout(35000)
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const q=()=>new URL(page.url()).searchParams
    const identities=()=>page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      const keys=[]
      for(const mesh of field.children){
        if(!/^face[0-9]Near$/.test(mesh.name) || !mesh.count)continue
        const {width,data}=mesh.morphTexture.image
        if(width!==6)throw Error('Missing facial shapes')
        for(let i=0;i<mesh.count;i++){
          const jaw=data[i*width+4],profile=data[i*width+5]
          if(!(Math.abs(jaw)<=1 && Math.abs(profile)<=1))throw Error('Invalid facial shape')
          keys.push([mesh.name,jaw,profile].join('/'))
        }
      }
      return keys.sort()
    })
    async function capture(name){
      if(process.argv.includes('--capture')){
        await page.waitForTimeout(250)
        await page.screenshot({path:'artifacts/gettysburg/road-eyes-'+name+'.jpg',quality:95})
      }
    }
    await page.goto(base+'?place=cemetery-ridge&day=3&moment=fences&detail=formations&at=5')
    for(let gap=0;gap<3;gap++){
      if(gap===1)await page.setViewportSize({width:390,height:844})
      await page.waitForSelector('#roadGap:visible')
      if(gap)await page.click('#roadGap')
      if(gap===2){
        assert.equal(q().get('gap'),'3')
        await page.reload()
        await page.waitForSelector('#roadGap:visible')
      }
      await capture('gap'+gap)
      assert.match(await page.textContent('#roadGap'),new RegExp('Gap '+(gap+1)))
      if(!gap){
        const dot=await page.locator('#formationArrows canvas').evaluate(el=>{
          const {width:w,height:h}=el
          const pixels=el.getContext('2d').getImageData(0,0,w,h).data
          for(let i=0;i<pixels.length;i+=4){
            if(pixels[i]>220 && pixels[i+3]>180){
              const rect=el.getBoundingClientRect()
              return [rect.x+i/4%w*rect.width/w,rect.y+Math.floor(i/4/w)*rect.height/h]
            }
          }
        })
        assert(dot)
        await page.mouse.click(...dot)
        await page.waitForSelector('#backToRanks:visible')
        assert(+q().get('figure')<12)
        await page.click('#backToRanks')
      }
      await page.click('#followCrossing')
      await page.waitForSelector('#backToRanks:visible')
      await page.locator('#time').fill('5.5')
      console.log(page.url())
      assert.equal(q().get('figure'),String(12*gap+4))
      assert(q().has('eyes'))
      assert.equal(await page.getAttribute('#time','max'),'12')
      await capture(gap)
      const faces=await identities()
      assert(faces.length>=2)
      assert.equal(new Set(faces).size,faces.length)
      console.log(faces.length,'individual foreground faces')
      if(gap===1){
        await page.reload()
        await page.waitForSelector('#backToRanks:visible')
        assert.equal(await page.getAttribute('#rankEye','aria-pressed'),'true')
        assert.equal(await page.inputValue('#time'),'5.5')
        assert.deepEqual(await identities(),faces)
      }
      if(gap!==2)await page.click('#backToRanks')
    }
    await page.locator('#time').fill('12')
    await page.click('#nextScene')
    assert.equal(await page.inputValue('#focus'),'passage')
    assert.equal(await page.getAttribute('#time','max'),'24')
    assert(!q().has('figure') && !q().has('eyes'))
    console.log('Road selection, gap links, eye views and wall transition passed')
    assert.deepEqual(errors,[])
  }finally{
    // Release the WebGL context before closing the browser process.
    await Promise.all(browser.contexts().map(context=>context.close()))
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
