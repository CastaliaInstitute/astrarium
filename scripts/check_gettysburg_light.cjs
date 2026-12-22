// Compare identical shots, varying only the contact term in the composite.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base=process.argv.find(a=>a.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:940,height:760},reducedMotion:'reduce'})
    page.setDefaultTimeout(240000)
    const short=process.argv.includes('--short')
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
    await page.route('**/contact-light.js',async route=>{
      const response=await route.fetch()
      const uniform=short?'direct':'strength'
      const body=(await response.text()).replace('uniforms.'+uniform+'.value=amount',
        'uniforms.'+uniform+'.value=window.flat?0:amount')
      await route.fulfill({response,body})
    })
    await page.goto(base)
    await page.waitForFunction(()=>document.querySelector('#position').textContent.includes('°'))
    const canvas=page.locator('canvas')
    async function capture(flat){
      await page.evaluate(value=>{window.flat=value},flat)
      await page.locator('#time').fill('1')
      await page.locator('#time').fill('0')
      return (await canvas.screenshot()).toString('base64')
    }
    for(const subject of ['horse','wall','person','house']){
      await page.selectOption('#focus',subject)
      const pair=[await capture(true),await capture(false)]
      if(process.argv.includes('--capture'))pair.forEach((data,i)=>require('node:fs').writeFileSync(
        require('node:path').resolve(__dirname,'../artifacts/gettysburg/'+(short?'short':'ambient')+'-'+subject+'-'+i+'.png'),Buffer.from(data,'base64')))
      const result=await page.evaluate(async pair=>{
        const context=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
        const images=[]
        for(const data of pair){
          const blob=await (await fetch('data:image/png;base64,'+data)).blob()
          const bmp=await createImageBitmap(blob)
          context.canvas.width=bmp.width
          context.canvas.height=bmp.height
          context.drawImage(bmp,0,0)
          images.push(context.getImageData(0,0,bmp.width,bmp.height).data)
        }
        let darker=0,lighter=0,unchanged=0
        const [a,b]=images
        for(let i=1;i<a.length;i+=4){
          if(a[i]-b[i]>3) darker++
          else if(b[i]-a[i]>3) lighter++
          else if(a[i]===b[i]) unchanged++
        }
        return {darker,lighter,unchanged,total:a.length/4}
      },pair)
      console.log(subject,result)
      assert(result.darker>result.total*.005)
      assert(result.lighter<result.total*.001)
      assert(result.unchanged>result.total*.12)
    }
    assert.deepEqual(errors,[])
  }finally{await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])}
})().then(()=>process.exit(0),error=>process.stderr.write(String(error.stack??error)+'\n',()=>process.exit(1)))
