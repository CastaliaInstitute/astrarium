const assert=require('node:assert/strict')
const {chromium}=require('playwright')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({reducedMotion:'reduce'})
    page.setDefaultTimeout(Number(process.env.ATLAS_TEST_TIMEOUT || 30000))
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto((process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/')+'?place=culps-hill&day=2&detail=earth')
    await page.waitForSelector('#moment:visible')
    assert.equal(await page.inputValue('#focus'),'earth')
    const soil=async value=>page.evaluate(async value=>{
      const {field}=await import('./scenery.js')
      const input=document.querySelector('#era')
      input.value=value
      input.dispatchEvent(new Event('input'))
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      const earth=field.parent.getObjectByName('Culp’s Hill soil')
      const timber=field.getObjectByName('timber')
      const roots=field.getObjectByName('Exposed bank roots')
      if(Boolean(field.getObjectByName('canteen'))!==Boolean(timber))throw Error('Canteen on wrong date')
      if(Boolean(roots)!==Boolean(timber))throw Error('Mismatched bank root date')
      if(value===100)await assertTimber()
      async function assertTimber(){
        if(Boolean(timber)!==earth.visible)throw Error('Mismatched timber and earthwork date')
        if(!timber)return
        const {position,normal,uv}=timber.geometry.attributes
        if(position.count<500 || !normal.array.every(Number.isFinite) || !uv.array.every(Number.isFinite))
          throw Error('Invalid log geometry')
        const T=await import('../vendor/three.module.js')
        const logs=[],point=new T.Vector3(),ray=new T.Raycaster()
        ray.ray.direction.set(0,-1,0)
        for(let i=0;i<timber.count;i++){
          const log=new T.Mesh(timber.geometry,timber.material)
          timber.getMatrixAt(i,log.matrixWorld)
          logs.push(log)
        }
        // Sample the underside of each upper timber against the preceding
        // course, including supports across staggered stack boundaries.
        for(const [i,log] of logs.entries()){
          if(i%4===0)continue
          const support=logs.filter((_,j)=>j%4===i%4-1)
          let gap=Infinity
          for(let j=0;j<position.count;j+=2){
            point.fromBufferAttribute(position,j).applyMatrix4(log.matrixWorld)
            ray.ray.origin.copy(point).y+=.6
            const hit=ray.intersectObjects(support,false)[0]
            if(hit)gap=Math.min(gap,point.y-hit.point.y)
          }
          if(gap>.002)throw Error('Unsupported log '+i+' gap '+gap)
        }
      }
      if(!earth.visible)return null
      const {position:p,uv}=earth.geometry.attributes
      if(Math.abs(earth.rotation.y+Math.PI/2)>1e-9 || earth.rotation.y!==field.rotation.y ||
        field.rotation.y!==field.parent.getObjectByName('Culp’s Hill rocks').rotation.y)
        throw Error('Earthwork, actors and trees must face the eastern slope')
      let error=0
      for(let i=0;i<p.count;i++){
        const x=(uv.getX(i)-.5)*6847.2,z=(.5-uv.getY(i))*8882.4
        error=Math.max(error,Math.hypot(x-earth.position.x+p.getZ(i),z-earth.position.z-p.getX(i)))
      }
      // Measure clearance against the triangles actually sent to the GPU.
      const gaps=[]
      for(const m of field.children){
        if(!/^(canteen|shale|litter|fieldstone[0-4]|limb)$/.test(m.name))continue
        const data=m.instanceMatrix.array
        for(let n=0;n<m.count;n++){
          const x=data[16*n+12],y=data[16*n+13],z=data[16*n+14]
          const u=(x/13.24+.5)*264,v=(z/4.44+.5)*88
          const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=265*j+i
          const h=a+b<=1?p.getY(k)*(1-a-b)+p.getY(k+1)*a+p.getY(k+265)*b:
            p.getY(k+266)*(a+b-1)+p.getY(k+1)*(1-b)+p.getY(k+265)*(1-a)
          gaps.push(y-h)
        }
      }
      if(gaps.length<900 || !gaps.every(v=>Math.abs(v)<.12))throw Error('Loose material detached')
      // Test the morphed root mesh against the actual soil triangles.
      const amount=roots.morphTargetInfluences[0]
      const {position:full}=roots.geometry.attributes
      const flat=roots.geometry.morphAttributes.position[0]
      if(Math.abs(amount+value/100-1)>.0001 || full.count<8000)throw Error('Root morph missing')
      let buried=0,exposed=0
      for(let n=0;n<full.count;n+=7){
        const x=full.getX(n),z=full.getZ(n),y=full.getY(n)*(1-amount)+flat.getY(n)*amount
        const u=(x/13.24+.5)*264,v=(z/4.44+.5)*88
        const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=265*j+i
        const h=a+b<=1?p.getY(k)*(1-a-b)+p.getY(k+1)*a+p.getY(k+265)*b:
          p.getY(k+266)*(a+b-1)+p.getY(k+1)*(1-b)+p.getY(k+265)*(1-a)
        if(y-h<-.004)buried++
        if(y-h>.004)exposed++
        gaps.push(y-h)
      }
      if(buried<100 || exposed<100)throw Error('Missing root attachment')
      const lengths=Array.from({length:timber.count},(_,i)=>{
        const k=i*16+4,m=timber.instanceMatrix.array
        return Math.hypot(m[k],m[k+1],m[k+2])
      })
      if(Math.max(...lengths)-Math.min(...lengths)<.5)throw Error('Repeated log ends')
      return {error,y:p.getY((p.count-1)/2),gaps}
    },value)
    async function shoeContact(){
      const contact=await page.evaluate(async()=>{
        const {field}=await import('./scenery.js')
        const T=await import('../vendor/three.module.js')
        const mesh=field.getObjectByName('sole'),p=mesh.geometry.attributes.position
        const earth=field.parent.getObjectByName('Culp’s Hill soil').geometry.attributes.position
        const m=new T.Matrix4(),point=new T.Vector3()
        let gap=0,sink=0,count=0
        for(let i=0;i<mesh.count;i++){
          mesh.getMatrixAt(i,m)
          for(let j=0;j<p.count;j++){
            if(p.getY(j)>-.0029)continue
            point.fromBufferAttribute(p,j).applyMatrix4(m)
            const u=(point.x/13.24+.5)*264,v=(point.z/4.44+.5)*88
            if(u<0||u>=264||v<0||v>=88)continue
            const k=Math.floor(u)+265*Math.floor(v),a=u%1,b=v%1
            const h=a+b<=1?earth.getY(k)*(1-a-b)+earth.getY(k+1)*a+earth.getY(k+265)*b:
              earth.getY(k+266)*(a+b-1)+earth.getY(k+1)*(1-b)+earth.getY(k+265)*(1-a)
            gap=Math.max(point.y-h,gap)
            sink=Math.max(h-point.y,sink)
            count++
          }
        }
        return {count,gap,sink}
      })
      console.log('Soles on cut',contact)
      assert(contact.count>0 && contact.gap<.02 && contact.sink<.02)
    }
    const full=await soil(100)
    await shoeContact()
    if(process.argv.includes('--capture')) await page.screenshot({path:require('node:path').resolve(__dirname,'../artifacts/gettysburg/earthwork.jpg'),quality:94})
    await page.selectOption('#focus','trench')
    assert.equal(new URL(page.url()).searchParams.get('detail'),'trench')
    assert.match(await page.innerText('#story'),/crouch/)
    if(process.argv.includes('--capture')){
      for(const width of [390,1280]){
        await page.setViewportSize({width,height:800})
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
        await page.screenshot({path:require('node:path').resolve(__dirname,'../artifacts/gettysburg/trench-'+width+'.jpg'),quality:94})
      }
    }
    await page.evaluate(async()=>{
      const scene=(await import('./scenery.js')).field.parent
      const previous=scene.onBeforeRender
      scene.onBeforeRender=function(renderer,world,camera,...args){
        window.viewer=camera
        return previous.call(this,renderer,world,camera,...args)
      }
    })
    const eyes=()=>page.evaluate(async()=>{
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      return window.viewer.position.toArray()
    })
    await page.click('#across')
    const start=await eyes()
    await page.fill('#station','4')
    const down=await eyes()
    assert(Math.abs(down[2]-start[2]-7.7)<.001)
    await page.click('#rise')
    const up=await eyes()
    assert(Math.abs(up[1]-down[1]-.64)<.001 && down[0]===up[0] && down[2]===up[2])
    assert.equal(new URL(page.url()).searchParams.get('station'),'4,1,1')
    await page.click('#across')
    await page.click('#rise')
    const middle=await soil(50),low=await soil(25)
    assert(await page.isHidden("#trenchControls"))
    assert(full.error<.001 && Math.abs(full.y-low.y)>.05)
    assert(Math.abs((full.y+2*low.y)/3-middle.y)<.00003)
    for(const sample of [middle,low]){
      const drift=Math.max(...sample.gaps.map((g,i)=>Math.abs(g-full.gaps[i])))
      console.log(full.gaps.length,'debris and root samples, maximum clearance drift',drift)
      assert(drift<.0001)
    }
    assert.equal(await soil(0),null)
    assert.deepEqual(await soil(100),full)
    await page.selectOption('#moment','morning')
    assert.equal(await soil(100),null)
    assert.equal(await page.locator('#focus option[value=trench]').count(),0)
    await page.click('#dates button:nth-child(4)')
    assert.equal(await page.locator('#focus option[value=trench]').count(),1)
    assert.deepEqual(await soil(100),full)
    for(const [day,period] of [[2,'evening'],[3,'predawn'],[3,'morning']]){
      await page.locator('#dates button').nth(day).click()
      await page.selectOption('#moment',period)
      await page.selectOption('#focus','trench')
      await page.click('#across')
      const {hillRank,hillGaps}=await page.evaluate(async()=>{
        const {hillRank,hillGaps}=await import('./earthworks.js')
        return {hillRank,hillGaps}
      })
      assert.equal(await page.getAttribute('#station','max'),String(hillGaps.length-1))
      const origin=(await eyes())[2]-hillGaps[1]
      for(const [index,gap] of hillGaps.entries()){
        await page.fill('#station',String(index))
        const along=(await eyes())[2]-origin
        assert(Math.abs(along-gap)<.001)
        assert(hillRank.every(x=>Math.abs(along-x)>.58))
        assert.equal(new URL(page.url()).searchParams.get('station'),'gap'+index+',0,1')
      }
      await page.selectOption('#focus','defense')
      assert(!new URL(page.url()).searchParams.has('station'))
      await page.locator('#time').fill('7')
      assert.equal(new URL(page.url()).searchParams.get('detail'),'defense')
      const active=await page.evaluate(async()=>{
        const {field,fieldShots,animateFigures}=await import('./scenery.js')
        const T=await import('../vendor/three.module.js')
        const smoke=field.getObjectByName('Hill smoke')
        const gun=field.getObjectByName('carriedArm')
        const m=new T.Matrix4(),p=new T.Vector3()
        let match=0
        for(const [i,{time,point}] of fieldShots.entries()){
          animateFigures(time)
          gun.getMatrixAt(i,m)
          if(p.set(0,.84,0).applyMatrix4(m).distanceTo(point)>.001)continue
          animateFigures(time+.001)
          smoke.getMatrixAt(i*3,m)
          if(p.setFromMatrixPosition(m).distanceTo(point)<.035)match++
        }
        animateFigures(0)
        const initial=smoke.count
        animateFigures(7)
        return {match,initial,count:fieldShots.length,smoke:smoke.count}
      })
      assert(active.count===7 && active.match===7 && !active.initial && active.smoke>0)
      await shoeContact()
    }
    await page.click('#dates button:nth-child(2)')
    assert.equal(await soil(100),null)
    assert.deepEqual(errors,[])
    console.log('All dates, morning, slider and registration passed',full.error)
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
