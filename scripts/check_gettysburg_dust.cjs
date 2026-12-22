const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({reducedMotion:'reduce'})
    page.setDefaultTimeout(90000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto((process.argv[2]||'http://127.0.0.1:8764/battles/')+'?place=cemetery-ridge&day=3&detail=wall&at=4')
    await page.waitForSelector('#moment:visible')
    let seam
    for(const period of ['featured','crossing']){
      await page.selectOption('#moment',period)
      const result=await page.evaluate(async()=>{
        const {field,animateFigures}=await import('./scenery.js')
        const dust=field.getObjectByName('Path dust'),sole=field.getObjectByName('sole')
        const T=await import('../vendor/three.module.js')
        const m=new T.Matrix4(),p=new T.Vector3(),q=new T.Vector3()
        let max=0,nearest=0,contacts=0
        function sample(t){
          animateFigures(t)
          const frame=[]
          for(let i=0;i<dust.count;i++){
            dust.getMatrixAt(i,m)
            p.setFromMatrixPosition(m)
            const size=m.elements[0]
            frame.push([p.x,p.y,p.z,size])
            if(size<.30){
              let gap=Infinity
              for(let j=0;j<sole.count;j++){
                sole.getMatrixAt(j,m)
                q.setFromMatrixPosition(m)
                gap=Math.min(gap,Math.hypot(q.x-p.x,q.z-p.z))
              }
              nearest=Math.max(nearest,gap)
              contacts++
            }
          }
          max=Math.max(max,frame.length)
          return frame
        }
        const start=sample(0)
        for(let i=1;i<240;i++)sample(i/20)
        const end=sample(12)
        return {start,end,max,contacts,nearest,rewind:JSON.stringify(sample(0))===JSON.stringify(start)}
      })
      console.log(period,result.contacts,"sampled contacts, maximum horizontal offset",result.nearest)
      assert(result.max>0 && result.contacts>0 && result.nearest<.04 && result.rewind)
      if(seam){
        assert(seam.length>0)
        assert.deepEqual(result.start,seam)
      }
      seam=result.end
    }
    await page.selectOption('#moment','evening')
    assert(await page.evaluate(async()=>!(await import('./scenery.js')).field.getObjectByName('Path dust')))
    assert.deepEqual(errors,[])
  }finally{
    await Promise.all(browser.contexts().map(context=>context.close()))
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
