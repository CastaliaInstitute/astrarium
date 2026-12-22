// Exercise the actual field meshes and skin matrices, including the zero-motion preference.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1040,height:740},reducedMotion:'reduce'})
    page.setDefaultTimeout(240000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
    await page.goto(process.argv.find(v=>v.startsWith('http'))||'http://127.0.0.1:8764/battles/')
    await page.selectOption('#focus','horse')
    const canvas=page.locator('canvas')
    await page.waitForTimeout(400)
    const clearance=await page.evaluate(async()=>{
      const T=await import('../vendor/three.module.js')
      const {field}=await import('./scenery.js')
      const grid=new Uint16Array(await (await fetch('./elevation.u16')).arrayBuffer())
      function height(x,z){
        const u=(x/6847.2+.5)*768,v=(z/8882.4+.5)*768
        const col=Math.floor(u),row=Math.floor(v)
        const a=u-col,b=v-row,k=row*769+col
        return (a+b<=1?grid[k]*(1-a-b)+grid[k+1]*a+grid[k+769]*b:
          grid[k+770]*(a+b-1)+grid[k+1]*(1-b)+grid[k+769]*(1-a))/10
      }
      const mesh=field.getObjectByName('sole')
      const soles=mesh.geometry.attributes.position
      const count=field.getObjectByName('contact').count
      const m=new T.Matrix4(),p=new T.Vector3()
      let error=0
      for(let i=0;i<count;i++){
        mesh.getMatrixAt(i,m)
        m.premultiply(mesh.matrixWorld)
        for(let j=0;j<soles.count;j++){
          if(soles.getY(j)>-.0029) continue
          p.fromBufferAttribute(soles,j).applyMatrix4(m)
          error=Math.max(error,Math.abs(p.y-height(p.x,p.z)))
        }
      }
      return {count,error}
    })
    assert.equal(clearance.count,48)
    assert(clearance.error<.02,JSON.stringify(clearance))
    console.log('Stationary shoe contact',clearance)
    const patches=await page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      const shade=field.getObjectByName('groundShade')
      const tires=field.getObjectByName('tire')
      const soles=field.getObjectByName('sole'),boots=field.getObjectByName('bootUpper')
      if(boots.count!==soles.count || !boots.material.normalMap)throw Error('Missing leather uppers')
      const T=await import('../vendor/three.module.js')
      const wheel=new T.Matrix4(),patch=new T.Matrix4()
      let grounded=0
      for(let i=0;i<tires.count;i++){
        tires.getMatrixAt(i,wheel)
        for(let j=0;j<shade.count;j++){
          shade.getMatrixAt(j,patch)
          const a=wheel.elements,b=patch.elements
          // The axle column includes wheel scale. On a bank the hub
          // shifts downhill, so project the radius onto both axes.
          if(Math.hypot(a[12]+.6*a[1]-b[12],a[14]-b[14])<.001 &&
            Math.abs(a[13]-b[13]-.6*a[0]+.005)<.001)grounded++
        }
      }
      return [shade.count,shade.castShadow,grounded]
    })
    assert.deepEqual(patches,[14,false,10])
    const still=await canvas.screenshot()
    await page.waitForTimeout(300)
    assert(still.equals(await canvas.screenshot()),'Motion should stop for reduced motion')
    async function scrub(seconds){
      await page.locator('#time').evaluate((el,t)=>{
        el.value=t
        el.dispatchEvent(new Event('input'))
      },seconds)
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
    }
    const sample=async seconds=>{
      await scrub(seconds)
      return page.evaluate(async ()=>{
      const {field}=await import('./scenery.js')
      const T=await import('../vendor/three.module.js')
      const horse=field.getObjectByName('Horse')
      field.updateMatrixWorld(true)
      const p=horse.geometry.attributes.position
      const weights=horse.geometry.attributes.skinWeight
      const v=new T.Vector3()
      let drift=0,error=0,n=0
      for(let i=0;i<p.count;i++){
        const sum=weights.getX(i)+weights.getY(i)+weights.getZ(i)+weights.getW(i)
        error=Math.max(error,Math.abs(1-sum))
        if(p.getY(i)>.09) continue
        n++
        v.fromBufferAttribute(p,i)
        const original=v.clone()
        horse.applyBoneTransform(i,v)
        drift=Math.max(drift,v.distanceTo(original))
      }
      return {
        drift,error,n,
        head:horse.getObjectByName('head').rotation.x,
        hair:horse.morphTargetInfluences.slice(),
        tail:horse.getObjectByName('tail').rotation.z
      }
    })
    }
    const first=await sample(.1),second=await sample(2.8)
    for(const s of [first,second]){
      assert(s.error<1e-5 && s.n>30 && s.drift<1e-5,JSON.stringify(s))
    }
    assert(Math.abs(first.head-second.head)>.08)
    assert(Math.abs(first.tail-second.tail)>.01)
    assert.notDeepEqual(first.hair,second.hair)
    assert.deepEqual((await sample(.1)).hair,first.hair)
    assert.deepEqual((await sample(2.8)).hair,second.hair)
    assert.equal(await page.textContent('#run'),'Play')
    await page.waitForTimeout(350)
    const bent=await canvas.screenshot()
    assert(!bent.equals(still))
    if(process.argv.includes('--capture')){
      await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/horse-motion.jpg'),quality:92})
    }
    await scrub(12)
    assert.equal(await page.textContent('#run'),'Replay')
    await page.click('#run')
    await page.waitForFunction(()=>document.querySelector('#time').valueAsNumber>.15)
    await page.click('#run')
    const stopped=await page.inputValue('#time')
    await page.waitForTimeout(420)
    assert.equal(await page.inputValue('#time'),stopped)
    await page.emulateMedia({reducedMotion:'no-preference'})
    await page.waitForTimeout(800)
    assert(!bent.equals(await canvas.screenshot()),'Expected the running scene to change')
    assert.deepEqual(errors,[])
    console.log('Horse animation, weights, hoof contact and reduced motion passed')
  }finally{await browser.close()}
})().then(()=>{
  // Chrome helpers on macOS may retain the stderr pipe after browser.close().
  process.stdout.write('Complete\n',()=>process.exit(0))
},error=>{
  process.stderr.write(String(error.stack??error)+'\n',()=>process.exit(1))
})
