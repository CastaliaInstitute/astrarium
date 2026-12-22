// Render all preview frames through the production scene picker.
const {chromium}=require('playwright')
const {writeFile}=require('node:fs/promises')
const path=require('node:path')
const assert=require('node:assert/strict')
;(async()=>{
  const {scenes}=await import('../parent-pwa/battles/scenes.js')
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:768,height:480},reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.route('**/scenes.webp',route=>route.fulfill({status:204}))
    await page.goto(process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/?arrival=atlas')
    await page.waitForSelector('#browseScenes:enabled',{timeout:120000})
    await page.addStyleTag({content:'section{position:fixed;inset:0} section>:not(canvas,#formationArrows),header,main,footer{visibility:hidden} #browseScenes{visibility:visible;position:fixed;top:0;z-index:3}'})
    const frames=[]
    for(const [i,[day,site,id,detail,t,title]] of scenes.entries()){
      await page.evaluate(()=>document.querySelector('#browseScenes').click())
      await page.locator('.sceneGrid button').nth(i).click()
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
      assert.equal(await page.inputValue('#focus'),detail)
      assert.equal(await page.inputValue('#place'),String(site))
      assert.equal(await page.inputValue('#time'),String(t))
      const image=await page.locator('section').screenshot({style:'#browseScenes{visibility:hidden}'})
      frames.push(image.toString('base64'))
      console.log(day,title)
    }
    assert.deepEqual(errors,[])
    const webp=await page.evaluate(async frames=>{
      const atlas=document.createElement('canvas')
      atlas.width=4*384
      atlas.height=Math.ceil(frames.length/4)*240
      const ctx=atlas.getContext('2d')
      ctx.imageSmoothingQuality='high'
      for(const [i,src] of frames.entries()){
        const img=new Image()
        img.src='data:image/png;base64,'+src
        await img.decode()
        ctx.drawImage(img,i%4*384,Math.floor(i/4)*240,384,240)
      }
      return atlas.toDataURL('image/webp',.88).split(',')[1]
    },frames)
    await writeFile(path.resolve(__dirname,'../parent-pwa/battles/scenes.webp'),Buffer.from(webp,'base64'))
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
