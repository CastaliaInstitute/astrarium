const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1200,height:800},reducedMotion:'reduce'})
  page.setDefaultTimeout(240000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('**/contact-light.js',async route=>{
    const response=await route.fetch()
    const body=(await response.text()).replace('uniforms.direct.value=amount',
      'uniforms.direct.value=window.noRay?0:amount')
    await route.fulfill({response,body})
  })
  // Afternoon is backlit. Exercise the blink in both that view and
  // direct morning sunlight before measuring the visor shadow.
  for(const morning of [false,true]){
    await page.goto('http://127.0.0.1:8764/battles/?place=culps-hill&'+(morning?'day=3&moment=morning':'day=2'))
    await page.selectOption('#focus','person')
    await page.click('#expand')
    await page.waitForFunction(()=>document.querySelector('canvas').clientHeight===innerHeight)
    await page.mouse.move(600,400)
    await page.mouse.wheel(0,-2000)
    const samples=await page.evaluate(async()=>{
      const {field,animateFigures}=await import('./scenery.js')
      const lids=field.getObjectByName('eyelid'),data=lids.morphTexture.image.data
      let closed,half,open
      for(let i=0;i<=400;i++){
        animateFigures(i/100)
        const off=10*3
        const [a,b,c]=data.slice(off,off+3)
        if(Math.abs(a+b+c-1)>.00001 || a<0 || b<0 || c<0)throw Error('Invalid weights')
        if(!data.slice(off,off+3).every((v,k)=>v===data[off+3+k]))throw Error('Asymmetric blink')
        if(c>.99 && closed===undefined)closed=i/100
        if(b>.75 && half===undefined)half=i/100
        if(a>.85 && open===undefined)open=i/100
      }
      animateFigures(0)
      return {open,half,closed}
    })
    console.log(samples)
    let openFrame
    const clip={x:430,y:150,width:340,height:320}
    for(const name of ['open','half','closed']){
      assert(Number.isFinite(samples[name]))
      await page.evaluate(async t=>{
        const input=document.querySelector('#time')
        input.step='.01'
        input.value=t
        input.dispatchEvent(new Event('input'))
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      },samples[name])
      const frame=await page.screenshot({clip,path:path.resolve(__dirname,'../artifacts/gettysburg/blink-'+(morning?'morning-':'')+name+'.png')})
      if(name==='open')openFrame=frame
    }
    if(!morning)continue
    await page.evaluate(async t=>{
      window.noRay=true
      const input=document.querySelector('#time')
      input.value=t
      input.dispatchEvent(new Event('input'))
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
    },samples.open)
    const flat=await page.screenshot({clip})
    // Isolate the contact term on the bridge of the nose, excluding the eyes
    // and brim. Count sharp steps in the shadow independently of skin texture.
    const stats=await page.evaluate(async frames=>{
      const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
      ctx.canvas.width=340
      ctx.canvas.height=320
      const images=[]
      for(const data of frames){
        const image=await createImageBitmap(await(await fetch('data:image/png;base64,'+data)).blob())
        ctx.drawImage(image,0,0)
        images.push(ctx.getImageData(149,150,62,39).data)
      }
      const delta=i=>images[1][4*i+1]-images[0][4*i+1]
      let edges=0,affected=0
      for(let i=0;i<62*39;i++){
        if(delta(i)>0)affected++
        if(i%62 && Math.abs(delta(i)-delta(i-1))>3)edges++
        if(i>=62 && Math.abs(delta(i)-delta(i-62))>3)edges++
      }
      return {edges,affected}
    },[openFrame,flat].map(b=>b.toString('base64')))
    console.log('Portrait contact shadow',stats)
    assert(stats.affected>100 && stats.edges<60)
  }
  assert.deepEqual(errors,[])
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
