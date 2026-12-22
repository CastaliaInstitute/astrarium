const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1120,height:840}})
  const errors=[]
  page.setDefaultTimeout(60000)
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto('http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&detail=guidon&at=0')
  await page.waitForFunction(()=>document.querySelector('#focus').value==='guidon')
  const stats=await page.evaluate(async()=>{
    const {field,animateFigures}=await import('./scenery.js')
    const T=await import('../vendor/three.module.js')
    const group=field.getObjectByName('Union guidon'),flag=group.getObjectByName('Swallowtail')
    const p=flag.geometry.attributes.position
    const start=p.array.slice(),grip=field.getObjectByName('grip')
    const m=new T.Matrix4(),v=new T.Vector3(),b=new T.Vector3()
    // Other soldiers carry their rifles in both hands. Identify the
    // guidon bearer once, then follow that same grip through the clip.
    let bearer=-1
    for(let i=0;i<grip.count;i++){
      grip.getMatrixAt(i,m)
      if(v.set(-.03,-.075,0).applyMatrix4(m).distanceTo(group.position)<1e-6){
        if(bearer!==-1)throw Error('Duplicate guidon grips')
        bearer=i
      }
    }
    if(bearer===-1)throw Error('Missing guidon grip')
    let error=0,travel=0,gap=0
    for(let frame=1;frame<=144;frame++){
      animateFigures(frame/12)
      grip.getMatrixAt(bearer,m)
      gap=Math.max(gap,v.set(-.03,-.075,0).applyMatrix4(m).distanceTo(group.position))
      for(let j=0;j<=32;j++){
        let length=0
        for(let i=1;i<=56;i++){
          const idx=j*57+i
          length+=v.fromBufferAttribute(p,idx).distanceTo(b.fromBufferAttribute(p,idx-1))
          travel=Math.max(travel,Math.abs(start[idx*3+2]-v.z))
        }
        error=Math.max(error,Math.abs(length-1.016*(1-.34*(1-Math.abs(j/16-1)))))
      }
    }
    animateFigures(0)
    return {gap,travel,error,rewind:p.array.every((v,i)=>v===start[i]),shadow:flag.castShadow}
  })
  console.log(stats)
  assert(stats.gap<1e-6 && stats.travel>.12 && stats.error<1e-5 && stats.rewind && stats.shadow)
  for(const width of [1120,390]){
    await page.setViewportSize({width,height:840})
    await page.locator('#time').fill('3.5')
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    if(process.argv.includes('--capture'))await page.screenshot({path:'artifacts/gettysburg/guidon-'+width+'.jpg',quality:96})
    assert.match(await page.innerText('#story'),/34-star/)
  }
  await page.click('#dates button:nth-child(3)')
  assert.equal(await page.locator('#focus option[value=guidon]').count(),0)
  assert.deepEqual(errors,[])
 }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
