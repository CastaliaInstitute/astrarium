const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base=process.argv.find(v=>v.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']})
  try{
    const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1100,height:850}})
    page.setDefaultTimeout(90000)
    await page.addInitScript(()=>{
      window.reports=0
      const start=AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start=function(...args){
        if(Math.abs(this.buffer.duration-.72)<.001)window.reports++
        return start.apply(this,args)
      }
    })
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const q=()=>new URL(page.url()).searchParams
    async function capture(name){
      if(process.argv.includes('--capture')){
        await page.waitForTimeout(250)
        await page.screenshot({path:'artifacts/gettysburg/road-eyes-'+name+'.jpg',quality:95})
      }
    }
    await page.route(base+'scenery.js',async route=>{
      const response=await route.fetch()
      await route.fulfill({response,body:await response.text()+'\nexport {actors}\n'})
    })
    await page.goto(base+'?place=cemetery-ridge&day=3&moment=fences&detail=formations&at=12')
    await page.waitForSelector('#roadGap:visible')
    const metrics=await page.evaluate(async()=>{
      const {actors,animateFigures,ridgeLandings,fieldShots,field}=await import('./scenery.js')
      const {wallEast}=await import('./parcels.js')
      const T=await import('../vendor/three.module.js')
      const group=actors.filter(a=>a.march)
      let separation=Infinity,wall=Infinity,maxStep=0,stamps=0
      const surrounding=field.getObjectByName('Distant figures')
      if(surrounding.count!==432)throw Error('Missing accompanying ranks')
      const ranks=surrounding.instanceMatrix.array
      let clearance=Infinity
      const previous=[]
      for(let i=0;i<=320;i++){
        animateFigures(i*.5)
        const points=[]
        for(const [j,a] of group.entries()){
          const p=new T.Vector3().setFromMatrixPosition(a.body)
          if(previous[j])maxStep=Math.max(maxStep,p.distanceTo(previous[j]))
          previous[j]=p
          for(const other of points)separation=Math.min(separation,p.distanceTo(other))
          for(let k=12;k<ranks.length;k+=16){
            if(Math.abs(ranks[k]-p.x)>5)continue
            clearance=Math.min(clearance,Math.hypot(ranks[k]-p.x,ranks[k+2]-p.z))
          }
          points.push(p)
          const boundary=wallEast(p.x)
          if(boundary!==null)wall=Math.min(wall,boundary-p.z)
        }
        if(i===112)ridgeLandings((east,south,weight)=>{
          if(weight>.9 && east< -40 && south<0)stamps++
        })
      }
      const blink=group.every(a=>a.timing.blinks.some(t=>t>90))
      const guns=field.getObjectByName('carriedArm')
      const smoke=field.getObjectByName('Wall volley')
      const boots=field.getObjectByName('sole')
      const m=new T.Matrix4(),p=new T.Vector3()
      let muzzle=0,drift=0,lowered=0
      for(const [i,shot] of fieldShots.entries()){
        animateFigures(shot.time)
        guns.getMatrixAt(shot.weapon,m)
        muzzle=Math.max(muzzle,p.set(0,.84,0).applyMatrix4(m).distanceTo(shot.point))
        animateFigures(shot.time+.25)
        if(smoke.count<=3*i || smoke.geometry.attributes.billowWeight.getX(3*i)<=0)
          throw Error('Missing report at '+shot.time)
        const slot=3*i+1,weight=smoke.geometry.attributes.billowWeight
        animateFigures(shot.time+8)
        smoke.getMatrixAt(slot,m)
        const plume=m.clone(),opacity=weight.getX(slot)
        if(!(opacity>0 && opacity<1 && m.elements[12]>shot.point.x && m.elements[13]>shot.point.y))
          throw Error('Missing drifting powder trail')
        animateFigures(shot.time+24)
        if(weight.getX(slot)!==0)throw Error('Undispersed powder trail')
        animateFigures(shot.time+8)
        smoke.getMatrixAt(slot,m)
        if(!plume.equals(m) || opacity!==weight.getX(slot))throw Error('Trail changed on rewind')
      }
      const boot=a=>a.feet.map(f=>{
        boots.getMatrixAt(f.soleIndex,m)
        return new T.Vector3().setFromMatrixPosition(m)
      })
      for(const a of group){
        animateFigures(a.coverAt)
        const feet=boot(a),y=a.body.elements[13]
        animateFigures(a.coverAt+1.1)
        if(y-a.body.elements[13]>.14)lowered++
        boot(a).forEach((v,i)=>drift=Math.max(drift,v.distanceTo(feet[i])))
      }
      animateFigures(12)
      if(smoke.count)throw Error('Stale smoke after rewind')
      return {clearance,shots:fieldShots.length,muzzle,lowered,drift,count:group.length,separation,wall,maxStep,stamps,blink}
    })
    console.log(metrics)
    assert(metrics.shots===8 && metrics.muzzle<.0001 && metrics.lowered===36 && metrics.drift<.0001)
    assert(metrics.clearance>1 && metrics.count===36 && metrics.separation>.65 && metrics.wall>=8.9)
    assert(metrics.maxStep<.85 && metrics.stamps>=36 && metrics.blink)
    for(let gap=0;gap<3;gap++){
      if(gap===1)await page.setViewportSize({width:390,height:844})
      if(gap)await page.click('#roadGap')
      await page.click('#followCrossing')
      await page.click('#march')
      const slider=page.locator('#time')
      const limit=Number(await slider.getAttribute('max'))
      console.log({gap,limit})
      assert(limit>98 && limit<=162)
      const position=()=>q().get('orbit').split(',').map(Number)
      const start=position()
      for(const second of [12,27,68,100,limit-7.5,limit-6,limit]){
        await slider.fill(String(second))
        await capture('march-'+gap+'-'+second)
        assert.equal(q().get('march'),'1')
        assert.equal(q().get('figure'),String(gap*12+4))
        assert(q().has('eyes'))
        assert.equal(+q().get('at'),second)
        if(second===limit-7.5){
          const saved=position(),eyes=q().get('eyes')
          await page.click('#lineView')
          assert(q().has('line'))
          assert.equal(q().get('eyes'),eyes)
          assert.equal(+q().get('at'),second)
          const post=position()
          assert.match(await page.textContent('article h2'),/Union line/)
          assert.equal(q().get('figure'),String(12*gap+4))
          assert(post[0]>saved[0]+8)
          await capture('line-'+gap)
          await slider.fill('35')
          await capture('line-early-'+gap)
          await slider.fill(String(second))
          if(gap===1){
            await page.mouse.move(187,185)
            await page.mouse.wheel(0,-100)
            await page.waitForFunction(()=>Number(new URL(location.href).searchParams.get('line').split(',')[2])>1)
            const line=q().get('line')
            assert.equal(q().get('eyes'),eyes)
            await page.reload()
            await page.waitForSelector('#lineView:visible')
            assert.equal(await page.getAttribute('#lineView','aria-pressed'),'true')
            assert.equal(q().get('line'),line)
            assert.deepEqual(position(),post)
          }
          await slider.fill(String(limit-6))
          assert.deepEqual(position(),post)
          await capture('line-smoke-'+gap)
          await slider.fill(String(second))
          await page.click('#lineView')
          assert.deepEqual(position(),saved)
          assert(!q().has('line'))
          assert.equal(q().get('eyes'),eyes)
        }
        if(second===100 && gap===0){
          const before=position()
          await page.reload()
          await page.waitForSelector('#march:visible')
          assert.equal(await slider.inputValue(),'100')
          assert.deepEqual(position(),before)
          assert.match(await page.textContent('#counter'),/^1:40/)
        }
      }
      const end=position()
      assert(end[0]-start[0]>105)
      assert(await page.isVisible('#nextScene'))
      console.log('travel',end[0]-start[0],start[1]-end[1])
      await slider.fill('12')
      assert.deepEqual(position(),start)
      await slider.fill(String(limit))
      if(gap!==2){
        await slider.fill('67')
        const initial=position()
        await page.click('#backToRanks')
        await page.waitForSelector('#backToRoad:visible')
        await capture('map-'+gap)
        assert.equal(q().get('ranks'),'1')
        assert.equal(await slider.inputValue(),'67')
        assert.deepEqual(position().slice(0,2),initial.slice(0,2))
        await slider.fill('75')
        assert(position()[0]>initial[0]+7)
        if(gap===0){
          const here=position()
          await page.reload()
          await page.waitForSelector('#backToRoad:visible')
          assert.equal(await slider.inputValue(),'75')
          assert.deepEqual(position(),here)
          await page.click('#roadGap')
          assert.equal(q().get('figure'),'16')
          assert.equal(await slider.inputValue(),'75')
          await page.click('#roadGap')
          await page.click('#roadGap')
          assert.equal(q().get('figure'),'4')
        }
        await page.click('#followCrossing')
        assert.equal(await slider.inputValue(),'75')
        assert.equal(q().get('figure'),String(gap*12+4))
        assert(!q().has('ranks') && q().has('eyes'))
        await page.click('#backToRanks')
        await page.click('#backToRoad')
        assert.equal(await slider.getAttribute('max'),'12')
        assert.equal(await slider.inputValue(),'12')
        assert(!q().has('march'))
      }
    }
    // A soldier in the third group has already halted by 2:20.
    await page.click('#backToRanks')
    await page.locator('#time').fill('140')
    await capture('late')
    const stopped=q().get('orbit').split(',').slice(0,2)
    await page.click('#followCrossing')
    assert.equal(q().get('at'),'140')
    await page.reload()
    await page.waitForSelector('#march:visible')
    assert.equal(await page.inputValue('#time'),'140')
    assert.deepEqual(q().get('orbit').split(',').slice(0,2),stopped)
    await page.click('#backToRanks')
    await page.click('#roadGap')
    assert.equal(q().get('figure'),'4')
    assert.equal(q().get('at'),'140')
    const moving=q().get('orbit').split(',').map(Number)
    await page.locator('#time').fill('145')
    assert(+q().get('orbit').split(',')[0]>moving[0]+5)
    await page.click('#followCrossing')
    await page.click('header .ambience')
    await page.locator('#time').fill('151')
    assert.equal(await page.evaluate(()=>reports),0)
    await page.click('#run')
    await page.waitForFunction(()=>document.querySelector('#time').valueAsNumber>156)
    await page.click('#run')
    const heard=await page.evaluate(()=>reports)
    console.log('Reports on the last approach',heard)
    assert.equal(heard,3)
    await page.locator('#time').fill(await page.getAttribute('#time','max'))
    await page.click('#nextScene')
    assert.equal(await page.inputValue('#focus'),'passage')
    assert.equal(await page.getAttribute('#time','max'),'24')
    assert(!q().has('figure') && !q().has('march'))
    assert.deepEqual(errors,[])
    console.log('All three approaches, reload, rewind and transfer passed')
  }finally{
    // Release the WebGL context before closing the browser process.
    await Promise.all(browser.contexts().map(context=>context.close()))
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
