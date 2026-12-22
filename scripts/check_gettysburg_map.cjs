const assert=require('node:assert/strict')
const path=require('node:path')
const {chromium}=require('playwright')
const base=process.argv.find(a=>a.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const {surveyPoint,surveyPixel,width,depth}=await import('../parent-pwa/battles/survey.js')
  for(const [a,b,u,v] of [[1876,1116,2299,1617],[1147,2240,1635,3044],[708,677,1161,1087]]){
    const x=(a/3072-.5)*width,z=(b/3072-.5)*depth
    const [i,j]=surveyPixel(x,z),ground=surveyPoint(u,v)
    assert(Math.hypot(i-u,j-v)<.01)
    assert(Math.hypot(x-ground.x,z-ground.z)<.03)
  }
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1200,height:900},reducedMotion:'reduce'})
    page.setDefaultTimeout(180000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
    await page.goto(base+'?place=cemetery-ridge&day=2')
    await page.waitForSelector('#dates [aria-pressed=true]')
    if(process.argv.includes('--offline')){
      await page.evaluate(async()=>{
        await navigator.serviceWorker.register('../sw.js')
        await navigator.serviceWorker.ready
      })
      await page.context().setOffline(true)
      await page.reload()
    }
    for(const w of [1200,390]){
      await page.setViewportSize({width:w,height:w===390?844:900})
      await page.click('#mapOpen')
      const map=page.locator('#battlefield')
      await map.waitFor()
      const captures=[]
      for(const layer of ['Warren survey','2024 aerial']){
        await map.getByText(layer,{exact:true}).first().click()
        const safe=await page.evaluate(()=>{
          const box=document.querySelector('.mapFrame').getBoundingClientRect()
          const items=[...document.querySelectorAll('.stopPin')].map(n=>n.getBoundingClientRect())
          return items.length===7 && items.every((r,i)=>r.left>=box.left && r.right<=box.right &&
            r.top>=box.top && r.bottom<=box.bottom && items.every((s,j)=>i===j || s.left>=r.right ||
              s.right<=r.left || s.top>=r.bottom || s.bottom<=r.top))
        })
        assert(safe,'Marker clipped or overlapped')
        const image=await map.screenshot(process.argv.includes('--capture')?{
          path:path.resolve(__dirname,'../artifacts/gettysburg/map-'+w+'-'+layer.split(' ')[0]+'.png')}:{})
        assert(image.length>45000)
        captures.push(image)
      }
      assert(!captures[0].equals(captures[1]))
      for(const i of [0,4,1,5,3,6,2]){
        if(i!==0) await page.click('#mapOpen')
        await map.locator('[data-site="'+i+'"]').click()
        await map.waitFor({state:'hidden'})
        assert.equal(await page.inputValue('#place'),String(i))
        assert.equal(await page.innerText('#dates [aria-pressed=true]'),'Jul 2')
        assert.equal(await page.inputValue('#era'),'100')
      }
      console.log(w,'map layers and all seven locations passed')
    }
    await page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      window.buildings=field.parent.getObjectByName('Leister farm buildings')
      if(!buildings.visible || !buildings.getObjectByName('slate')) throw Error('Missing farm at Cemetery Ridge')
      window.fixed=buildings.parent.children.map(g=>[g,g.matrixWorld.clone()])
      const {groundCover}=await import('./landscape.js')
      window.coverVersion=groundCover.version
      window.groves=fixed.map(([g],i)=>{
        const plants=g.getObjectByName('Vegetation '+(i+1))
        if(!plants?.children.length || !plants.getObjectByName('branch0')) throw Error('Missing vegetation')
        return [plants,plants.matrixWorld.clone(),plants.children.map(o=>o.uuid)]
      })
      if(fixed.length!==5 || fixed.some(([g])=>!g.visible || !g.children.length)) throw Error('Missing permanent scenery')
    })
    await page.click('#flight')
    await page.waitForFunction(()=>!window.buildings.visible)
    await page.focus('canvas')
    // Pan from the actual ridge stop to the Leister farm in aerial steps.
    const {sites,project}=await import('../parent-pwa/battles/terrain.js')
    const {leister}=await import('../parent-pwa/battles/leister.js')
    const ridge=project(sites[2].lat,sites[2].lon),farm=project(leister.lat,leister.lon)
    const step=1450*.08
    for(const [key,metres] of [['d',farm.x-ridge.x],['w',ridge.z-farm.z]])
      for(let i=0;i<Math.round(metres/step);i++)await page.keyboard.press(key)
    await page.waitForFunction(()=>document.querySelector('#place').value==='3')
    const pos=await page.innerText('#position')
    assert(!pos.startsWith('39.81444° N'))
    assert.equal(await page.innerText('article h2'),'Lydia Leister House')
    assert.equal(await page.innerText('#dates [aria-pressed=true]'),'Jul 2')
    await page.click('#reset')
    await page.waitForFunction(()=>window.buildings.visible)
    assert(await page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      const {groundCover}=await import('./landscape.js')
      if(groundCover.version!==coverVersion || groundCover.image.depth!==8) throw Error('Ground cover rebuilt')
      for(const [plants,matrix,ids] of groves){
        if(!plants.matrixWorld.equals(matrix) || !plants.parent || plants.children.length!==ids.length ||
           plants.children.some((o,i)=>o.uuid!==ids[i]))throw Error('Vegetation changed on arrival')
      }
      return field.parent.getObjectByName('Leister farm buildings')===buildings && fixed.every(([g,m])=>g.parent===buildings.parent && g.visible && g.matrixWorld.equals(m))
    }))
    await page.locator('#dates').getByText('2024').click()
    await page.click('#mapOpen')
    await page.click('.stopPin[data-site="0"]')
    assert.equal(await page.inputValue('#era'),'0')
    await page.emulateMedia({reducedMotion:'no-preference'})
    await page.locator('#dates').getByText('Jul 2').click()
    await page.waitForFunction(()=>document.querySelector('#era').value==='100')
    await page.click('#mapOpen')
    await page.click('.stopPin[data-site="2"]')
    await page.waitForFunction(()=>document.querySelector('#layer').textContent.includes('Warren'))
    await page.waitForFunction(()=>document.querySelector('#layer').textContent.includes('Interpretation'))
    await page.waitForTimeout(1100)
    assert.match(await page.innerText('#position'),/39.81300° N · 77.23636° W/)
    assert.deepEqual(errors,[])
    console.log('Manual arrival, aerial comparison and animated descent passed')
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>process.stderr.write(String(e.stack??e)+'\n',()=>process.exit(1)))
