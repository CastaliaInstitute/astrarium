const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1100,height:840},reducedMotion:'reduce'})
    page.setDefaultTimeout(90000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto('http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&view=plan&pin=-135,635,550')
    await page.waitForSelector('#splitEras:visible')
    for(const day of [3,1,2]){
      await page.locator('#dates button').nth(day).click()
      await page.click('#splitEras')
      await page.click('#compareTroops')
      await page.waitForSelector('#compareTroops[aria-pressed=true]')
      const delta=await page.evaluate(async day=>{
        const plan=document.querySelector('#todayPlan'),sheet=new Image()
        sheet.src='./positions-'+day+'.webp'
        await Promise.all([plan.decode(),sheet.decode()])
        const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
        ctx.canvas.width=ctx.canvas.height=1
        function center(image,u,v){
          // Average the four central pixels for even viewport dimensions.
          ctx.drawImage(image,u*image.naturalWidth-.5,v*image.naturalHeight-.5,1,1,0,0,1,1)
          return ctx.getImageData(0,0,1,1).data.slice(0,3)
        }
        const expected=center(sheet,(2220-135)/5260,(3330+635)/(5260*4/3))
        const actual=center(plan,.5,.5)
        return {expected:[...expected],actual:[...actual],diff:Math.max(...actual.map((v,i)=>Math.abs(v-expected[i])))}
      },day)
      console.log(day,delta)
      if(process.argv.includes('--capture'))await page.screenshot({path:'artifacts/gettysburg/relief-'+day+'.jpg',quality:95})
      assert(delta.diff<6)
      if(day===3){
        assert.equal(new URL(page.url()).searchParams.get('compare'),'troops')
        await page.reload()
        await page.waitForSelector('#compareTroops[aria-pressed=true]')
        assert.match(await page.innerText('#planNote'),/July 3/)
      }
      await page.keyboard.press('Escape')
      await page.waitForFunction(()=>!new URL(location.href).searchParams.has('compare'))
      assert.equal(new URL(page.url()).searchParams.get('pin'),'-135.00000,635.00000,550.00000')
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().then(()=>process.exit(0),err=>{console.error(err);process.exit(1)})
