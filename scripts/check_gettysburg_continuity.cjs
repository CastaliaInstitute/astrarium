const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const base=process.argv.find(v=>v.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1080,height:800},reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto(base+'?place=cemetery-ridge&day=3&view=plan&pin=313,635,62&at=7.25')
    await page.waitForSelector('#plan[aria-pressed=true]')
    const sample=async(key,count)=>page.evaluate(async({key,count})=>{
      const {field}=await import('./scenery.js')
      const canvas=document.querySelector('canvas')
      for(let i=0;i<count;i++){
        canvas.dispatchEvent(new KeyboardEvent('keydown',{key}))
        canvas.dispatchEvent(new KeyboardEvent('keyup',{key}))
      }
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      const yard=field.getObjectByName('Leister equipment')
      const {leister}=await import('./leister.js')
      const {project}=await import('./terrain.js')
      const home=project(leister.lat,leister.lon)
      const horse=yard.getObjectByName('Horse')
      const world=horse.matrixWorld.elements
      if(Math.hypot(world[12]-home.x+6.7,world[14]-home.z-2.4)>.001)
        throw Error('Horse moved away from headquarters')
      if(yard.getObjectByName('tire').count!==4 || yard.getObjectByName('groundShade').count!==8)
        throw Error('Missing farm wagon or contact shadows')
      const sun=field.parent.children.find(o=>o.isDirectionalLight)
      const people=field.getObjectByName('Distant figures')
      const mist=field.getObjectByName('Atmosphere')
      return {horse:world.slice(),site:document.querySelector('#place').value,period:document.querySelector('#moment').value,
        time:document.querySelector('#time').value,sky:sun.color.toArray(),sun:sun.intensity,
        frame:field.matrixWorld.elements,people:people?.uuid,pose:people?.instanceMatrix.array.slice(0,96)??null,
        haze:mist?.instanceMatrix.array.slice(0,32)??null,
        damage:field.parent.getObjectByName('Brian losses').visible}
    },{key,count})
    for(const period of ['featured','morning','midday','crossing','evening']){
      await page.selectOption('#moment',period)
      await page.locator('#time').fill('7.25')
      const ridge=await sample('w',0)
      assert.equal(ridge.site,'2')
      assert.equal(!!ridge.people,['featured','crossing'].includes(period))
      assert.equal(ridge.damage,['featured','crossing','evening'].includes(period))
      const north=await sample('w',10)
      assert.deepEqual(north,{...ridge,site:'5'})
      assert.equal(new URL(page.url()).searchParams.get('place'),'brian-farm')
      assert.deepEqual(await sample('d',55),{...ridge,site:'3'})
      assert.equal(new URL(page.url()).searchParams.get('place'),'leister-house')
      assert.deepEqual(await sample('a',55),north)
      assert.deepEqual(await sample('s',10),ridge)
      console.log(period,'unchanged field, clock, sunlight and damage in both directions')
    }
    await page.goto(base+'?place=cemetery-ridge&day=3&view=walk&pose=313,635,0,0&at=7.25')
    await page.waitForSelector('#walk[aria-pressed=true]')
    const start=await sample('w',0)
    assert(start.people && start.time==='7.25')
    const farm=await sample('w',160)
    assert.deepEqual(farm,{...start,site:'5'})
    await page.waitForTimeout(250)
    const saved=new URL(page.url()).searchParams
    assert.equal(saved.get('place'),'brian-farm')
    assert.equal(saved.get('at'),'7.25')
    assert(Math.abs(Number(saved.get('pose').split(',')[1])-590.2)<.001)
    await page.reload()
    await page.waitForSelector('#walk[aria-pressed=true]')
    const restored=await sample('w',0)
    assert(restored.people)
    assert.deepEqual(restored,{...farm,people:restored.people})
    assert.deepEqual(await sample('s',160),{...restored,site:'2'})
    console.log('Walk, paused reload and reverse crossing passed')
    await page.click('#reset')
    await page.selectOption('#moment','midday')
    await page.locator('#time').fill('4.75')
    const hazy=await sample('w',0)
    assert.equal(hazy.period,'midday')
    assert.equal(hazy.time,'4.75')
    await page.selectOption('#place','3')
    assert.deepEqual(await sample('w',0),{...hazy,site:'3'})
    await page.selectOption('#focus','brian')
    assert.deepEqual(await sample('w',0),{...hazy,site:'5'})
    const frame=await page.innerText('#position')
    await page.reload()
    await page.waitForSelector('#time:enabled')
    assert.deepEqual(await sample('w',0),{...hazy,site:'5'})
    assert.equal(await page.innerText('#position'),frame)
    await page.click('#mapOpen')
    await page.click('#mapEvents')
    await page.click('.stopPin[data-site="3"]')
    assert.equal(await page.inputValue('#eventPeriod'),'midday')
    await page.click('#mapEvents')
    await page.click('.stopPin[data-site="2"]')
    assert.deepEqual(await sample('w',0),hazy)
    await page.selectOption('#focus','house')
    assert.deepEqual(await sample('w',0),{...hazy,site:'3'})
    await page.emulateMedia({reducedMotion:'no-preference'})
    await page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      window.shots=[]
      field.parent.onAfterRender=(_,__,camera)=>shots.push({
        layer:document.querySelector('#layer').textContent,
        height:camera.position.y,clock:document.querySelector('#time').value
      })
    })
    await page.click('#mapOpen')
    await page.click('.stopPin[data-site="2"]')
    await page.waitForFunction(()=>document.querySelector('#position').textContent.includes('39.81300°'))
    await page.waitForTimeout(450)
    const shots=await page.evaluate(()=>shots)
    assert(shots.length>4 && shots.some(s=>s.height>210))
    assert(shots.every(s=>s.clock==='4.75' && !s.layer.includes('Warren')))
    assert.deepEqual(await sample('w',0),hazy)
    console.log('Menu, shortcuts, saved orbit, event preview and',shots.length,'local flight frames passed')
    assert.deepEqual(errors,[])
  }finally{
    // Chrome helpers can retain the Playwright pipe after disconnection.
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
