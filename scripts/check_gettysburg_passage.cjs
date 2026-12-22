const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:1080,height:840},reducedMotion:'reduce'})
    page.setDefaultTimeout(90000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto((process.argv[2]||'http://127.0.0.1:8764/battles/')+'?place=cemetery-ridge&day=3&detail=passage&at=0')
    const time=page.locator('#time')
    const mount=()=>page.evaluate(async()=>{
      const scene=(await import('./scenery.js')).field.parent
      const prior=scene.onBeforeRender
      scene.onBeforeRender=function(renderer,world,camera,...args){
        window.eye=camera
        return prior.call(this,renderer,world,camera,...args)
      }
    })
    const frame=async t=>{
      await time.fill(String(t))
      return page.evaluate(async()=>{
        const {passageCenter,formationPositions}=await import('./scenery.js')
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
        let n=0
        formationPositions((data,i,union,route)=>{if(Number.isInteger(route))n++})
        const {field}=await import('./scenery.js')
        const {meadow}=await import('./foliage.js')
        const shader={uniforms:{},vertexShader:'#include <project_vertex>'}
        meadow.onBeforeCompile(shader)
        const sky=field.parent.getObjectByName('Gettysburg sky').material.uniforms
        const mist=field.getObjectByName('Atmosphere')
        return {n,wind:shader.uniforms.wind.value,sun:sky.lightDirection.value.toArray(),
          clouds:sky.cloudDrift.value.toArray(),haze:[...mist.instanceMatrix.array],
          target:passageCenter(),camera:[...eye.position,...eye.quaternion]}
      })
    }
    await page.waitForSelector('#moment:visible')
    await mount()
    assert.equal(await time.getAttribute('max'),'24')
    const start=await frame(1)
    assert.equal(start.n,8)
    const prior=await frame(11.90),a=await frame(11.95),b=await frame(12)
    assert.equal(b.n,8)
    assert.deepEqual(a.sun,b.sun)
    assert(Math.abs(b.wind-a.wind-.05*1.65)<1e-8)
    assert(Math.abs(b.clouds[0]-a.clouds[0]+.05*5.6)<1e-8)
    assert.equal(a.haze.length,74*16)
    assert(a.haze.every((v,i)=>Math.abs(v-b.haze[i])<.09))
    const audio=await page.evaluate(async()=>{
      const {environment}=await import('./ambience.js')
      const button=document.createElement('button'),samples=[]
      const play=environment([button],t=>samples.push(t))
      button.click()
      for(const [time,offset] of [[11.86,0],[11.96,0],[.06,12],[.16,12],[1,0]]){
        play(2,3,time,eye,eye.position,1,true,null,true,offset)
      }
      button.click()
      return samples.map(t=>Math.round(t*100))
    })
    assert.deepEqual(audio,[1186,-4,6])
    // During the sweep, compare successive displacements over equal intervals.
    assert(a.target.every((v,i)=>Math.abs(v-b.target[i])<1e-8))
    assert(a.camera.every((v,i)=>Math.abs((b.camera[i]-v)-(v-prior.camera[i]))<.001))
    assert.equal(await page.inputValue('#moment'),'crossing')
    const end=await frame(24)
    assert(end.target[1]-start.target[1]>7)
    assert.equal(await page.innerText('#run'),'Replay')
    await page.click('#run')
    await page.waitForFunction(()=>document.querySelector('#moment').value==='featured')
    await page.click('#run')
    assert.deepEqual(await frame(1),start)
    await time.fill('11.95')
    await page.click('#run')
    await page.waitForFunction(()=>document.querySelector('#time').valueAsNumber>12)
    await page.click('#run')
    const middle=await frame(17)
    assert.equal(new URL(page.url()).searchParams.get('at'),'5')
    await page.reload()
    await page.waitForSelector('#moment:visible')
    assert.equal(await time.inputValue(),'17')
    await mount()
    await frame(18)
    assert.deepEqual(await frame(17),middle)
    await page.selectOption('#focus','crossing')
    assert.equal(await time.getAttribute('max'),'12')
    assert.equal(await time.inputValue(),'5')
    assert.deepEqual(errors,[])
    console.log('Eight routes, camera continuity, playback, replay, rewind and link restoration passed')
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
