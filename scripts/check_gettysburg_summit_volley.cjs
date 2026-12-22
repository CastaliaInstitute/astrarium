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
    await page.addInitScript(()=>{
      window.reports=0
      const start=AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start=function(...args){
        if(Math.abs(this.buffer.duration-.72)<.001)window.reports++
        return start.apply(this,args)
      }
    })
    await page.goto(base+'?place=little-round-top&day=2&detail=summit&at=2.51')
    await page.waitForFunction(()=>document.querySelector('#focus').value==='summit')
    if(process.argv.includes('--capture'))await page.locator('section').screenshot({path:'artifacts/gettysburg/summit-volley.jpg',quality:95})
    const results=await page.evaluate(async()=>{
      const {field,animateFigures,fieldShots}=await import('./scenery.js')
      const {environment}=await import('./ambience.js')
      const T=await import('../vendor/three.module.js')
      const rifle=field.getObjectByName('carriedArm'),smoke=field.getObjectByName('Summit smoke')
      const light=field.getObjectByName('Summit flash'),matrix=new T.Matrix4()
      const rocks=field.children.filter(m=>m.name.startsWith('fieldstone'))
      const snapshot=()=>{
        animateFigures(2.51)
        return JSON.stringify([rifle.instanceMatrix.array,smoke.instanceMatrix.array,light.intensity])
      }
      const initial=snapshot()
      // Summit guards are built first. Sample the entire carry, including
      // the descent into cover after each shot and the quiet intervals.
      const guards=22,sole=field.getObjectByName('sole'),coat=field.getObjectByName('tunic')
      const planted=sole.instanceMatrix.array.slice(0,guards*2*16)
      const ranges=Array.from({length:guards},()=>new T.Box3())
      const ray=new T.Raycaster(),position=new T.Vector3()
      field.updateMatrixWorld()
      for(let frame=0;frame<=288;frame++){
        animateFigures(frame/24)
        if(!planted.every((v,i)=>v===sole.instanceMatrix.array[i]))throw Error('Boot moved at frame '+frame)
        for(let i=0;i<guards;i++){
          coat.getMatrixAt(i,matrix)
          ranges[i].expandByPoint(position.setFromMatrixPosition(matrix))
          rifle.getMatrixAt(i,matrix)
          matrix.premultiply(field.matrixWorld)
          ray.ray.origin.set(0,-.60,0).applyMatrix4(matrix)
          ray.ray.direction.set(0,1,0).transformDirection(matrix)
          ray.far=position.set(0,.84,0).applyMatrix4(matrix).distanceTo(ray.ray.origin)
          if(ray.intersectObjects(rocks).length)throw Error('Rock contact at guard '+i+' frame '+frame)
        }
      }
      const dips=ranges.filter(box=>box.max.y-box.min.y>.15).length
      const shots=fieldShots.map(({time,axis,point,weapon},i)=>{
        animateFigures(time)
        rifle.getMatrixAt(weapon,matrix)
        const muzzle=new T.Vector3(0,.84,0).applyMatrix4(matrix)
        const ray=new T.Raycaster(muzzle.clone().addScaledVector(axis,-1.44).applyMatrix4(field.matrixWorld),
          axis.clone().transformDirection(field.matrixWorld),0,1.8)
        const puff=age=>{
          animateFigures(time+age)
          smoke.getMatrixAt(i*3,matrix)
          return new T.Vector3().setFromMatrixPosition(matrix).sub(point)
        }
        const offset=puff(.001).length()
        puff(.031)
        const lit=light.intensity>0 && light.position.distanceTo(point)<.001 && smoke.instanceColor.getX(i*3)>1
        const drift=puff(.35).dot(axis)
        return {offset,lit,drift,clear:rocks.length>0 && !ray.intersectObjects(rocks).length,
          error:muzzle.distanceTo(point),faded:!light.intensity && smoke.geometry.attributes.billowWeight.getX(i*3)>0}
      })
      animateFigures(0)
      const reset=!smoke.count && !light.intensity
      const restored=initial===snapshot()
      document.querySelector('#firingFlashes').click()
      const disabled=!light.intensity && smoke.count>0 && smoke.instanceColor.getX(0)<1
      const button=document.createElement('button')
      const sound=environment([button],()=>{},fieldShots)
      const camera=new T.PerspectiveCamera()
      camera.position.copy(fieldShots[0].world)
      camera.position.y=fieldShots[0].point.y
      const tick=(t,continuous)=>sound(6,2,t,camera,null,1,true,null,continuous)
      button.click()
      tick(2,false)
      tick(2.6,false)
      const quiet=reports===0
      tick(0,false)
      for(let t=.4;t<11;t+=.4)tick(t,true)
      button.click()
      return {dips,shots,reset,restored,disabled,quiet,reports}
    })
    console.log(results)
    assert(results.dips>=11)
    assert.equal(results.shots.length,6)
    for(const s of results.shots)assert(s.clear && s.lit && s.faded && s.offset<.03 && s.error<.00002 && s.drift>.15)
    assert(results.reset && results.restored && results.disabled && results.quiet)
    assert.equal(results.reports,6)
    await page.selectOption('#moment','morning')
    assert(await page.evaluate(async()=>{
      const {field,fieldShots}=await import('./scenery.js')
      return !fieldShots.length && !field.getObjectByName('Summit smoke') && !field.getObjectByName('Summit flash')
    }))
    assert.deepEqual(errors,[])
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
