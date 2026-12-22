const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1024,height:810},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const base=process.argv.find(a=>a.startsWith('http'))||'http://127.0.0.1:8764/battles/'
  await page.route('**/contact-light.js',async route=>{
    const response=await route.fetch()
    const body=(await response.text()).replace('uniforms.haze.value=amount','uniforms.haze.value=window.noSun?0:amount')
    await route.fulfill({response,body})
  })
  for(const [site,day,period,pose] of [
    ['culps-hill',2,'evening','1706,0,1.202,.112'],
    ['cemetery-ridge',3,'evening','317,782,1.202,.075'],
    ['culps-hill',3,'predawn','1708,-3,-.965,.09']
  ]){
    await page.goto(base+'?place='+site+'&day='+day+'&moment='+period+'&view=walk&pose='+pose)
    await page.waitForSelector('#walk[aria-pressed=true]',{timeout:60000})
    const contrast=await page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      // Three's exponential fog leaves this fraction of surface contrast.
      const density=field.parent.fog.density
      return Math.exp(-((1156*density)**2))
    })
    if(site==='cemetery-ridge')assert(contrast>.6 && contrast<.8,'Lost the opposing tree line')
    else assert(contrast<.001,'Open-field range leaked into the woods')
    const capture=async off=>{
      await page.evaluate(async off=>{
        window.noSun=off
        document.querySelector('#time').dispatchEvent(new Event('input'))
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      },off)
      return page.locator('canvas').screenshot()
    }
    const lit=await capture(false)
    if(process.argv.includes('--capture'))await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/'+site+'-'+period+'-walk.jpg'),quality:94})
    const dark=await capture(true)
    const stats=await page.evaluate(async pair=>{
      const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
      const [a,b]=await Promise.all(pair.map(async data=>{
        const image=await createImageBitmap(await(await fetch('data:image/png;base64,'+data)).blob())
        ctx.canvas.width=image.width
        ctx.canvas.height=image.height
        ctx.drawImage(image,0,0)
        return ctx.getImageData(0,0,image.width,image.height).data
      }))
      let count=0,peak=0
      for(let i=0;i<a.length;i+=4){
        if(a[i]-b[i]>3)count++
        peak=Math.max(peak,a[i]-b[i])
      }
      return {count,peak}
    },[lit,dark].map(b=>b.toString('base64')))
    console.log(site,period,stats)
    if(period==='predawn')assert(lit.equals(dark))
    else assert(stats.count>1000)
    assert(lit.equals(await capture(false)))
  }
  assert.deepEqual(errors,[])
 }finally{await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
