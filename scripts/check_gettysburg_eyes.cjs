const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1100,height:820},reducedMotion:'reduce'})
    page.setDefaultTimeout(90000)
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    const query=()=>new URL(page.url()).searchParams
    const ready=async()=>{
      await page.waitForSelector('#rankEye:visible')
      await page.evaluate(async()=>{
        const {field}=await import('./scenery.js')
        const scene=field.parent,draw=scene.onBeforeRender
        scene.onBeforeRender=function(renderer,world,camera,...args){
          window.rankCamera=camera
          return draw.call(this,renderer,world,camera,...args)
        }
      })
    }
    const snapshot=()=>page.evaluate(async()=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      const camera=window.rankCamera
      const {field,formationPositions}=await import('./scenery.js')
      const id=Number(new URL(location).searchParams.get('figure'))
      let n=0,body,eyes
      formationPositions((m,k,union,passage,source)=>{
        if(n++!==id)return
        body=[field.position.x+m[k+2],m[k+1],field.position.z-m[k]]
        if(source.gaze){
          const data=field.getObjectByName('globe').instanceMatrix.array
          const mid=axis=>source.gaze.reduce((a,b)=>a+data[16*b.index+axis]*.5,0)
          eyes=[field.position.x+mid(14),mid(13),field.position.z-mid(12)]
        }
      })
      return {body,eyes,pos:camera.position.toArray(),dir:camera.getWorldDirection(camera.position.clone()).toArray(),
        zoom:camera.zoom,near:camera.near}
    })
    const slider=page.locator('#time')
    for(const [id,side] of [[756,1],[1720,-1],[1919,1]]){
      await page.goto(base+'?place=cemetery-ridge&day=3&detail=formations&at=6&figure='+id)
      await ready()
      await page.click('#rankEye')
      const start=await snapshot()
      assert.equal(start.near,.225)
      assert(start.dir[0]*side>.91)
      assert(Math.hypot(start.pos[0]-start.body[0],start.pos[2]-start.body[2])<.55)
      assert(start.pos[1]-start.body[1]>1.2 && start.pos[1]-start.body[1]<1.87)
      if(process.argv.includes('--capture'))await page.locator('section').screenshot({path:'artifacts/gettysburg/eyes-'+id+'.jpg'})
      await slider.fill('17')
      const next=await snapshot()
      assert.equal(next.near,.225)
      if(id===1919){
        assert.deepEqual(next.pos,next.eyes)
        assert(next.pos[1]>start.pos[1]+.25)
      }
      // Blending dates should change only the scene, even from an
      // eye-level camera positioned on a soldier stepping over the wall.
      for(const value of ['58','0','100']){
        await page.fill('#era',value)
        assert.deepEqual(await snapshot(),next,'Camera jumped at '+value+'% for '+id)
      }
      if(side===1)assert(next.pos[0]>start.pos[0]+2)
      await slider.fill('6')
      assert.deepEqual(await snapshot(),start)
      if(id===756){
        await page.locator('section>canvas').press('ArrowRight')
        await page.waitForFunction(()=>new URL(location).searchParams.get('eyes')?.startsWith('-0.10000'))
        const turn=await snapshot()
        assert(turn.dir[2]-start.dir[2]>.08)
        await page.reload()
        await ready()
        await page.waitForFunction(()=>document.querySelector('#rankEye').getAttribute('aria-pressed')==='true')
        await slider.fill('6.05')
        await slider.fill('6')
        assert.deepEqual(await snapshot(),turn)
      }
      await page.click('#rankEye')
      assert.equal((await snapshot()).zoom,1)
      assert(!query().has('eyes'))
      await page.click('#backToRanks')
      await page.waitForSelector('#formationArrows:visible')
      assert(!await page.isVisible('#rankEye'))
      assert(!query().has('figure'))
    }
    assert.deepEqual(errors,[])
    console.log('Marcher, defender, foreground eye centers, climb, pan, reload, rewind and map return passed')
  }finally{
    // Release the WebGL context before closing the browser process.
    await Promise.all(browser.contexts().map(context=>context.close()))
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
