const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const checkFrame=require('./gettysburg_frame.cjs')
const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1120,height:840},reducedMotion:'reduce'})
    page.setDefaultTimeout(90000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto(base+'?place=culps-hill&day=3&moment=predawn&detail=defense&at=6.1')
    await page.waitForFunction(()=>document.querySelector('#focus').value==='defense')
    const frame=async(visible=true)=>{
      await page.evaluate(async visible=>{
        const {field}=await import('./scenery.js')
        field.getObjectByName('contact').visible=visible
        document.querySelector('#time').dispatchEvent(new Event('input'))
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      },visible)
      return page.locator('section canvas').screenshot()
    }
    const lit=await frame()
    const bare=await frame(false)
    const delta=await page.evaluate(async frames=>{
      const [patch,bare]=await Promise.all(frames.map(async data=>{
        const img=new Image()
        img.src='data:image/png;base64,'+data
        await img.decode()
        const canvas=document.createElement('canvas')
        canvas.width=img.width
        canvas.height=img.height
        const ctx=canvas.getContext('2d')
        ctx.drawImage(img,0,0)
        return ctx.getImageData(0,0,img.width,img.height).data
      }))
      let bright=0,dark=0
      for(let i=1;i<patch.length;i+=4){
        if(patch[i]>bare[i]+1)bright++
        if(patch[i]<bare[i]-1)dark++
      }
      return {bright,dark}
    },[lit,bare].map(x=>x.toString('base64')))
    console.log('Predawn contacts',delta)
    assert(delta.dark>50 && delta.bright===0)
    const toggle=async()=>{
      await page.click('#notes')
      await page.click('#firingFlashes')
      await page.keyboard.press('Escape')
    }
    const state=()=>page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      return {
        intensity:field.getObjectByName('Hill flash')?.intensity,
        smoke:field.getObjectByName('Hill smoke').instanceMatrix.array.slice(),
        body:field.getObjectByName('tunic').instanceMatrix.array.slice()
      }
    })
    const before=await state()
    assert(before.intensity>0)
    await toggle()
    const unlit=await frame()
    assert(!unlit.equals(lit))
    assert.deepEqual(await state(),{...before,intensity:0})
    await toggle()
    await checkFrame(page,lit,await frame(),'Lighting restored')
    if(process.argv.includes('--capture'))await page.screenshot({path:'artifacts/gettysburg/predawn-contacts.jpg',quality:95})
    await page.selectOption('#moment','morning')
    assert.equal((await state()).intensity,undefined)
    await page.goto(base+'?place=town-square&day=1&detail=withdrawal&at=3')
    await page.waitForFunction(()=>document.querySelector('#focus').value==='withdrawal')
    const result=await page.evaluate(async()=>{
      const {field,animateFigures}=await import('./scenery.js')
      const {Matrix4}=await import('../vendor/three.module.js')
      const shoe=field.getObjectByName('sole'),shade=field.getObjectByName('stepShade')
      if(shade.count!==shoe.count*2)throw Error('Expected two patches per walking boot')
      const a=new Matrix4(),b=new Matrix4()
      let maxDrift=0,lifted=0,grounded=0,split=0
      animateFigures(0)
      const opening=shade.instanceMatrix.array.slice()
      for(let frame=0;frame<=48;frame++){
        animateFigures(frame/4)
        for(let i=0;i<shoe.count;i++){
          shoe.getMatrixAt(i,a)
          let heel
          for(const end of [0,1]){
            shade.getMatrixAt(i*2+end,b)
            const offset=end?.113:-.036
            const drift=Math.hypot(...[0,2].map(k=>b.elements[k+12]-a.elements[k+12]-a.elements[k+8]*offset))
            maxDrift=Math.max(maxDrift,drift)
            const width=Math.hypot(b.elements[0],b.elements[2])
            if(width<.05)lifted++
            if(width>.37)grounded++
            if(!end)heel=width
            else if(Math.abs(width-heel)>.025)split++
          }
        }
      }
      animateFigures(0)
      return {maxDrift,lifted,grounded,split,rewind:opening.every((v,i)=>shade.instanceMatrix.array[i]===v)}
    })
    console.log('Walking contact',result)
    assert(result.maxDrift<.0001 && result.grounded && result.lifted && result.split && result.rewind)
    assert.deepEqual(errors,[])
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
