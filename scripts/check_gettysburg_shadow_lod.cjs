const assert=require('node:assert/strict')
const {chromium}=require('playwright')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:960,height:760},reducedMotion:'reduce'})
    page.setDefaultTimeout(240000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const url=(process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/')+'?place=cemetery-ridge&day=3&detail=crowd&at=5'
    await page.goto(url)
    await page.waitForFunction(()=>document.querySelector('#time').value==='5')
    await page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      const original=field.getObjectByName('Distant figures').customDepthMaterial
      const reference=original.clone()
      reference.customProgramCacheKey=()=>'full-crowd-shadows'
      reference.onBeforeCompile=shader=>{
        original.onBeforeCompile(shader)
        shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',
          '#include <project_vertex>\nif(hiddenFigure.x>.5) gl_Position=vec4(2.,2.,2.,1.);')
      }
      window.renderComparison=async(full,t)=>{
        for(const m of field.children){
          if(m.name.startsWith('Field walkers '))m.castShadow=full
          if(m.name.startsWith('Distant figures'))m.customDepthMaterial=full?reference:original
        }
        let triangles=0
        field.parent.onAfterRender=r=>{triangles=r.info.render.triangles}
        const time=document.querySelector('#time')
        time.value=t
        time.dispatchEvent(new Event('input'))
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
        return triangles
      }
    })
    const compare=shots=>page.evaluate(async shots=>{
      const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
      const [a,b]=await Promise.all(shots.map(async s=>{
        const bmp=await createImageBitmap(await(await fetch('data:image/png;base64,'+s)).blob())
        ctx.canvas.width=bmp.width
        ctx.canvas.height=bmp.height
        ctx.drawImage(bmp,0,0)
        return ctx.getImageData(0,0,bmp.width,bmp.height).data
      }))
      let total=0,major=0,darker=0,brighter=0
      for(let i=0;i<a.length;i+=4){
        const delta=Math.max(...[0,1,2].map(k=>Math.abs(a[i+k]-b[i+k])))
        total+=delta
        darker+=Number(a[i]-b[i]>4)
        brighter+=Number(b[i]-a[i]>4)
        major+=Number(delta>15)
      }
      return {darker,brighter,mean:4*total/a.length,majorFraction:4*major/a.length}
    },shots)
    const contactFrames=[]
    for(const visible of [false,true]){
      await page.evaluate(async visible=>{
        const {field}=await import('./scenery.js')
        field.getObjectByName('Marching foot shadows').visible=visible
        await window.renderComparison(false,5)
      },visible)
      const path=process.argv.includes('--capture')?'artifacts/gettysburg/march-shade-'+visible+'.png':undefined
      contactFrames.push((await page.locator('canvas').screenshot({path})).toString('base64'))
    }
    const contact=await compare(contactFrames)
    console.log('Soft foot shadows',contact)
    assert(contact.darker>100 && contact.brighter<contact.darker*.05)
    for(const t of [5,9,4.25]){
      if(t===4.25){
        await page.mouse.move(480,325)
        await page.mouse.wheel(0,-730)
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
      }
      const shots=[],counts=[]
      for(const full of [true,false]){
        counts.push(await page.evaluate(([full,t])=>window.renderComparison(full,t),[full,t]))
        shots.push((await page.locator('canvas').screenshot()).toString('base64'))
      }
      const diff=await compare(shots)
      console.log(t,counts,diff)
      assert(counts[1]<counts[0]*.9)
      assert(diff.mean<1 && diff.majorFraction<.01)
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
