const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1120,height:840},reducedMotion:'reduce'})
    page.setDefaultTimeout(240000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    await page.goto(base+'?place=cemetery-ridge&day=3&detail=angle&at=0')
    await page.waitForFunction(()=>document.querySelector('#focus').value==='angle')
    const stories=new Set()
    const seek=async t=>page.evaluate(async t=>{
      const slider=document.querySelector('#time')
      slider.value=t
      slider.dispatchEvent(new Event('input'))
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    },t)
    for(const period of ['morning','midday','featured','evening']){
      await page.selectOption('#moment',period)
      await seek(0)
      assert.equal(await page.inputValue('#focus'),'angle')
      assert.equal(new URL(page.url()).searchParams.get('detail'),'angle')
      stories.add(await page.innerText('#story'))
      const stats=await page.evaluate(async()=>{
        const {field,animateFigures}=await import('./scenery.js')
        const {wallEast}=await import('./parcels.js')
        const T=await import('../vendor/three.module.js')
        const feet=field.getObjectByName('sole'),mist=field.getObjectByName('Atmosphere')
        const m=new T.Matrix4()
        const first=feet.instanceMatrix.array.slice()
        let clearance=Infinity,arrivals=0,corner=0,near=0,clouds=0
        for(let i=0;i<(mist?.count??0);i++){
          mist.getMatrixAt(i,m)
          if(m.elements[12]>123)clouds++
        }
        for(let frame=0;frame<=144;frame++){
          animateFigures(frame/12)
          for(let i=0;i<feet.count;i++){
            feet.getMatrixAt(i,m)
            const x=m.elements[12],z=m.elements[14]
            const boundary=wallEast(x)
            if(boundary==null)continue
            clearance=Math.min(clearance,Math.abs(z-boundary))
            if(frame!==144)continue
            if(x>130)corner++
            if(z-first[16*i+14]>4 && z>boundary-5 && z<boundary){
              arrivals++
              if(Math.abs(x)<15)near++
            }
          }
        }
        animateFigures(0)
        return {clearance,arrivals,near,corner,clouds,rewind:feet.instanceMatrix.array.every((x,i)=>x===first[i])}
      })
      console.log(period,stats)
      assert(stats.rewind && stats.clearance>.6)
      assert.equal(stats.corner,period==='featured'?40:period==='evening'?8:16)
      assert.equal(stats.arrivals>0,period==='featured')
      if(period==='featured')assert(stats.near>=30)
      assert.equal(stats.clouds>0,period!=='morning')
      for(const t of period==='featured'?[0,6,12,0]:[0]){
        await seek(t)
        if(process.argv.includes('--capture'))await page.screenshot({
          path:path.resolve(__dirname,'../artifacts/gettysburg/angle-'+period+'-'+t+'.jpg'),quality:95})
      }
    }
    assert.equal(stories.size,4)
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
