const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:1160,height:860},reducedMotion:'reduce'})
    page.setDefaultTimeout(90000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    if(process.argv.includes('--slow'))await page.addInitScript(()=>{
      const frame=window.requestAnimationFrame.bind(window)
      window.longFrames=0
      window.requestAnimationFrame=callback=>{
        if(callback.name!=='animate' || document.querySelector('#run')?.textContent!=='Pause')return frame(callback)
        const then=performance.now()
        return setTimeout(()=>frame(t=>{
          if(t-then>650)window.longFrames++
          callback(t)
        }),740)
      }
    })
    await page.addInitScript(()=>{
      window.reports=0
      const start=AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start=function(...args){
        if(Math.abs(this.buffer.duration-.72)<.001)window.reports++
        return start.apply(this,args)
      }
    })
    await page.goto(base+'?place=cemetery-ridge&day=3&detail=ridgeVolley&at=4.75')
    await page.waitForFunction(()=>document.querySelector('#focus').value==='ridgeVolley')
    assert.match(await page.innerText('#story'),/illustrative/)
    const stats=await page.evaluate(async()=>{
      const {field,animateFigures,fieldShots}=await import('./scenery.js')
      const T=await import('../vendor/three.module.js')
      const mesh=name=>field.getObjectByName(name)
      const rifle=mesh('carriedArm'),smoke=mesh('Wall volley'),wagon=mesh('canvas')
      const matrix=new T.Matrix4(),p=new T.Vector3()
      const sample=()=>[...rifle.instanceMatrix.array,...smoke.instanceMatrix.array,
        ...smoke.geometry.attributes.billowWeight.array,...field.children.find(m=>m.name==='neck' && m.isInstancedMesh).instanceMatrix.array]
      animateFigures(4.75)
      const first=sample()
      wagon.getMatrixAt(0,matrix)
      const east=matrix.elements[14]
      let muzzle=0,origin=0,drift=0,world=0
      for(const [i,{time,point,world:source}] of fieldShots.entries()){
        animateFigures(time)
        rifle.getMatrixAt(i,matrix)
        muzzle=Math.max(muzzle,p.set(0,.84,0).applyMatrix4(matrix).distanceTo(point))
        world=Math.max(world,field.localToWorld(point.clone()).distanceTo(source))
        animateFigures(time+.001)
        smoke.getMatrixAt(i*3,matrix)
        origin=Math.max(origin,p.setFromMatrixPosition(matrix).distanceTo(point))
        animateFigures(time+2)
        smoke.getMatrixAt(i*3,matrix)
        drift=Math.max(drift,p.setFromMatrixPosition(matrix).distanceTo(point))
      }
      animateFigures(12)
      const end=smoke.count
      animateFigures(4.75)
      const restored=sample().every((n,i)=>n===first[i])
      return {muzzle,world,origin,drift,east,end,restored,count:fieldShots.length}
    })
    console.log(stats)
    assert(stats.count===5 && stats.east>60 && stats.end===0 && stats.restored)
    assert(stats.world<.0001 && stats.muzzle<.0001 && stats.origin<.03 && stats.drift>1)
    for(const width of [1160,390]){
      await page.setViewportSize({width,height:860})
      await page.waitForTimeout(300)
      if(process.argv.includes('--capture'))await page.screenshot({path:'artifacts/gettysburg/volley-'+width+'.jpg',quality:95})
    }
    await page.click('header .ambience')
    await page.locator('#time').fill('3')
    assert.equal(await page.evaluate(()=>reports),0)
    await page.click('#run')
    await page.waitForFunction(()=>document.querySelector('#time').valueAsNumber>6)
    await page.locator('#time').fill('4')
    assert.equal(await page.evaluate(()=>reports),stats.count)
    if(process.argv.includes('--slow')){
      const longFrames=await page.evaluate(()=>window.longFrames)
      console.log(longFrames,'slow frames')
      assert(longFrames>=4)
    }
    await page.selectOption('#focus','wagon')
    assert.equal(new URL(page.url()).searchParams.get('detail'),'wagon')
    if(process.argv.includes('--capture'))await page.screenshot({path:'artifacts/gettysburg/ridge-wagon.jpg',quality:95})
    await page.selectOption('#moment','crossing')
    assert(await page.evaluate(async()=>{
      const {field,fieldShots}=await import('./scenery.js')
      return !fieldShots.length && !field.getObjectByName('Wall volley')
    }))
    assert.deepEqual(errors,[])
    console.log('Five reports, quiet seek, parked team and wall crossing passed')
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
