const assert=require('node:assert/strict')
const {chromium}=require('playwright')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:390,height:850}})
    page.setDefaultTimeout(120000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    await page.goto(base+'?place=culps-hill&day=2&moment=evening&detail=woodedClimb&at=6')
    await page.waitForSelector('#moment:visible')
    assert.equal(await page.inputValue('#focus'),'woodedClimb')
    assert.match(await page.textContent('#story'),/Johnson/)
    const stats=await page.evaluate(async()=>{
      const {field,animateFigures}=await import('./scenery.js')
      const {buildings}=await import('./walk.js')
      const {project,sites}=await import('./terrain.js')
      const rocks=field.parent.getObjectByName('Culp’s Hill rocks')
      const obstacles=rocks.parent.userData.hillObstacles
      const sitesLocal=sites.map(s=>project(s.lat,s.lon))
      const {blocked}=buildings([...sitesLocal,{x:600,z:600},{x:1000,z:1000}],obstacles)
      const here=sitesLocal[1]
      if(obstacles.some(([a,b])=>!blocked(here.x-b,here.z+a)))throw Error('Unblocked hill obstacle')
      const coats=field.getObjectByName('tunic')
      let closest=Infinity,gain=Infinity,travel=Infinity,margin=Infinity
      const read=t=>{
        animateFigures(t)
        return Array.from({length:coats.count-31},(_,i)=>{
          const k=16*(31+i)+12
          return Array.from(coats.instanceMatrix.array.slice(k,k+3))
        })
      }
      const start=read(0)
      for(let frame=0;frame<=288;frame++){
        const group=read(frame/24)
        group.forEach(([x,y,z],i)=>{
          for(const [a,b,r] of obstacles)margin=Math.min(margin,Math.hypot(x-a,z-b)-r)
          for(let j=0;j<i;j++)closest=Math.min(closest,Math.hypot(x-group[j][0],z-group[j][2]))
          if(frame===288){
            gain=Math.min(gain,y-start[i][1])
            travel=Math.min(travel,z-start[i][2])
          }
        })
      }
      const rewind=JSON.stringify(read(0))===JSON.stringify(start)
      read(6)
      return {count:start.length,closest,gain,travel,margin,rewind}
    })
    console.log(stats)
    assert(stats.count===25 && stats.gain>.35 && stats.travel>4)
    assert(stats.closest>1 && stats.margin>=0 && stats.rewind)
    for(const width of [390,1200]){
      await page.setViewportSize({width,height:850})
      if(process.argv.includes('--capture'))await page.locator('section').screenshot({path:'artifacts/gettysburg/wooded-climb-'+width+'.jpg',quality:95})
    }
    await page.reload()
    await page.waitForSelector('#moment:visible')
    assert.equal(await page.inputValue('#time'),'6')
    assert.equal(await page.inputValue('#focus'),'woodedClimb')
    await page.selectOption('#moment','featured')
    assert.equal(await page.locator('#focus option[value=woodedClimb]').count(),0)
    await page.locator('#dates button').nth(3).click()
    await page.selectOption('#moment','morning')
    assert.equal(await page.locator('#focus option[value=woodedClimb]').count(),0)
    assert.deepEqual(errors,[])
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
