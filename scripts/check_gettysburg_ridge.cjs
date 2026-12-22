const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1120,height:840},reducedMotion:'reduce'})
    page.setDefaultTimeout(180000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    await page.goto(base+'?place=cemetery-ridge&day=3&moment=midday&detail=ridge')
    await page.waitForFunction(()=>document.querySelector('#focus').value==='ridge')
    const count=()=>page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      return field.getObjectByName('ridgeProfile')?.count??0
    })
    for(const width of [1120,390]){
      await page.setViewportSize({width,height:840})
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
      assert.equal(await count(),3)
      if(process.argv.includes('--capture'))await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/ridge-'+width+'.jpg'),quality:96})
    }
    await page.selectOption('#focus','carriage')
    assert.equal(new URL(page.url()).searchParams.get('detail'),'carriage')
    assert.match(await page.innerText('#story'),/painted spokes/)
    const casting=await page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      const metal=field.getObjectByName('ridgeProfile')
      return [metal.material.vertexColors,metal.material.metalness,field.getObjectByName('spoke').count]
    })
    assert.deepEqual(casting,[true,.67,120])
    for(const width of [390,1120]){
      await page.setViewportSize({width,height:840})
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
      if(process.argv.includes('--capture'))await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/carriage-'+width+'.jpg'),quality:96})
    }
    const sequence=await page.evaluate(async()=>{
      const {field,animateFigures,ridgeLandings}=await import('./scenery.js')
      const {ridgeGuns}=await import('./chronology.js')
      const T=await import('../vendor/three.module.js')
      const {wheelRadius,carriageTracks}=await import('./draft.js')
      const {grassPressure}=await import('./crops.js')
      const pressure=grassPressure()
      const print=(gun,offset)=>{
        pressure.update(gun.east,-gun.north,ridgeLandings)
        const {data,width}=pressure.map.image
        const u=Math.floor((gun.east+offset-pressure.origin.x)*width/24)
        return [-.77,.77,0].map((north,i)=>{
          const v=Math.floor((-gun.north-north-pressure.origin.y)*width/24)
          const x=i===2?Math.floor((gun.east+offset+2.1-pressure.origin.x)*width/24):u
          return data[v*width+x]
        })
      }
      const mesh=name=>field.getObjectByName(name)
      const state=()=>['spoke','tire','ridgeProfile','groundShade','Ridge smoke','tunic','carriagePin','carriageBand']
        .map(name=>Array.from(mesh(name).instanceMatrix.array))
      const sample=t=>{animateFigures(t);return state()}
      const initial=sample(0)
      const light=mesh('Ridge flash')
      if(!light?.isPointLight || light.intensity || !carriageTracks.active.value)throw Error('Wrong initial lighting')
      const uniforms=mesh('tunic')
      const west=Array.from({length:uniforms.count},(_,i)=>uniforms.instanceMatrix.array[i*16+14]).filter(z=>z < -1000)
      const team=Array.from({length:uniforms.count},(_,i)=>uniforms.instanceMatrix.array[i*16+14])
      const drivers=team.filter(z=>z>16 && z<28)
      // The carrier begins beyond the lead pair and walks back to the team.
      const carriers=team.filter(z=>z>33 && z<37)
      if(drivers.length!==2 || carriers.length!==1 || west.length!==27 ||
        uniforms.count-west.length-drivers.length-carriers.length!==33)throw Error('Missing gun crews')
      for(const [i,gun] of ridgeGuns.entries()){
        const [,tires,casting,shade]=sample(gun.start)
        if(light.intensity || print(gun,.65).some(v=>v>0))throw Error('Premature flash or wheel marks')
        const [,rolling,moved,contact,smoke]=sample(gun.start+.05)
        if(light.intensity<1 || Math.abs(light.position.x-gun.north)>.001 ||
          Math.abs(light.position.z-(gun.east-1.44))>.2)throw Error('Flash detached from gun')
        if(print(gun,.65).some(v=>v>0))throw Error('Grass flattened ahead of recoil')
        const [,stopped,settled]=sample(gun.start+.85)
        const k=16*i+14
        if(casting[k]!==initial[2][k] || moved[k]<=casting[k] || settled[k]<=moved[k])
          throw Error('Carriage mistimed')
        const recoil=settled[k]-casting[k]
        const run=carriageTracks.runs.value[i]
        if(light.intensity || Math.abs(run.z-recoil)>.001 || run.x!==gun.north || run.y!==gun.east)
          throw Error('Residual light or misregistered marks')
        if(print(gun,.65).some(v=>v<210))throw Error('Missing pressure along the wheel or trail path')
        if(print(gun,1.5).some(v=>v>0))throw Error('Mark extended beyond stopped carriage')
        const plume=smoke.filter((_,j)=>j%16===12).some((x,j)=>
          Math.abs(x-gun.north)<.1 && Math.abs(smoke[16*j+14]-(gun.east-1.44))<.3)
        if(!plume)throw Error('Missing local smoke')
        for(const j of [2*i,2*i+1]){
          const a=16*j
          const spin=Math.atan2(stopped[a+6],stopped[a+5])
          if(Math.abs(spin*wheelRadius*1.13-recoil)>.001)throw Error('Wheel slip')
          const delta=rolling[a+14]-tires[a+14]
          if(Math.abs(contact[a+14]-shade[a+14]-delta)>.001)throw Error('Detached tire shade')
        }
      }
      // Reconstruct each axle from its physical beam, independent of the
      // solver. Compare the hub centers, casting and pivots to that frame.
      const frame=new T.Matrix4(),part=new T.Matrix4(),p=new T.Vector3(),q=new T.Vector3()
      const planks=mesh('planks'),beams=[]
      for(let i=0;i<planks.count;i++){
        planks.getMatrixAt(i,part)
        if(Math.abs(p.setFromMatrixColumn(part,0).length()-1.56)<1e-5 &&
           Math.abs(p.setFromMatrixColumn(part,1).length()-.16)<1e-5)beams.push(i)
      }
      if(beams.length!==ridgeGuns.length)throw Error('Missing axle beams')
      let error=0
      function check(name,index,x,y,z){
        mesh(name).getMatrixAt(index,part)
        p.set(x,y,z).applyMatrix4(frame)
        error=Math.max(error,p.distanceTo(q.setFromMatrixPosition(part)))
      }
      for(const [i,gun] of ridgeGuns.entries())for(let step=0;step<=18;step++){
        animateFigures(gun.start+step/24)
        planks.getMatrixAt(beams[i],frame)
        frame.scale(new T.Vector3(1/1.56,1/.16,1/.19))
        const dy=1.01-wheelRadius*1.13
        check('ridgeProfile',i,0,dy,-.45)
        for(const side of [-1,1]){
          const j=i*2+(side+1)/2
          check('tire',j,side*.77,0,0)
          check('hub',j,side*.77,0,0)
          check('carriagePin',j,side*.188,dy,-.09)
          for(let k=0;k<2;k++)check('carriageBand',2*j+k,side*.192+(2*k-1)*.034,dy,-.09)
        }
      }
      if(error>.00003)throw Error('Carriage attachment drift '+error)
      console.log('Peak carriage attachment error in metres',error)
      const flashState=()=>[sample(3.15),light.intensity,light.position.toArray(),
        carriageTracks.runs.value.map(run=>run.toArray())]
      const lit=flashState()
      sample(4.2)
      if(JSON.stringify(lit)!==JSON.stringify(flashState()))throw Error('Flash scene changed on replay')
      const rewind=sample(0)
      if(light.intensity || carriageTracks.runs.value.some(run=>run.z) ||
         ridgeGuns.some(gun=>print(gun,.65).some(v=>v>0)))throw Error('Rewind left a mark')
      pressure.map.dispose()
      return JSON.stringify(initial)===JSON.stringify(rewind)
    })
    assert(sequence,'Carriage sequence did not rewind')
    const frame=async(t,lit=true)=>{
      const png=await page.evaluate(async ([seconds,lit])=>{
        const {field}=await import('./scenery.js')
        field.getObjectByName('Ridge flash').visible=lit
        const time=document.querySelector('#time')
        time.value=seconds
        time.dispatchEvent(new Event('input'))
        // Read the final WebGL frame before the browser composites
        // the translucent controls over the battlefield.
        return new Promise(resolve=>requestAnimationFrame(()=>{
          resolve(document.querySelector('section canvas').toDataURL().split(',')[1])
        }))
      },[t,lit])
      return Buffer.from(png,'base64')
    }
    const flash=await frame(3.15)
    const unlit=await frame(3.15,false)
    const after=await frame(4.2)
    const rewind=await frame(3.15)
    // Exact scene data is checked above. Even consecutive renders of
    // an unchanged frame differ by up to four levels on SwiftShader.
    // Bound the total error too, so a broad, low contrast change fails.
    const [lightChange,replay]=await page.evaluate(async images=>{
      const [reference,...others]=await Promise.all(images.map(async data=>{
        const img=new Image()
        img.src='data:image/png;base64,'+data
        await img.decode()
        const canvas=document.createElement('canvas')
        canvas.width=img.width
        canvas.height=img.height
        const ctx=canvas.getContext('2d',{willReadFrequently:true})
        ctx.drawImage(img,0,0)
        return ctx.getImageData(0,0,img.width,img.height).data
      }))
      return others.map(pixels=>{
        if(reference.length!==pixels.length)throw Error('Different frame sizes')
        let peak=0,changed=0,total=0
        for(let i=0;i<pixels.length;i+=4){
          const delta=Math.max(...[0,1,2].map(k=>Math.abs(pixels[i+k]-reference[i+k])))
          peak=Math.max(peak,delta)
          total+=delta
          if(delta)changed++
        }
        return {peak,changed,total}
      })
    },[flash,unlit,rewind].map(frame=>frame.toString('base64')))
    console.log({lightChange,replay})
    assert(lightChange.peak>12 && lightChange.changed>500,'Flash failed to illuminate nearby surfaces')
    assert(replay.peak<=4 && replay.changed<=40 && replay.total<=60,'Flash failed to rewind')
    if(process.argv.includes('--capture')){
      const {writeFile}=require('node:fs/promises')
      await writeFile(path.resolve(__dirname,'../artifacts/gettysburg/ridge-flash.png'),flash)
      await writeFile(path.resolve(__dirname,'../artifacts/gettysburg/ridge-recoil.png'),after)
    }
    await page.selectOption('#focus','angle')
    assert.equal(new URL(page.url()).searchParams.get('detail'),'angle')
    assert.match(await page.innerText('#story'),/wall turns east/)
    const bounds=await page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      const T=await import('../vendor/three.module.js')
      const wall=field.parent.getObjectByName('Cemetery Ridge wall')
      const point=new T.Vector3(),matrix=new T.Matrix4(),stones=[]
      for(const m of wall.children.filter(o=>o.name.startsWith('fieldstone'))){
        for(let i=0;i<m.count;i++){
          m.getMatrixAt(i,matrix)
          point.setFromMatrixPosition(matrix).applyMatrix4(m.matrixWorld)
          stones.push([point.x,point.z])
        }
      }
      // Read from the 302 × 480 crop of insets.webp at (2460,235).
      // Use the export bounds, independent of the model’s local transform.
      return [[114,435],[99,277],[92,45],[250,45]].map(([u,v])=>{
        const x=(-77.23936+(412+u)*.006/1024+77.24)*85590
        const z=(39.82-39.816+(235+v)*.006/1024)*111030
        return Math.min(...stones.map(([a,b])=>Math.hypot(a-x,b-z)))
      })
    })
    console.log('Wall distances from aerial samples',bounds)
    assert(bounds.every(d=>d<2))
    for(const width of [1120,390]){
      await page.setViewportSize({width,height:840})
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
      if(process.argv.includes('--capture'))await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/angle-'+width+'.jpg'),quality:96})
    }
    for(const period of ['evening','morning','featured']){
      await page.selectOption('#moment',period)
      assert(await page.evaluate(async()=>{
        const {field}=await import('./scenery.js')
        const {carriageTracks}=await import('./draft.js')
        return !field.getObjectByName('Ridge flash') && !carriageTracks.active.value
      }))
      await page.selectOption('#focus','ridge')
      assert.equal(await count(),3)
      assert.equal(new URL(page.url()).searchParams.get('detail'),'ridge')
    }
    await page.locator('#dates').getByText('Jul 2').click()
    assert.equal(await count(),0)
    assert.equal(await page.locator('#focus option[value=ridge]').count(),0)
    await page.goto(base+'?place=cemetery-ridge&day=3&detail=wall')
    await page.waitForFunction(()=>document.querySelector('#focus').value==='wall')
    for(const width of [390,1120]){
      await page.setViewportSize({width,height:840})
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
      const counts=await page.evaluate(async()=>{
        const {field}=await import('./scenery.js')
        const wall=field.parent.getObjectByName('Cemetery Ridge wall')
        return wall.children.filter(m=>m.name.startsWith('fieldstone')).map(m=>m.count)
      })
      assert.equal(counts.length,5)
      assert(counts.every(n=>n>20))
      if(process.argv.includes('--capture'))await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/wall-'+width+'.jpg'),quality:96})
    }
    const stonePositions=()=>page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      const wall=field.parent.getObjectByName('Cemetery Ridge wall')
      if(!wall.visible)throw Error('Missing wall')
      return [wall.matrixWorld.toArray(),...wall.children.filter(m=>m.name.startsWith('fieldstone'))
        .map(m=>Array.from(m.instanceMatrix.array))]
    })
    const original=await stonePositions()
    for(const day of [1,2,3]){
      await page.locator('#dates').getByText('Jul '+day).click()
      await page.selectOption('#focus','wall')
      assert.equal(new URL(page.url()).searchParams.get('detail'),'wall')
      assert.deepEqual(await stonePositions(),original)
    }
    console.log('Wall geometry stable on all dates')
    await page.goto(base+'?chapter=haze')
    await page.waitForSelector('#journey:visible')
    assert.equal(await count(),3)
    assert.equal(await page.inputValue('#moment'),'midday')
    assert.deepEqual(errors,[])
    console.log('Ridge panorama, four periods, date isolation and story link passed')
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
