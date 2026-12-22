const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base=process.argv.find(v=>v.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1160,height:860}})
    const errors=[]
    page.setDefaultTimeout(90000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto(base+'?place=cemetery-ridge&day=3&detail=colors&at=0')
    await page.waitForFunction(()=>document.querySelector('#focus').value==='colors')
    assert.match(await page.innerText('#story'),/28th Virginia/)
    const run=()=>page.evaluate(async()=>{
      const {field,animateFigures,colorsPoint}=await import('./scenery.js')
      const T=await import('../vendor/three.module.js')
      const pole=field.getObjectByName('Confederate colors')
      const cloth=pole.getObjectByName('Regimental colors')
      const p=cloth.geometry.attributes.position
      const grip=field.getObjectByName('grip'),m=new T.Matrix4(),v=new T.Vector3(),w=new T.Vector3()
      const current=()=>[...pole.position,...pole.quaternion,...colorsPoint(1),...p.array]
      animateFigures(0)
      const first=current()
      let hand=-1,miss=0,stretch=0,minHeight=Infinity
      for(let k=0;k<grip.count;k++){
        grip.getMatrixAt(k,m)
        if(v.set(-.03,-.075,0).applyMatrix4(m).distanceTo(pole.position)<1e-5)hand=k
      }
      if(hand<0)throw Error('Staff not in hand')
      for(let i=0;i<=144;i++){
        animateFigures(i/12)
        grip.getMatrixAt(hand,m)
        miss=Math.max(miss,v.set(-.03,-.075,0).applyMatrix4(m).distanceTo(pole.position))
        for(let row=0;row<=32;row++){
          let length=0
          for(let col=0;col<=56;col++){
            const k=row*57+col
            v.fromBufferAttribute(p,k)
            if(col===0 && Math.abs(v.y+row/32*44.5*.0254)>1e-6)throw Error('Hoist shifted')
            if(col>0)length+=v.distanceTo(w.fromBufferAttribute(p,k-1))
            minHeight=Math.min(minHeight,v.y+cloth.position.y)
          }
          stretch=Math.max(stretch,Math.abs(length-48*.0254))
        }
      }
      const last=current()
      animateFigures(0)
      if(!current().every((v,i)=>v===first[i]))throw Error('Color rewind drift')
      return {first,last,miss,stretch,minHeight,travel:last[2]-first[2]}
    })
    const capture=async(name,width,time)=>{
      await page.setViewportSize({width,height:860})
      await page.locator('#time').fill(String(time))
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
      if(process.argv.includes('--capture'))await page.screenshot({path:'artifacts/gettysburg/colors-'+name+'-'+width+'.jpg',quality:95})
    }
    const a=await run()
    await capture('approach',1160,4.75)
    await capture('approach',390,4.75)
    await capture('cut',390,12)
    await page.selectOption('#moment','crossing')
    assert.equal(await page.inputValue('#focus'),'colors')
    const b=await run()
    const drift=Math.max(...b.first.map((v,i)=>Math.abs(v-a.last[i])))
    for(const {miss,stretch,minHeight,travel} of [a,b]){
      console.log({miss,stretch,minHeight,travel,drift})
      assert(miss<1e-6 && stretch<1e-5 && minHeight>.55 && travel>1)
    }
    assert(drift<1e-5)
    await capture('crossing',390,3)
    await capture('crossing',1160,6)
    await page.reload()
    await page.waitForFunction(()=>document.querySelector('#focus').value==='colors')
    assert.equal(await page.inputValue('#moment'),'crossing')
    assert.equal(await page.inputValue('#time'),'6')
    await page.selectOption('#moment','evening')
    assert.equal(await page.locator('#focus option[value=colors]').count(),0)
    assert.equal(await page.evaluate(async()=>!!(await import('./scenery.js')).field.getObjectByName('Confederate colors')),false)
    assert.deepEqual(errors,[])
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
