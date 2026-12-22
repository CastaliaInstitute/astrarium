const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const url=process.argv.find(a=>a.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1120,height:800},reducedMotion:'reduce'})
    page.setDefaultTimeout(Number(process.env.ATLAS_TEST_TIMEOUT || 30000))
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
    await page.goto(url+'?place=oak-ridge&day=1')
    await page.selectOption('#focus','horse')
    const stats=await page.evaluate(async()=>{
      const {field,animateFigures}=await import('./scenery.js')
      const T=await import('../vendor/three.module.js')
      const {travel,hoofPath,legs}=await import('./draft.js')
      const horse=field.getObjectByName('Horse')
      const wheels=field.getObjectByName('tire'),beams=field.getObjectByName('wagonAxle')
      if(beams.count!==2)throw Error('Missing wagon axle')
      const beam=new T.Matrix4(),axis=new T.Vector3(),bottom=new T.Vector3()
      let alignment=0,tiltChange=0,trackError=0
      const spokes=field.getObjectByName('spoke'),hubs=field.getObjectByName('hub')
      if(spokes.count!==48 || hubs.count!==4)throw Error('Incomplete wheels')
      const local=new T.Matrix4(),inverse=new T.Matrix4()
      const shade=field.getObjectByName('groundShade')
      if(shade.count!==12)throw Error('Expected four wheel and eight hoof shadows')
      const canvas=field.getObjectByName('canvas')
      const bows=field.getObjectByName('bow'),ties=field.getObjectByName('coverTie')
      const bands=field.getObjectByName('cargoBand'),lashings=field.getObjectByName('lashing')
      const handles=field.getObjectByName('crateHandle')
      if(bows.count!==5 || ties.count!==10 || bands.count!==12 || lashings.count!==4 || handles.count!==4)
        throw Error('Incomplete wagon fittings')
      const shafts=field.getObjectByName('shaft'),straps=field.getObjectByName('trace')
      const loops=field.getObjectByName('shaftLoop')
      if(loops.count!==2)throw Error('Missing shaft loops')
      if(shafts.count!==2 || straps.count!==32)throw Error('Missing harness')
      const link=new T.Matrix4(),anchor=new T.Vector3(),tip=new T.Vector3()
      let gap=0,minSag=Infinity,maxSag=0
      window.coverPosition=canvas.geometry.attributes.position
      const grid=new Uint16Array(await (await fetch('./elevation.u16')).arrayBuffer())
      function ground(x,z){
        const u=((field.position.x+x)/6847.2+.5)*768,v=((field.position.z+z)/8882.4+.5)*768
        const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*769+i
        return (a+b<=1?grid[k]*(1-a-b)+grid[k+1]*a+grid[k+769]*b:
          grid[k+770]*(a+b-1)+grid[k+1]*(1-b)+grid[k+769]*(1-a))/10
      }
      const p=horse.geometry.attributes.position
      const feet=[[],[],[],[]]
      for(let i=0;i<p.count;i++) if(p.getY(i)<.03){
        feet[Number(p.getZ(i)<0)*2+Number(p.getX(i)>0)].push(i)
      }
      const v=new T.Vector3(),hub=new T.Vector3(),m=new T.Matrix4()
      const last=Array(4).fill(null),samples=[0,0,0,0]
      let slip=0,lift=0,contact=0,roll=0,axle=0,spread=0
      const state=()=>[...beams.instanceMatrix.array,...shafts.instanceMatrix.array,...straps.instanceMatrix.array,...shade.instanceMatrix.array,...wheels.instanceMatrix.array,...canvas.instanceMatrix.array,...horse.skeleton.boneMatrices]
      function sample(t){
        animateFigures(t)
        field.updateMatrixWorld(true)
        horse.skeleton.update()
      }
      sample(0)
      const start=state()
      for(let frame=0;frame<=288;frame++){
        const t=frame/24,d=travel(t)
        sample(t)
        canvas.getMatrixAt(0,m)
        const wagonZ=m.elements[14]
        inverse.copy(m).invert()
        function checkMount(mesh,index,x,y,z){
          mesh.getMatrixAt(index,local)
          v.setFromMatrixPosition(local.premultiply(inverse))
          if(v.distanceTo(anchor.set(x,y,z))>.0001)throw Error(mesh.name+' shifted at '+t)
        }
        for(let i=0;i<5;i++){
          checkMount(bows,i,0,0,(i-2)*.78)
          for(let j=0;j<2;j++)checkMount(ties,i*2+j,0,0,(i-2)*.78)
        }
        for(let i=0;i<4;i++){
          const side=i<2?-1:1,end=i%2?1:-1
          checkMount(lashings,i,side*.34,1.027-1.19,side*.51+end*.106*2.72)
          checkMount(handles,i,side*.34,1.241-1.19,side*.51+end*.652)
          for(let j=0;j<3;j++)checkMount(bands,6*(i>>1)+j*2+i%2,
            side*.34+(j-1)*.18,1.46-1.19,side*.51+end*.106*2.72)
        }
        for(const side of [-1,1]){
          const index=side<0?0:1
          loops.getMatrixAt(index,link)
          const loopCenter=new T.Vector3().setFromMatrixPosition(link)
          shafts.getMatrixAt(index,link)
          if(new T.Vector3(0,0,.5).applyMatrix4(link).distanceTo(loopCenter)>.0001)
            throw Error('Shaft left the leather loop')
          anchor.set(.43*side,-.484,1.48).applyMatrix4(m)
          gap=Math.max(gap,anchor.distanceTo(tip.set(0,0,-.5).applyMatrix4(link)))
          anchor.set(.43*side,.981,.255).applyMatrix4(horse.matrix)
          gap=Math.max(gap,anchor.distanceTo(tip.set(0,0,.5).applyMatrix4(link)))
          anchor.set(.43*side,-.239,1.48).applyMatrix4(m)
          const end=new T.Vector3(.43*side,1.16,.29).applyMatrix4(horse.matrix)
          const middle=(anchor.y+end.y)/2
          for(let j=0;j<16;j++){
            straps.getMatrixAt(index*16+j,link)
            gap=Math.max(gap,anchor.distanceTo(tip.set(0,0,-.5).applyMatrix4(link)))
            anchor.set(0,0,.5).applyMatrix4(link)
            if(j===7){
              minSag=Math.min(minSag,middle-anchor.y)
              maxSag=Math.max(maxSag,middle-anchor.y)
            }
          }
          gap=Math.max(gap,anchor.distanceTo(end))
        }
        spread=Math.max(spread,Math.abs(horse.position.z-wagonZ-3.2))
        for(let i=0;i<4;i++){
          wheels.getMatrixAt(i,m)
          hub.setFromMatrixPosition(m)
          inverse.copy(m).invert()
          hubs.getMatrixAt(i,local)
          if(v.setFromMatrixPosition(local).distanceTo(hub)>.0001)throw Error('Hub offset')
          for(let j=0;j<12;j++){
            spokes.getMatrixAt(i*12+j,local)
            local.premultiply(inverse)
            const theta=(j+.5)*Math.PI/6
            v.set(0,.529,0).applyMatrix4(local)
            if(Math.hypot(v.x,v.y-.529*Math.cos(theta),v.z-.529*Math.sin(theta))>.0001)
              throw Error('Spoke detached from rim')
          }
          beams.getMatrixAt(i%2,beam)
          axis.setFromMatrixColumn(beam,0).normalize()
          const expected=v.setFromMatrixPosition(beam).addScaledVector(axis,i<2?-.86:.86)
          alignment=Math.max(alignment,expected.distanceTo(hub))
          if(axis.distanceTo(tip.setFromMatrixColumn(m,0))>.00001)throw Error('Axle skew')
          tiltChange=Math.max(tiltChange,Math.abs(axis.y))
          bottom.set(hub.x+.6*axis.y,hub.y-.6*axis.x,hub.z)
          // Only the rear axle passes through the earlier front-wheel run.
          const u=Math.max(0,Math.min(1,(hub.z-2.03)/.09))
          const compression=hub.z<1+d?.006*(.92+.08*Math.sin(hub.z*57))*u*u*(3-2*u):0
          axle=Math.max(axle,Math.abs(bottom.y-ground(bottom.x,bottom.z)+compression))
          const angle=Math.atan2(m.elements[6],m.elements[5]*axis.x-m.elements[4]*axis.y)
          roll=Math.max(roll,Math.abs(Math.sin((angle-d/.6)*.5)))
          shade.getMatrixAt(i,m)
          v.setFromMatrixPosition(m)
          trackError=Math.max(trackError,Math.hypot(v.x-bottom.x,v.z-bottom.z))
          if(Math.abs(v.y-.005-bottom.y)>.0001)throw Error('Shadow height drift')
          shade.getMatrixAt(i+4,m)
          v.setFromMatrixPosition(m)
          const foot=hoofPath(legs[i],t)
          if(Math.abs(v.z-4.2-foot.z)>.0001 || Math.abs(v.y-ground(v.x,v.z)-.005)>.0001)
            throw Error('Hoof shadow drift')
          if(foot.lift>.11 && m.elements[0]>.065)throw Error('Lifted hoof shadow remained full sized')
          let min=Infinity,z=0
          for(const index of feet[i]){
            v.fromBufferAttribute(p,index)
            horse.applyBoneTransform(index,v).applyMatrix4(horse.matrix)
            min=Math.min(min,v.y-ground(v.x,v.z))
            z+=v.z/feet[i].length
          }
          lift=Math.max(lift,min)
          contact=Math.max(contact,-min)
          if(min<.006 && last[i]!==null){
            slip=Math.max(slip,Math.abs(z-last[i]))
            samples[i]++
          }
          last[i]=min<.006?z:null
        }
      }
      sample(0)
      const end=state()
      return {alignment,tiltChange,trackError,gap,minSag,maxSag,samples,slip,lift,contact,axle,roll,spread,rewind:start.every((n,i)=>n===end[i])}
    })
    console.log(stats)
    assert(stats.alignment<.0001 && stats.tiltChange>.01 && stats.trackError<.0004)
    assert(stats.gap<.0001 && stats.minSag>.04 && stats.maxSag<.09 && stats.maxSag-stats.minSag>.025)
    assert(stats.samples.every(n=>n>110))
    assert(stats.slip<.008 && stats.contact<.012 && stats.lift>.1)
    assert(stats.axle<.0001 && stats.roll<.0001 && stats.spread<.05 && stats.rewind)
    for(const day of [1,2,3]){
      await page.locator('#dates').getByText('Jul '+day).click()
      for(const focus of ['horse','wagon','wheel']){
        await page.selectOption('#focus',focus)
        if(focus==='wheel')assert.match(await page.innerText('#story'),day===3?/Twelve tapered/:/rear wheel/)
        const positions=[]
        for(const time of ['0','6','12','0']){
          await page.locator('#time').fill(time)
          await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
          positions.push(await page.textContent('#position'))
          if(day===1 && time==='6' && process.argv.includes('--capture')){
            await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/travelling-'+focus+'.jpg'),quality:94})
          }
        }
        assert.equal(positions[0],positions[3])
        assert.equal(new Set(positions).size,day===3?1:3)
      }
    }
    await page.selectOption('#place','1')
    assert(await page.evaluate(async()=>{
      const {field,animateFigures}=await import('./scenery.js')
      if(field.getObjectByName('canvas')) return false
      // A disposed wagon should no longer update its shared geometry.
      const version=window.coverPosition.version
      animateFigures(5)
      return !field.getObjectByName('bow') && version===window.coverPosition.version
    }))
    await page.setViewportSize({width:390,height:844})
    await page.goto(url+'?place=oak-ridge&day=2&detail=horse')
    await page.waitForFunction(()=>document.querySelector('#focus').value==='horse')
    await page.locator('#time').fill('6')
    await page.waitForTimeout(300)
    if(process.argv.includes('--capture')) await page.screenshot({
      path:path.resolve(__dirname,'../artifacts/gettysburg/travelling-mobile.jpg'),quality:94})
    await page.goto(url+'?place=oak-ridge&day=1&detail=wheel&at=6')
    await page.waitForFunction(()=>document.querySelector('#focus').value==='wheel')
    assert.equal(await page.inputValue('#time'),'6')
    if(process.argv.includes('--capture'))await page.screenshot({
      path:path.resolve(__dirname,'../artifacts/gettysburg/wheel-mobile.jpg'),quality:95})
    await page.goto(url+'?place=cemetery-ridge&day=3&detail=wheel')
    await page.waitForFunction(()=>document.querySelector('#focus').value==='wheel')
    assert.match(await page.innerText('#story'),/Twelve tapered/)
    await page.click('#reset')
    assert.doesNotMatch(await page.innerText('#story'),/Twelve tapered/)
    for(const [place,day] of [['cemetery-ridge',3],['town-square',2],['oak-ridge',3]]){
      await page.goto(url+'?place='+place+'&day='+day+'&at=0')
      await page.waitForSelector('#time:enabled')
      const gap=await page.evaluate(async()=>{
        const {field,animateFigures}=await import('./scenery.js')
        const T=await import('../vendor/three.module.js')
        const get=name=>field.getObjectByName(name)
        const trace=get('trace'),shaft=get('shaft'),horse=get('Horse')
        const m=new T.Matrix4(),q=new T.Matrix4(),point=new T.Vector3()
        const state=()=>[...trace.instanceMatrix.array,...shaft.instanceMatrix.array].join(',')
        animateFigures(0)
        const initial=state()
        animateFigures(8.7)
        if(initial!==state())throw Error('Parked rig drift')
        get('canvas').getMatrixAt(0,m)
        let gap=0
        for(let i=0;i<2;i++){
          const x=(i*2-1)*.43
          trace.getMatrixAt(i*16,q)
          gap=Math.max(gap,point.set(0,0,-.5).applyMatrix4(q)
            .distanceTo(new T.Vector3(x,-.239,1.48).applyMatrix4(m)))
          trace.getMatrixAt(i*16+15,q)
          gap=Math.max(gap,point.set(0,0,.5).applyMatrix4(q)
            .distanceTo(new T.Vector3(x,1.16,.29).applyMatrix4(horse.matrix)))
        }
        return gap
      })
      console.log(place,'parked harness gap',gap)
      assert(gap<.0001)
    }
    assert.deepEqual(errors,[])
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
