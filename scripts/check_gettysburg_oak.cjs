const assert=require('node:assert/strict')
const {chromium}=require('playwright')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1120,height:840}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const base=process.argv.find(v=>v.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    await page.goto(base+'?chapter=oak-ridge&at=6')
    await page.waitForSelector('#journey:visible')
    assert.match(await page.textContent('#story'),/Henry Baxter/)
    const stats=await page.evaluate(async()=>{
      const {field,animateFigures}=await import('./scenery.js')
      const crowd=field.getObjectByName('Distant figures')
      const wall=field.parent.getObjectByName('Oak Ridge farms').children.filter(m=>m.name.startsWith('fieldstone'))
      const soldiers=field.getObjectByName('tunic')
      let separation=Infinity,east=Infinity,south=Infinity,wallGap=Infinity
      animateFigures(0)
      const m=crowd.instanceMatrix.array,first=m.slice()
      let resting=0,prior
      for(let frame=0;frame<=144;frame++){
        animateFigures(frame/12)
        if(frame===138)prior=m.slice()
        for(let i=0;i<crowd.count;i++){
          const a=i*16
          wallGap=Math.min(wallGap,-21-m[a+12])
          for(let j=0;j<i;j++){
            const dx=m[a+12]-m[j*16+12]
            if(Math.abs(dx)<1)separation=Math.min(separation,Math.hypot(dx,m[a+14]-m[j*16+14]))
          }
          if(frame===144){
            if(prior[a+12]===m[a+12] && prior[a+14]===m[a+14])resting++
            east=Math.min(east,m[a+12]-first[a+12])
            south=Math.min(south,m[a+14]-first[a+14])
          }
        }
      }
      animateFigures(0)
      return {resting,separation,east,south,wallGap,attackers:crowd.count,union:soldiers.count,
        stone:wall.reduce((s,m)=>s+m.count,0),rewind:first.every((x,i)=>m[i]===x)}
    })
    console.log(stats)
    assert(stats.resting>80 && stats.resting<205)
    assert(stats.east>5 && stats.south>2 && stats.separation>.75 && stats.wallGap>10)
    assert(stats.rewind && stats.union===64 && stats.attackers===216 && stats.stone>600)
    const volley=await page.evaluate(async()=>{
      const {field,animateFigures,fieldShots}=await import('./scenery.js')
      const T=await import('../vendor/three.module.js')
      const hands=field.getObjectByName('grip'),guns=field.getObjectByName('carriedArm')
      const smoke=field.getObjectByName('Oak Ridge volley')
      const matrix=new T.Matrix4(),handMatrix=new T.Matrix4(),point=new T.Vector3(),local=new T.Vector3()
      let gap=0,miss=0,aligned=0
      const stamp=()=>[guns.instanceMatrix,smoke.instanceMatrix,smoke.geometry.attributes.billowWeight].flatMap(a=>Array.from(a.array))
      animateFigures(7.5)
      const first=stamp()
      for(let f=0;f<=144;f++){
        animateFigures(f/12)
        for(let i=0;i<guns.count;i++){
          guns.getMatrixAt(i,matrix)
          const inverse=matrix.invert()
          for(let j=0;j<2;j++){
            hands.getMatrixAt(2*i+j,handMatrix)
            local.set(-.031,-.081,0).applyMatrix4(handMatrix).applyMatrix4(inverse)
            gap=Math.max(gap,Math.hypot(local.x,local.z-(j?0:.006)))
          }
        }
      }
      for(const shot of fieldShots){
        animateFigures(shot.time)
        let nearest=Infinity
        for(let i=0;i<guns.count;i++){
          guns.getMatrixAt(i,matrix)
          const d=point.set(0,.84,0).applyMatrix4(matrix).distanceTo(shot.point)
          if(d<nearest)nearest=d
        }
        miss=Math.max(miss,nearest)
        animateFigures(shot.time+.001)
        smoke.getMatrixAt(fieldShots.indexOf(shot)*3,matrix)
        if(point.setFromMatrixPosition(matrix).distanceTo(shot.point)<.03)aligned++
      }
      animateFigures(7.5)
      const rewind=stamp().every((v,i)=>v===first[i])
      animateFigures(0)
      return {gap,miss,aligned,rewind,initial:smoke.count}
    })
    console.log(volley)
    assert(volley.gap<.001 && volley.miss<.001 && volley.aligned===32 && volley.rewind && !volley.initial)
    for(const [width,detail] of [[1120,'oakLine'],[390,'oakApproach']]){
      await page.setViewportSize({width,height:840})
      await page.goto(base+'?place=oak-ridge&day=1&detail='+detail+'&at=6')
      await page.waitForSelector('#moment:visible')
      assert.equal(await page.inputValue('#focus'),detail)
      assert.match(await page.textContent('#story'),/Iverson/)
      if(process.argv.includes('--capture'))await page.locator('section').screenshot({path:'artifacts/gettysburg/'+detail+'.jpg',quality:95})
      await page.selectOption('#moment','evening')
      assert.equal(await page.locator('#focus option[value=oakLine]').count(),0)
      assert(!await page.evaluate(async()=>(await import('./scenery.js')).field.getObjectByName('Distant figures')!==undefined))
    }
    assert.deepEqual(errors,[])
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
