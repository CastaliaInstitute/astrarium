const assert=require('node:assert/strict')
const {chromium}=require('playwright')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:390,height:844}})
    page.setDefaultTimeout(120000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto((process.argv[2]||'http://127.0.0.1:8764/battles/')+'?place=cemetery-ridge&day=3&moment=midday&detail=road&at=3')
    await page.waitForSelector('#moment:visible')
    for(const id of ['midday','featured','crossing','evening','morning']){
      await page.selectOption('#moment',id)
      assert.equal(await page.inputValue('#focus'),'road')
      const visible=await page.evaluate(async()=>{
        const {field}=await import('./scenery.js')
        return ['intact','gaps'].map(name=>{
          const group=field.parent.getObjectByName('Emmitsburg '+name)
          const mesh=group.getObjectByName('planks')
          return group.visible?mesh.count:0
        })
      })
      assert.deepEqual(visible,['midday','morning'].includes(id)?[24,0]:[0,24])
    }
    await page.selectOption('#moment','fences')
    const metrics=await page.evaluate(async()=>{
      const {field,animateFigures,formationPositions}=await import('./scenery.js')
      const {roadOffset}=await import('./parcels.js')
      const T=await import('../vendor/three.module.js')
      const group=field.parent.getObjectByName('Cemetery Ridge wall')
      const frames=[],fallen=group.getObjectByName('Emmitsburg gaps')
      const m=new T.Matrix4(),v=new T.Vector3()
      for(const obj of [...group.children,...fallen.children]){
        if(!obj.isInstancedMesh || !['planks','bark'].includes(obj.name))continue
        for(let i=0;i<obj.count;i++){
          obj.getMatrixAt(i,m)
          const e=m.elements
          if(e[14]>-55)continue
          const size=v.setFromMatrixScale(m).toArray()
          frames.push({x:e[12],z:e[14],inv:m.clone().invert(),size})
        }
      }
      const prints=field.getObjectByName('Street impressions'),dust=field.getObjectByName('Path dust')
      const sole=field.getObjectByName('sole')
      const roadSoles=[]
      formationPositions((data,index,union,route,actor)=>{
        if(actor.roadSide)for(const foot of actor.feet)roadSoles.push(foot.soleIndex)
      })
      if(new Set(roadSoles).size!==72)throw Error('Missing road boots')
      let clearance=Infinity,separation=Infinity,footGap=Infinity,first,last,count
      for(let j=0;j<=144;j++){
        animateFigures(j/12)
        const centers=[]
        formationPositions((data,i,union,route,actor)=>{
          if(!union && actor.origin)centers.push([data[i],data[i+1],data[i+2]])
        })
        count=centers.length
        const range=centers.map(([x,y,z])=>roadOffset(x,z))
        if(!j)first=range
        last=range
        for(const [i,[x,y,z]] of centers.entries()){
          for(let k=0;k<i;k++)separation=Math.min(separation,Math.hypot(x-centers[k][0],z-centers[k][2]))
          for(const f of frames){
            if(Math.abs(f.x-x)>3 || Math.abs(f.z-z)>3)continue
            v.set(x,y,z).applyMatrix4(f.inv)
            const gap=Math.hypot(Math.max(0,Math.abs(v.x)-.5)*f.size[0],Math.max(0,Math.abs(v.z)-.5)*f.size[2])
            clearance=Math.min(clearance,gap)
          }
        }
        for(const k of roadSoles){
          sole.getMatrixAt(k,m)
          const pos=new T.Vector3().setFromMatrixPosition(m)
          for(const f of frames){
            if(Math.abs(f.x-pos.x)>3 || Math.abs(f.z-pos.z)>3)continue
            v.copy(pos).applyMatrix4(f.inv)
            footGap=Math.min(footGap,Math.hypot(Math.max(0,Math.abs(v.x)-.5)*f.size[0],Math.max(0,Math.abs(v.z)-.5)*f.size[2]))
          }
        }
      }
      const marks=prints.count
      const walkers=[]
      formationPositions((data,i,union,route,actor)=>{
        if(actor.roadSide)walkers.push(actor)
      })
      const cadences=new Set(walkers.map(actor=>Math.round(1000*actor.duration))).size
      const eyes=field.getObjectByName('globe')
      function snapshot(){
        animateFigures(5)
        return walkers.flatMap(actor=>actor.gaze.flatMap(({index})=>{
          eyes.getMatrixAt(index,m)
          return m.toArray()
        }))
      }
      const before=snapshot()
      animateFigures(11)
      const after=snapshot()
      if(before.length!==36*32 || before.some((v,i)=>!Number.isFinite(v) || v!==after[i]))
        throw Error('Crossing gaze changed after rewind')
      animateFigures(0)
      return {count,cadences,clearance,separation,footGap,marks,reset:prints.count+dust.count,
        across:last.filter((d,i)=>d>5 && first[i]<-4.9).length}
    })
    console.log(metrics)
    assert(metrics.cadences>18)
    assert(metrics.count===36 && metrics.clearance>.35 && metrics.separation>.72 && metrics.footGap>.2)
    assert(metrics.across>=6 && metrics.marks>100 && !metrics.reset)
    await page.selectOption('#moment','featured')
    await page.selectOption('#focus','roadEast')
    await page.locator('#time').fill('3')
    await page.reload()
    await page.waitForSelector('#moment:visible')
    assert.equal(await page.inputValue('#focus'),'roadEast')
    const error=await page.evaluate(async()=>{
      const {roadStation,roadLines}=await import('./parcels.js')
      const {surveyPixel}=await import('./survey.js')
      const {field}=await import('./scenery.js')
      const [a,b]=roadLines()[0].slice(6,8)
      let error=0
      for(let s=5;s<=293;s++){
        const [n,e]=roadStation(s)
        const [u,v]=surveyPixel(field.position.x+e,field.position.z-n)
        const dx=b[0]-a[0],dy=b[1]-a[1]
        error=Math.max(error,Math.abs((u-a[0])*dy-(v-a[1])*dx)/Math.hypot(dx,dy))
      }
      return error
    })
    assert(error<.001)
    assert.deepEqual(errors,[])
    console.log('Survey registration in pixels',error,'fence change and mobile link passed')
  }finally{
    await Promise.all(browser.contexts().map(context=>context.close()))
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
