const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1100,height:835},reducedMotion:'reduce',hasTouch:true})
    page.setDefaultTimeout(90000)
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    const query=()=>new URL(page.url()).searchParams
    const canvas=page.locator('section>canvas')
    const wait=()=>page.waitForSelector('#backToRanks:visible')
    const map=()=>page.waitForSelector('#formationArrows:visible')
    const orbit=()=>query().get('orbit').split(',').map(Number)
    await page.goto(base+'?place=cemetery-ridge&day=3&detail=formations&at=6')
    await map()
    const initial=orbit()
    await canvas.press('Enter')
    await wait()
    const id=Number(query().get('figure'))
    assert(query().has('figure') && id>=0 && id<1620)
    assert.equal(query().get('at'),'6')
    const atSix=orbit()
    await page.locator('#time').fill('10')
    const atTen=orbit()
    assert(atTen[0]-atSix[0]>2)
    await page.reload()
    await wait()
    assert.equal(query().get('figure'),String(id))
    assert.equal(query().get('at'),'10')
    assert.deepEqual(orbit(),atTen)
    await page.locator('#time').fill('6')
    assert.deepEqual(orbit(),atSix)
    const slider=page.locator('#time')
    assert.equal(await slider.getAttribute('max'),'24')
    const positions=()=>page.evaluate(async()=>{
      const {formationPositions}=await import('./scenery.js')
      const figures=[]
      formationPositions((m,k,union)=>figures.push([m[k],m[k+1],m[k+2],union]))
      return figures
    })
    await slider.fill('11.95')
    const approach=await positions()
    await slider.fill('12')
    const passage=await positions()
    assert.equal(passage.length,approach.length)
    assert(passage.length>1900)
    for(const [i,[x,y,z,side]] of approach.entries()){
      const [a,b,c,union]=passage[i]
      assert.equal(side,union)
      assert(Math.hypot(x-a,y-b,z-c)<.15,'Discontinuous soldier '+i+' '+[x,y,z,a,b,c])
    }
    assert.equal(query().get('moment'),'crossing')
    assert.equal(query().get('at'),'0')
    assert.equal(query().get('figure'),String(id))
    await slider.fill('17.5')
    const atPassage=orbit()
    assert.equal(query().get('at'),'5.5')
    await page.reload()
    await wait()
    assert.equal(await slider.inputValue(),'17.5')
    assert.deepEqual(orbit(),atPassage)
    await slider.fill('6')
    assert.equal(query().get('moment'),null)
    assert.deepEqual(orbit(),atSix)
    await canvas.press('Escape')
    await map()
    assert(!query().has('figure'))
    assert.deepEqual(orbit(),initial)
    assert.equal(await slider.getAttribute('max'),'12')
    await page.setViewportSize({width:390,height:820})
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
    for(const union of [true,false]){
      const target=await page.evaluate(union=>{
        const dots=document.querySelector('#formationArrows canvas')
        const pixels=dots.getContext('2d').getImageData(0,0,dots.width,dots.height).data
        const box=dots.getBoundingClientRect()
        let best=Infinity,tap
        for(let k=0;k<pixels.length;k+=4){
          if(pixels[k+3]<150 || (pixels[k+2]-pixels[k])*(union?1:-1)<40)continue
          const x=(k/4%dots.width)/dots.width,y=Math.floor(k/4/dots.width)/dots.height
          const distance=(x-.5)**2+(y-.5)**2
          if(distance<best){
            best=distance
            tap=[box.x+x*box.width,box.y+y*box.height]
          }
        }
        return tap
      },union)
      if(union){
        const [x,y]=target
        await page.mouse.move(x,y)
        await page.mouse.down()
        await page.mouse.move(x+24,y,{steps:6})
        await page.mouse.up()
        await map()
        assert(!query().has('figure'))
        await page.mouse.down()
        await page.mouse.move(x,y,{steps:6})
        await page.mouse.up()
        await map()
        assert(!query().has('figure'))
      }
      await page.touchscreen.tap(...target)
      await wait()
      assert.match(await page.innerText('#story'),union?/Union soldier/:/Confederate soldier/)
      assert.equal(query().get('at'),'6')
      if(process.argv.includes('--capture'))await page.locator('section').screenshot({path:'artifacts/gettysburg/follow-'+(union?'union':'march')+'.jpg'})
      await page.click('#backToRanks')
      await map()
    }
    await page.click('#followCrossing')
    await wait()
    const crossingId=query().get('figure')
    assert.equal(await slider.inputValue(),'10')
    const baseHeight=orbit()[5]
    await slider.fill('11.95')
    await page.click('#run')
    await page.waitForFunction(()=>document.querySelector('#moment').value==='crossing' &&
      document.querySelector('#time').valueAsNumber>12)
    await page.click('#run')
    assert.equal(query().get('figure'),crossingId)
    await slider.fill('17')
    assert(orbit()[5]>baseHeight+.25,'Camera did not follow the rise onto the stones')
    if(process.argv.includes('--capture'))await page.locator('section').screenshot({path:'artifacts/gettysburg/follow-wall.jpg'})
    await slider.fill('24')
    assert.equal(await page.innerText('#run'),'Replay')
    await page.click('#run')
    await page.waitForFunction(()=>document.querySelector('#moment').value==='featured')
    assert.equal(query().get('figure'),crossingId)
    await page.selectOption('#moment','crossing')
    assert.equal(query().get('figure'),crossingId)
    await page.selectOption('#moment','morning')
    assert(!query().has('figure'))
    await page.waitForSelector('#backToRanks',{state:'hidden'})
    assert.deepEqual(errors,[])
    console.log('Map selection, moving camera, reload, rewind, keyboard, touch, both armies and scene exit passed')
  }finally{
    // Release the WebGL context before closing the browser process.
    await Promise.all(browser.contexts().map(context=>context.close()))
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),error=>{console.error(error);process.exit(1)})
