const checkFrame=require('./gettysburg_frame.cjs')
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:960,height:740},reducedMotion:'reduce'})
    page.setDefaultTimeout(240000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const base=process.argv.find(a=>a.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    await page.goto(base+'?place=cemetery-ridge&day=3&moment=midday')
    await page.waitForSelector('#moment:visible')
    const result=await page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      const mist=field.getObjectByName('Atmosphere')
      const positions=mist.geometry.getAttribute('position')
      const planes=new Set()
      for(let i=0;i<positions.count;i++) planes.add(positions.getZ(i))
      // Western haze is a separate bank beyond the Seminary Ridge guns.
      let western=0
      for(let i=0;i<mist.count;i++)if(mist.instanceMatrix.array[16*i+14]<-900)western++
      return [planes.size,mist.count-western,western,mist.material.uniforms.density.value.isData3DTexture,
        mist.material.depthTest,mist.material.depthWrite]
    })
    assert.deepEqual(result,[7,112,48,true,true,false])
    const trails=await page.evaluate(async()=>{
      const {field,animateFigures}=await import('./scenery.js')
      const {ridgeSmoke,recoilDistance}=await import('./chronology.js')
      const mesh=field.getObjectByName('Ridge smoke')
      const weights=mesh.geometry.attributes.billowWeight
      const matrix=mesh.instanceMatrix.array
      let slot=6*ridgeSmoke.length
      for(const [time,north,east,gun] of ridgeSmoke){
        if(!gun)continue
        const sign=gun.west?1:-1
        for(const lag of [.052,.15,.28,.46,.72,1.05]){
          const i=slot++
          const at=time+lag
          animateFigures(at-.001)
          if(weights.getX(i)!==0)throw Error('Smoke before release')
          animateFigures(at+.001)
          const z=matrix[16*i+14]
          if(Math.abs(z-east+sign*recoilDistance(lag))>.06 ||
            Math.abs(matrix[16*i+12]-north)>.02)throw Error('Muzzle gap')
          animateFigures(at+.1)
          const dense=weights.getX(i)
          animateFigures(at+2)
          if(!(dense>weights.getX(i) && weights.getX(i)>0 && matrix[16*i+12]>north+1))
            throw Error('Missing downwind trail')
          animateFigures(at+4)
          if(weights.getX(i)!==0)throw Error('Residual opacity')
        }
      }
      animateFigures(0)
      return slot-6*ridgeSmoke.length
    })
    assert.equal(trails,72)
    const wind=await page.evaluate(async()=>{
      const {field,animateFigures}=await import('./scenery.js')
      const mist=field.getObjectByName('Atmosphere')
      const values=mist.instanceMatrix.array
      animateFigures(0)
      const start=values.slice()
      animateFigures(10)
      const dx=[]
      for(let i=0;i<mist.count;i++){
        const k=i*16
        if(!(values[k]>start[k] && values[k+5]>start[k+5]))throw Error('Cloud failed to expand')
        dx.push(values[k+12]-start[k+12])
      }
      animateFigures(0)
      return {range:Math.max(...dx)-Math.min(...dx),rewind:start.every((v,i)=>v===values[i]),
        sun:mist.material.uniforms.sunDirection.value.length()}
    })
    console.log(wind)
    assert(wind.range>3 && wind.rewind && Math.abs(wind.sun-1)<.00001)
    // Compare identical moments with and without the atmosphere, leaving
    // the other meshes and their distance-dependent detail intact.
    const shot=async (name,t,visible=true)=>{
      await page.evaluate(async ([seconds,visible])=>{
        const {field}=await import('./scenery.js')
        field.getObjectByName('Atmosphere').visible=visible
        const time=document.querySelector('#time')
        time.value=seconds
        time.dispatchEvent(new Event('input'))
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
        // Capture a settled redraw on both passes, including the shadow map.
        time.dispatchEvent(new Event('input'))
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
        if(field.getObjectByName('Atmosphere').material.uniforms.elapsed.value!==seconds)
          throw Error('Mist clock out of sync')
      },[t,visible])
      return page.locator('canvas').screenshot(visible && process.argv.includes('--capture')?
        {path:path.resolve(__dirname,'../artifacts/gettysburg/mist-'+name+'.png')}:{})
    }
    await page.click('#view')
    const first=await shot('ground',0)
    assert(!first.equals(await shot('clear',0,false)))
    const smokeState=()=>page.evaluate(async()=>{
      const mesh=(await import('./scenery.js')).field.getObjectByName('Ridge smoke')
      return [mesh.count,mesh.instanceMatrix.array.slice(),mesh.instanceColor.array.slice(),
        mesh.geometry.attributes.billowWeight.array.slice()]
    })
    const plumes=await shot('plumes',5.5)
    const expected=await smokeState()
    const smoke=visible=>page.evaluate(async visible=>{
      const mesh=(await import('./scenery.js')).field.getObjectByName('Ridge smoke')
      mesh.visible=visible
      return mesh.count
    },visible)
    assert(await smoke(false)>0)
    assert(!plumes.equals(await shot('background',5.5)))
    await smoke(true)
    assert(!first.equals(await shot('drift',9)))
    const replay=await shot('replay',5.5)
    assert.deepEqual(await smokeState(),expected)
    await checkFrame(page,plumes,replay,'Plume replay',{sparseTerrain:true})
    await checkFrame(page,first,await shot('rewind',0),'Mist rewind',{sparseTerrain:true})
    await page.click('#plan')
    const top=await shot('above',0)
    assert(!top.equals(await shot('clear',0,false)))
    assert.deepEqual(errors,[])
    console.log('Ground, drift, rewind and overhead mist passed')
  }finally{await browser.close()}
})().then(()=>process.exit(0),err=>{console.error(err);process.exit(1)})
