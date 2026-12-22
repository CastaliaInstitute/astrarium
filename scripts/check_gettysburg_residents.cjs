// Follow all three civilian chapters in the live viewer, sampling the
// animated hand and the handle independently at 24 Hz.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const base=process.argv.find(a=>a.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1180,height:790},reducedMotion:'reduce'})
    page.setDefaultTimeout(240000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto(base+'?place=town-square&day=1&detail=residents')
    await page.waitForFunction(()=>document.querySelector('#focus').value==='residents')
    for(const day of [1,2,3]){
      await page.locator('#dates').getByText('Jul '+day).click()
      await page.selectOption('#focus','residents')
      const stats=await page.evaluate(async day=>{
        const {field,animateFigures}=await import('./scenery.js')
        const T=await import('../vendor/three.module.js')
        const get=name=>field.getObjectByName(name)
        const skirt=get('skirt'),grip=get('grip'),pole=get('pole')
        const pose=skirt.geometry.attributes.stepPose
        const handles=[],m=new T.Matrix4(),p=new T.Vector3(),q=new T.Vector3()
        for(let i=0;i<pole.count;i++){
          pole.getMatrixAt(i,m)
          if(Math.abs(p.setFromMatrixScale(m).y-.125)<.00001) handles.push(i)
        }
        const start=()=>[...pose.array,...pole.instanceMatrix.array,...skirt.instanceMatrix.array]
        const initial=start()
        const marks=get('Street impressions')
        let impressions=0
        let error=0,min=Infinity,changes=0
        for(let frame=0;frame<=288;frame++){
          animateFigures(frame/24)
          if(marks.count<impressions)throw Error('Footprint sequence reversed')
          impressions=marks.count
          if(Math.abs(pose.getX(0))>.01) changes++
          for(let i=0;i<handles.length;i++){
            grip.getMatrixAt(i,m)
            p.set(-.03,-.075,0).applyMatrix4(m)
            pole.getMatrixAt(handles[i],m)
            q.set(0,0,0).applyMatrix4(m)
            error=Math.max(error,p.distanceTo(q))
          }
          const bodies=[]
          for(const mesh of [get('shirt'),get('bodice'),get('tunic')].filter(Boolean)) for(let j=0;j<mesh.count;j++){
            mesh.getMatrixAt(j,m)
            bodies.push(new T.Vector3().setFromMatrixPosition(m))
          }
          const street=bodies.filter(p=>p.x>28)
          if(street.length!==[6,4,5][day-1])
            throw Error('Missing York Street pedestrians')
          if(street.some(p=>Math.abs(p.z)>5.28))throw Error('Resident reached hitching rail')
          for(const [i,a] of bodies.entries()) for(const b of bodies.slice(0,i))
            min=Math.min(min,Math.hypot(a.x-b.x,a.z-b.z))
        }
        animateFigures(0)
        const end=start()
        if(marks.count!==0 || impressions!==marks.instanceMatrix.count)throw Error('Unexpected footprint count')
        return {impressions,soldiers:get('tunic')?.count??0,count:skirt.count,grips:grip.count,handles:handles.length,error,min,changes,
          rewind:initial.every((v,i)=>end[i]===v)}
      },day)
      console.log(day,stats)
      assert(stats.impressions>100)
      assert.equal(stats.soldiers,day===1?18:0)
      assert.equal(stats.count,[9,6,7][day-1])
      assert(stats.grips===2 && stats.handles===2 && stats.error<.00002)
      assert(stats.changes>140 && stats.rewind && stats.min>1.05)
      if(process.argv.includes('--capture')){
        await page.locator('#time').fill('4')
        await page.click('#expand')
        await page.waitForFunction(()=>document.querySelector('canvas').clientHeight===innerHeight)
        await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/residents-'+day+'.jpg'),quality:94})
        await page.click('#restore')
        await page.waitForFunction(()=>!document.fullscreenElement)
      }
    }
    await page.goto(base+'?place=town-square&day=1&detail=withdrawal&at=4')
    await page.waitForFunction(()=>document.querySelector('#focus').value==='withdrawal')
    for(const width of [1180,390]){
      await page.setViewportSize({width,height:820})
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
      if(process.argv.includes('--capture'))await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/withdrawal-'+width+'.jpg'),quality:94})
    }
    assert.deepEqual(errors,[])
  }finally{
    await Promise.all(browser.contexts().map(context=>context.close()))
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>process.stderr.write(String(e.stack??e)+'\n',()=>process.exit(1)))
