const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1080,height:840},reducedMotion:'reduce'})
    page.setDefaultTimeout(120000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    const base=process.argv.find(v=>v.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    await page.goto(base+'?place=cemetery-ridge&day=3&moment=midday&detail=water&at=6')
    await page.waitForFunction(()=>document.querySelector('#focus').value==='water')
    assert.match(await page.innerText('#story'),/wooden pail/)
    const result=await page.evaluate(async()=>{
      const {field,animateFigures}=await import('./scenery.js')
      const {Matrix4,Vector3}=await import('../vendor/three.module.js')
      const team=field.getObjectByName('Cemetery Ridge horse team')
      const leads=field.getObjectByName('lead'),grip=field.getObjectByName('grip')
      const pole=field.getObjectByName('pole'),water=field.getObjectByName('pailWater')
      const frame=new Matrix4()
      const point=(mesh,i,x=0,y=0,z=0)=>{
        mesh.getMatrixAt(i,frame)
        return new Vector3(x,y,z).applyMatrix4(frame)
      }
      const hand=i=>point(grip,i,-.03,-.075,0)
      const state=()=>[leads,grip,pole,water].map(m=>m.instanceMatrix.array.join()).join()
      animateFigures(0)
      const start=point(water,0),initial=state()
      const horse=team.userData.nearHorses[2].body
      const vertices=horse.geometry.attributes.position
      const muzzle=[]
      for(let i=0;i<vertices.count;i++)if(vertices.getZ(i)>1.32)muzzle.push(i)
      let wet=0,rim=0,deepest=0
      const v=new Vector3()
      let gap=0,stretch=0,tilt=0
      const handle=Array.from({length:pole.count},(_,i)=>i).find(i=>{
        pole.getMatrixAt(i,frame)
        return Math.abs(new Vector3().setFromMatrixScale(frame).y-.125)<.0001
      })
      const hands=Array.from({length:grip.count},(_,i)=>i)
      const nearest=p=>hands.reduce((a,b)=>hand(a).distanceTo(p)<hand(b).distanceTo(p)?a:b)
      const carrier=nearest(point(pole,handle))
      const drivers=[0,12].map(i=>nearest(point(leads,i,0,-.5)))
      if(new Set([carrier,...drivers]).size!==3)throw Error('Missing drivers')
      for(let i=0;i<=240;i++){
        animateFigures(i/20)
        const bucket=point(pole,handle)
        const surface=point(water,0)
        const lift=Math.min(1,Math.max(0,(i/20-8.42)/1.53))
        const angle=1.21*lift*lift*(3-2*lift)
        // The 197 mm bail hinges 67 mm above the water.
        const span=Math.hypot(.197*Math.sin(angle),.067+.197*Math.cos(angle))
        gap=Math.max(gap,hand(carrier).distanceTo(bucket),Math.abs(surface.distanceTo(bucket)-span))
        if(i>=185){
          field.updateMatrixWorld(true)
          horse.skeleton.update()
          surface.sub(team.position)
          let depth=0
          for(const j of muzzle){
            v.fromBufferAttribute(vertices,j)
            horse.applyBoneTransform(j,v).applyMatrix4(horse.matrix).sub(surface)
            if(v.y<.075)rim=Math.max(rim,Math.hypot(v.x,v.z))
            depth=Math.max(depth,-v.y)
          }
          if(depth>0)wet++
          deepest=Math.max(deepest,depth)
        }
        water.getMatrixAt(0,frame)
        tilt=Math.max(tilt,Math.abs(new Vector3().setFromMatrixColumn(frame,1).normalize().z))
        for(let j=0;j<2;j++){
          const ring=point(team.getObjectByName('wheel'),team.userData.nearHorses[j].ring).add(team.position)
          let length=0,last=hand(drivers[j])
          for(let k=0;k<12;k++){
            const a=point(leads,j*12+k,0,-.5),b=point(leads,j*12+k,0,.5)
            gap=Math.max(gap,last.distanceTo(a))
            length+=a.distanceTo(b)-.002
            last=b
          }
          gap=Math.max(gap,last.distanceTo(ring))
          stretch=Math.max(stretch,Math.abs(length-(j?.92:1.04)))
        }
      }
      const end=point(water,0)
      const distance=Math.hypot(end.x-start.x,end.z-start.z)
      animateFigures(0)
      return {wet,rim,deepest,gap,stretch,tilt,distance,rewind:state()===initial}
    })
    console.log(result)
    assert(result.gap<.003 && result.stretch<.0001 && result.tilt<.035 && result.tilt>.02)
    assert(result.rewind && result.distance>8)
    assert(result.wet>=28 && result.rim<.139 && result.deepest<.03)
    for(const width of [1080,390]){
      await page.setViewportSize({width,height:840})
      await page.locator('#time').fill('11')
      if(process.argv.includes('--capture'))await page.locator('section').screenshot({path:'artifacts/gettysburg/drivers-'+width+'.jpg'})
    }
    await page.selectOption('#moment','featured')
    assert.equal(await page.locator('#focus option[value=water]').count(),0)
    assert.deepEqual(errors,[])
  }finally{
    await Promise.all(browser.contexts().map(c=>c.close()))
    await browser.close()
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
