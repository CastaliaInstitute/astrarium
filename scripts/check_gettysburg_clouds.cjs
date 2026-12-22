const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base=process.argv.find(a=>a.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1080,height:890},reducedMotion:'reduce'})
    page.setDefaultTimeout(120000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
    // Use the production shader for both samples and suppress only
    // the shadow term past the former 85 m limit in the reference frame.
    await page.route('**/contact-light.js',async route=>{
      const response=await route.fetch()
      const body=(await response.text())
        .replace('airDensity:{value:0}', 'nearOnly:{value:false},airDensity:{value:0}')
        .replace('uniform float strength,haze', 'uniform bool nearOnly; uniform float strength,haze')
        .replace('opticalDepth<2.4','opticalDepth<2.4 && (!nearOnly || -p.z<85.)')
        .replace('uniforms.airDensity.value=', 'uniforms.nearOnly.value=!!window.nearOnly;uniforms.airDensity.value=')
      await route.fulfill({response,body})
    })
    await page.goto(base+'?place=cemetery-ridge&day=3&view=walk&pose=317,782,1.202,.31')
    await page.waitForSelector('#walk[aria-pressed=true]')
    await page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      let scene=field
      while(scene.parent)scene=scene.parent
      window.sky=scene.getObjectByName('Gettysburg sky').material.uniforms
      // Suppress only the ground pass after the sky has been drawn.
      const after=scene.onAfterRender
      scene.onAfterRender=function(...args){
        after.apply(this,args)
        if(window.clearGround)sky.skyWeight.value=0
      }
    })
    async function capture(time,clear=false){
      await page.evaluate(([t,c])=>{
        window.clearGround=c
        const slider=document.querySelector('#time')
        slider.value=t
        slider.dispatchEvent(new Event('input',{bubbles:true}))
      },[time,clear])
      return (await page.locator('canvas').screenshot()).toString('base64')
    }
    const diff=(a,b)=>page.evaluate(async pair=>{
      const [x,y]=await Promise.all(pair.map(async data=>{
        const img=new Image()
        img.src='data:image/png;base64,'+data
        await img.decode()
        const ctx=new OffscreenCanvas(img.width,img.height).getContext('2d')
        ctx.drawImage(img,0,0)
        return ctx.getImageData(0,0,img.width,img.height).data
      }))
      let upper=0,lower=0,middle=0
      for(let i=0;i<x.length;i+=4)if(Math.abs(x[i]-y[i])>2){
        if(i<x.length/3)upper++
        if(i>x.length*.7)lower++
        if(i>=x.length/3 && i<=x.length*.7)middle++
      }
      return {upper,lower,middle}
    },[a,b])
    const start=await capture(0),end=await capture(12)
    const drift=()=>page.evaluate(()=>sky.cloudDrift.value.toArray())
    const last=await drift()
    const motion=await diff(start,end),replay=await diff(start,await capture(0))
    console.log({motion,replay})
    assert(motion.upper>1000 && replay.upper<10)
    await page.selectOption('#moment','crossing')
    await capture(0)
    assert.deepEqual(await drift(),last)
    let shaded=0
    for(const period of ['featured','morning','midday']){
      await page.selectOption('#moment',period)
      const change=await diff(await capture(0),await capture(0,true))
      console.log(period,change)
      assert.equal(change.upper,0)
      shaded+=change.lower
    }
    assert(shaded>100)
    await page.goto(base+'?place=cemetery-ridge&day=3&moment=morning&view=walk&pose=317,782,1.202,.015')
    await page.waitForSelector('#walk[aria-pressed=true]')
    const valley=await capture(0)
    await page.evaluate(()=>window.nearOnly=true)
    const near=await capture(0)
    const distant=await diff(valley,near)
    console.log('Shadows beyond 85 metres',distant)
    if(process.argv.includes('--capture')){
      const fs=require('node:fs')
      fs.writeFileSync('artifacts/gettysburg/valley-light.png',Buffer.from(valley,'base64'))
      fs.writeFileSync('artifacts/gettysburg/valley-near.png',Buffer.from(near,'base64'))
    }
    assert(distant.middle>100 && distant.upper===0 && distant.lower===0)
    await page.evaluate(()=>window.nearOnly=false)
    assert(valley===await capture(0),"Valley lighting changed on replay")
    assert.deepEqual(errors,[])
  }finally{await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
