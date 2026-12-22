const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1080,height:790},reducedMotion:'no-preference'})
    page.setDefaultTimeout(240000)
    const errors=[]
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.on('pageerror',e=>errors.push(e.message))
    const base=process.argv.find(a=>a.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    await page.goto(base+'?chapter=across-fields&at=8.25')
    const bar=page.locator('#storyTime')
    await bar.waitFor()
    const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    const frame=async()=>{
      await page.mouse.move(1,1)
      await settle()
      return page.locator('canvas').screenshot()
    }
    assert.equal(await bar.inputValue(),'236.25')
    // Compare the camera and all crowd transforms independently of rasterization.
    const sceneState=()=>page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      const crowd=field.getObjectByName('Distant figures')
      const camera=await new Promise(resolve=>{
        const scene=field.parent,original=scene.onAfterRender
        scene.onAfterRender=function(renderer,s,c){
          original.apply(this,arguments)
          scene.onAfterRender=original
          resolve([...c.matrixWorld.elements,...c.projectionMatrix.elements])
        }
        document.querySelector('#storyTime').dispatchEvent(new Event('input'))
      })
      const state=new Float32Array([...crowd.instanceMatrix.array,
        ...['leftPose','rightPose','posture','gesture','bearing'].flatMap(id=>Array.from(crowd.geometry.attributes[id].array))])
      // Compare the generated foliage before the renderer filters it at
      // distant silhouettes. A small coverage change can cross alphaTest.
      const {leaves}=await import('./foliage.js')
      const atlas=leaves.map.image
      const rgba=atlas.getContext('2d').getImageData(0,0,atlas.width,atlas.height).data
      const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)))
      const [pose,canopy]=await Promise.all([digest(state),digest(rgba)])
      return {camera,pose,canopy}
    })
    const first=await frame()
    const baseline=await sceneState()
    await page.click('#expand')
    await page.waitForSelector('#cinema #storyTime:visible')
    assert(await page.isHidden('#fullComparison'))
    await page.click('#cinemaPlay')
    await page.waitForFunction(()=>document.querySelector('#time').valueAsNumber>8.35)
    const rect=await bar.boundingBox()
    await page.mouse.move(rect.x+rect.width*243/Number(await bar.getAttribute("max")),rect.y+rect.height/2)
    await page.mouse.down()
    await page.mouse.move(rect.x+rect.width*246/Number(await bar.getAttribute("max")),rect.y+rect.height/2,{steps:3})
    await page.mouse.up()
    await settle()
    assert.equal(await page.innerText('#cinemaPlay'),'Resume')
    const url=new URL(page.url())
    assert.equal(url.searchParams.get('chapter'),'at-the-wall')
    assert(Math.abs(Number(url.searchParams.get('at'))+240-Number(await bar.inputValue()))<.001)
    assert.match(await page.textContent('#narrative'),/stone wall/)
    await bar.fill('256.5')
    assert.equal(new URL(page.url()).searchParams.get('chapter'),'wall-fire')
    assert.match(await page.textContent('#narrative'),/smoke/)
    await bar.fill('268.5')
    assert.equal(new URL(page.url()).searchParams.get('chapter'),'over-the-wall')
    assert.match(await page.textContent('#narrative'),/Armistead/)
    await bar.fill('18.25')
    assert.match(await page.textContent('#story'),/wagon/)
    await page.click('#restore')
    await page.waitForSelector('#journey #storyTime:visible')
    await bar.fill('236.25')
    assert(first.equals(await frame()),'Camera or visible frame changed after reverse seek')
    await page.reload()
    await bar.waitFor()
    assert.equal(await bar.inputValue(),'236.25')
    const reopened=await frame()
    assert.deepEqual(await sceneState(),baseline)
    // Measure fresh-context color drift separately from exact in-context rewind.
    const delta=await page.evaluate(async data=>{
      const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
      const pixels=[]
      for(const png of data){
        const image=await createImageBitmap(await(await fetch('data:image/png;base64,'+png)).blob())
        if(pixels.length && (ctx.canvas.width!==image.width || ctx.canvas.height!==image.height))throw Error('Reopened size changed')
        ctx.canvas.width=image.width
        ctx.canvas.height=image.height
        ctx.drawImage(image,0,0)
        pixels.push(ctx.getImageData(0,0,image.width,image.height).data)
      }
      let changed=0,max=0,squared=0
      for(let i=0;i<pixels[0].length;i++){
        const d=Math.abs(pixels[0][i]-pixels[1][i])
        squared+=d*d
        if(d)changed++
        max=Math.max(max,d)
      }
      return {changed,max,squared}
    },[first,reopened].map(b=>b.toString('base64')))
    console.log('Reopened color channels',delta)
    // Fresh Chrome contexts repeatedly differed on 17 channels, by up to
    // 3/255. Permit that peak only for sparse drift. Keep the total squared
    // error below 100 and require exact rewind and scene state above.
    const sparseDrift=delta.max===3 && delta.changed<=25
    assert((delta.max<=2 || sparseDrift) && delta.squared<100,'Reopened frame changed')
    await bar.fill('312')
    assert.equal(await page.inputValue('#time'),'12')
    await page.click('#tour')
    await page.waitForFunction(()=>document.querySelector('#chapters').selectedIndex===0)
    await page.click('#tour')
    assert.equal(new URL(page.url()).searchParams.get('chapter'),'farm-morning')
    assert.deepEqual(errors,[])
    console.log('Full-screen dragging, cross-day rewind, reload and restart passed')
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
