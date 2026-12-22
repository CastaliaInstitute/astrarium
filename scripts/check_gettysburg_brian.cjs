const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
  const {brian,brianBarn,brianShed,yardTrees,brianFarm,brianGrove,brianLosses,groveTrees}=await import('../parent-pwa/battles/brian.js')
  const {buildings}=await import('../parent-pwa/battles/walk.js')
  const {blocked}=buildings(Array.from({length:5},(_,i)=>({x:i*1000,z:0})))
  for(const lot of [brian,brianBarn,brianShed,...yardTrees])assert(blocked(lot.x+3000,lot.z))
  assert(!blocked(brian.x+3000,brian.z+4))
  assert.equal(groveTrees.length,82)
  for(const tree of groveTrees){
    assert(blocked(tree.x+3000,tree.z))
    assert(Math.hypot(tree.u,tree.v)>=11)
  }
  assert.equal(yardTrees.length,4)
  for(let i=0;i<45;i++)assert(!blocked(brian.x+3000,brian.z+3.1+i*.2),'Door path blocked')
  const shedRoof=[]
  const panes=[]
  brianFarm((key,...values)=>{
    assert(values.every(Number.isFinite))
    if(key==='pane')panes.push(values)
    if(key==='shingle' && Math.abs(values[3]-brianShed.z)<.1 && Math.abs(values[1]-brianShed.x)<2)shedRoof.push(values)
  },()=>170)
  assert.equal(shedRoof.length,18)
  for(const sign of [-1,1])assert.equal(shedRoof.filter(p=>Math.sign(p[9])===sign).length,9)
  assert.equal(panes.length,4)
  assert.equal(panes.filter(([,x])=>x>brian.x+brian.width/2).length,2)
  assert.equal(panes.filter(([,,,z])=>z>brian.z+brian.depth/2).length,2)
  function yard(){
    const shrubs=[]
    brianGrove((key,...values)=>{
      assert(values.every(Number.isFinite))
      const [,x,y,z]=values
      if(key.startsWith('branch') && y<172){
        assert(Math.abs(x-brian.x)>1 || z-brian.z<0 || z-brian.z>9)
        shrubs.push(values)
      }
    },()=>170,(...args)=>assert(args.every(Number.isFinite)))
    return shrubs
  }
  const shrubs=yard()
  assert(shrubs.length>0)
  assert.deepEqual(yard(),shrubs)
  assert(!brianLosses(2,1560))
  assert(!brianLosses(3,825))
  assert(brianLosses(3,1215))
  const broken=[]
  brianFarm((key,...values)=>{
    assert(values.every(Number.isFinite))
    if(key==='planks' && values[5]===.047)broken.push(values)
  },()=>170,true)
  assert(new Set(broken.map(piece=>piece[8])).size===8,'Debris lost its rotation')
  for(const lot of [brian,brianBarn])assert(broken.some(([,x])=>Math.abs(x-lot.x)<7))
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1120,height:820},reducedMotion:'reduce'})
    page.setDefaultTimeout(180000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const base=process.argv.find(v=>v.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    await page.goto(base+'?place=leister-house&day=1&detail=brian')
    await page.waitForFunction(()=>document.querySelector('#focus').value==='brianHome')
    assert.equal(await page.inputValue('#place'),'5')
    assert.equal(new URL(page.url()).searchParams.get('place'),'brian-farm')
    assert.equal(new URL(page.url()).searchParams.get('detail'),'brianHome')
    await page.evaluate(async()=>{await navigator.serviceWorker.register('../sw.js');await navigator.serviceWorker.ready})
    await page.context().setOffline(true)
    await page.reload()
    await page.waitForFunction(()=>document.querySelector('#focus').value==='brianHome')
    for(const width of [1120,390]){
      await page.setViewportSize({width,height:820})
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
      assert.match(await page.textContent('#position'),/39.81558° N · 77.23519° W/)
      assert.equal(await page.textContent('main h2'),'Abraham Brian Farm')
      assert(await page.isHidden('#survey'))
      assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
      if(process.argv.includes('--capture'))await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/brian-'+width+'.jpg'),quality:94})
    }
    await page.selectOption('#focus','house')
    assert(await page.isVisible('#survey'))
    await page.goto(base+'?place=brian-farm&day=1&view=aerial')
    await page.click('#return1863')
    assert.equal(await page.inputValue('#place'),'5')
    const texts=new Set()
    for(const day of [1,2,3]){
      await page.locator('#dates').getByText('Jul '+day).click()
      texts.add(await page.textContent('#story'))
    }
    assert.equal(texts.size,3)
    for(const choice of ['brianLot','brianBarn','brianHome','brianGrove']){
      await page.selectOption('#focus',choice)
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
      assert.equal(new URL(page.url()).searchParams.get('detail'),choice)
      if(process.argv.includes('--capture'))await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/'+choice+'.jpg'),quality:94})
    }
    await page.reload()
    await page.waitForFunction(()=>document.querySelector('#focus').value==='brianGrove')
    await page.setViewportSize({width:1120,height:820})
    await page.click('#walk')
    if(process.argv.includes('--capture'))await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/brian-grove-walk.jpg'),quality:95})
    await page.focus('canvas')
    await page.keyboard.press('w')
    assert.equal(await page.inputValue('#place'),'5')
    await page.goto(base+'?place=brian-farm&day=1&detail=brianPhoto')
    const dialog=page.locator('#brianPlate')
    await dialog.waitFor()
    const sizes=await dialog.locator('img').evaluateAll(async images=>{
      await Promise.all(images.map(img=>img.decode()))
      return images.map(img=>[img.naturalWidth,img.naturalHeight])
    })
    assert.deepEqual(sizes,[[1024,1024],[1024,1024]])
    for(const width of [390,1120]){
      await page.setViewportSize({width,height:width===390?844:900})
      assert(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth))
      if(process.argv.includes('--capture'))await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/brian-photo-'+width+'.jpg'),quality:94})
    }
    await page.keyboard.press('Escape')
    await page.waitForFunction(()=>!new URL(location.href).searchParams.has('detail'))
    assert.equal(await page.inputValue('#place'),'5')
    assert.match(await page.textContent('#brianCaption'),/before damage/)
    await page.locator('#dates').getByText('Jul 3').click()
    await page.selectOption('#focus','brianPhoto')
    await dialog.waitFor()
    await page.locator('#brianRender').evaluate(img=>img.decode())
    assert.match(await page.textContent('#brianCaption'),/estimated damage/)
    if(process.argv.includes('--capture'))await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/brian-losses.jpg'),quality:96})
    await page.keyboard.press('Escape')
    await page.locator('#dates').getByText('Jul 2').click()
    assert.match(await page.textContent('#brianCaption'),/before damage/)
    assert.deepEqual(errors,[])
    console.log('Brian farm position, buildings, offline desktop, mobile and return passed')
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
