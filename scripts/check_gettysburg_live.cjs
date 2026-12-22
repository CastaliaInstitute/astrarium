const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:844},reducedMotion:'reduce'})
    page.setDefaultTimeout(45000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.addInitScript(()=>{
      // A synthetic canvas stream exercises video playback and cleanup
      // without opening any camera, microphone or other physical device.
      window.requests=[]
      window.tracks=[]
      window.answer='granted'
      navigator.mediaDevices.getUserMedia=async options=>{
        requests.push(options)
        if(answer==='denied')throw new DOMException('Denied','NotAllowedError')
        if(answer==='wait')await new Promise(r=>window.finish=r)
        const source=document.createElement('canvas')
        source.width=400
        source.height=320
        const ctx=source.getContext('2d')
        const stream=source.captureStream(12)
        const track=stream.getVideoTracks()[0]
        tracks.push(track)
        const tick=setInterval(()=>{
          if(track.readyState==='ended')return clearInterval(tick)
          ctx.fillStyle='#174965'
          ctx.fillRect(0,0,400,320)
          ctx.fillStyle='white'
          ctx.font='bold 16px system-ui'
          ctx.fillText('Simulated camera',122,165)
        },100)
        return stream
      }
    })
    await page.goto(base+'?place=cemetery-ridge&day=3&view=walk&pose=317,782,1.202,.075')
    const toggle=page.locator('#liveCamera'),mix=page.locator('#liveMix')
    await toggle.waitFor()
    const live=()=>page.evaluate(()=>tracks.filter(t=>t.readyState==='live').length)
    assert.equal(await page.evaluate(()=>requests.length),0)
    const start=async()=>{
      await toggle.click()
      await mix.waitFor()
      assert.equal(await live(),1)
      assert(await page.isVisible('#liveFeed'))
      assert.equal(await mix.inputValue(),'50')
    }
    await page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      let scene=field
      while(scene.parent)scene=scene.parent
      const old=scene.onBeforeRender
      scene.onBeforeRender=function(r,s,c,...rest){
        window.testCamera=c
        window.projection={fov:c.fov,aspect:c.aspect,eye:c.position.toArray()}
        old.call(this,r,s,c,...rest)
      }
    })
    await start()
    assert.deepEqual(await page.evaluate(()=>[requests[0].video.facingMode,requests[0].audio]),[{exact:'environment'},false])
    assert.equal(await page.evaluate(()=>document.querySelector('#liveFeed').videoWidth),400)
    for(const value of ['0','100','45']){
      await mix.fill(value)
      assert.equal(await page.locator('section canvas').evaluate(c=>c.style.opacity),String(+value/100))
    }
    if(process.argv.includes('--capture'))await page.screenshot({path:'artifacts/gettysburg/live-compare.jpg',quality:95})
    await page.focus('section canvas')
    await page.keyboard.press('+')
    await page.waitForFunction(()=>window.projection?.fov<52)
    const lens=()=>page.evaluate(()=>Math.tan(projection.fov*Math.PI/360)/Math.min(1,1.25/projection.aspect))
    const matched=await lens(),eye=await page.evaluate(()=>projection.eye)
    await page.click('#expand')
    assert(await page.isHidden('#fullComparison'))
    assert(await mix.isVisible() && await toggle.isVisible() && !await page.isVisible('#travel'))
    const overlay=page.locator('#alignment')
    await page.click('#alignView')
    await overlay.waitFor()
    assert.equal(await mix.inputValue(),'100')
    const {width,height}=await overlay.boundingBox()
    const a={x:Math.round(width*.3),y:Math.round(height*.42)}
    const b={x:Math.round(width*.7),y:Math.round(height*.55)}
    const pairs=[{x:a.x-26,y:a.y+23},{x:b.x+22,y:b.y-7}]
    await page.evaluate(async points=>{
      const T=await import('../vendor/three.module.js')
      const {width,height}=document.querySelector('#alignment').getBoundingClientRect()
      window.targets=points.map(({x,y})=>new T.Vector3(2*x/width-1,1-2*y/height,.5).unproject(testCamera))
    },[a,b])
    await overlay.click({position:a})
    await overlay.click({position:{x:a.x+4,y:a.y}})
    assert.match(await page.innerText('#alignHint'),/farther from/)
    await overlay.click({position:b})
    assert.equal(await mix.inputValue(),'0')
    await overlay.click({position:pairs[0]})
    if(process.argv.includes('--capture'))await page.screenshot({path:'artifacts/gettysburg/live-match.jpg',quality:95})
    await overlay.click({position:pairs[1]})
    await page.waitForFunction(()=>window.projection.fov<43)
    const error=await page.evaluate(({width,height,pairs})=>Math.max(...targets.map((t,i)=>{
      const p=t.clone().project(testCamera)
      return Math.hypot((p.x+1)*width/2-pairs[i].x,(1-p.y)*height/2-pairs[i].y)
    })),{width,height,pairs})
    console.log('Landmark reprojection error in pixels',error)
    assert(error<1)
    assert(!new URL(page.url()).searchParams.has('pose'))
    assert.deepEqual(await page.evaluate(()=>projection.eye),eye)
    await page.click('#undoView')
    assert.equal(await mix.inputValue(),'45')
    await page.waitForFunction(expected=>Math.abs(Math.tan(projection.fov*Math.PI/360)-expected)<.0001,matched)
    await page.click('#alignView')
    await page.click('#cancelAlign')
    assert(!await overlay.isVisible())
    await page.click('#alignView')
    await overlay.click({position:a})
    await page.setViewportSize({width:844,height:390})
    await overlay.waitFor({state:'hidden'})
    assert.equal(await mix.inputValue(),'45')
    await page.waitForFunction(()=>projection.aspect>2)
    assert(Math.abs(await lens()-matched)<.00001,'Lens shifted after landscape crop')
    assert.deepEqual(await page.evaluate(()=>projection.eye),eye)
    await page.setViewportSize({width:390,height:844})
    await page.waitForFunction(()=>projection.aspect<.6)
    assert(Math.abs(await lens()-matched)<.00001,'Lens shifted after portrait crop')
    await page.click('#restore')
    await toggle.click()
    assert.equal(await live(),0)
    await page.waitForFunction(()=>projection.fov===52)
    assert.equal(await page.locator('section canvas').evaluate(c=>c.style.opacity),'')
    await page.evaluate(()=>window.answer='wait')
    await toggle.click()
    await toggle.click()
    await page.evaluate(()=>finish())
    await page.waitForFunction(()=>tracks.length===2)
    assert.equal(await live(),0)
    await page.evaluate(()=>window.answer='denied')
    await toggle.click()
    await page.waitForFunction(()=>document.querySelector('#liveStatus').textContent.includes('declined'))
    await page.evaluate(()=>window.answer='granted')
    await start()
    await page.click('#alignView')
    await toggle.click()
    assert.equal(await live(),0)
    assert(!await overlay.isVisible())
    await start()
    await page.click('#mapOpen')
    assert.equal(await live(),0)
    await page.keyboard.press('Escape')
    await start()
    await page.locator('#era').fill('0')
    await toggle.waitFor({state:'hidden'})
    assert.equal(await live(),0)
    await page.locator('#era').fill('100')
    await start()
    await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')))
    assert.equal(await live(),0)
    assert.deepEqual(errors,[])
    console.log('Opt-in rear video, blending, full view, cancellation, denial, map, era and page cleanup passed')
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
