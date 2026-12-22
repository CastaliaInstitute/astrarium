const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
  const {westernSlope}=await import('../parent-pwa/battles/summit.js')
  const rocks=[],paths=[]
  westernSlope((shape,color,x,y,z,w,h,d)=>{
    if(shape.startsWith('fieldstone') && w>.25)rocks.push([x,z,w,d])
  },()=>0,()=>{},2,{id:'featured'},p=>paths.push(p))
  assert.equal(paths.length,33)
  for(const [i,p] of paths.entries()){
    for(let k=0;k<=80;k++){
      const x=p.x+p.dx*k/80,z=p.z+p.dz*k/80
      for(const [a,b,w,d] of rocks){
        assert(Math.hypot((a-x)/(.62*w+.5),(b-z)/(.62*d+.5))>1,'Route intersects rock')
      }
      for(const q of paths.slice(0,i)){
        const t=Math.max(0,Math.min(1,((x-q.x)*q.dx+(z-q.z)*q.dz)/(q.dx*q.dx+q.dz*q.dz)))
        assert(Math.hypot(x-q.x-t*q.dx,z-q.z-t*q.dz)>1,'Paths converge')
      }
    }
  }
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'})
    page.setDefaultTimeout(120000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    await page.goto(base+'?place=little-round-top&day=2&detail=summit&moment=morning')
    await page.waitForSelector('#moment:visible')
    assert.equal(await page.inputValue('#focus'),'summit')
    const inspect=()=>page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      return {
        rocks:field.children.filter(m=>m.name.startsWith('fieldstone')).reduce((s,m)=>s+m.count,0),
        soldiers:field.getObjectByName('tunic')?.count??0
      }
    })
    const morning=await inspect()
    const near=await page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      return field.children.filter(m=>m.name.startsWith('fieldstoneLarge')).map(m=>[m.count,m.geometry.index.count])
    })
    assert.equal(near.length,5)
    assert(near.every(([n,length])=>n>0 && length>=6000))
    console.log('Detailed outcrops',near.reduce((total,[n])=>total+n,0))
    assert(morning.rocks>1000 && !morning.soldiers)
    await page.selectOption('#moment','featured')
    const afternoon=await inspect()
    assert.equal(afternoon.rocks,morning.rocks)
    assert.equal(afternoon.soldiers,55)
    await page.selectOption('#focus','lowerSlope')
    await page.locator('#time').fill('6')
    assert.match(await page.innerText('#story'),/illustrative/)
    assert.equal(new URL(page.url()).searchParams.get('detail'),'lowerSlope')
    const ranks=()=>page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      return field.getObjectByName('Distant figures')?.count??0
    })
    assert.equal(await ranks(),108)
    await page.reload()
    await page.waitForFunction(()=>document.querySelector('#focus').value==='lowerSlope')
    assert.equal(await page.inputValue('#time'),'6')
    if(process.argv.includes('--capture'))await page.locator('section').screenshot({path:'artifacts/gettysburg/lower-slope.jpg',quality:95})
    await page.selectOption('#focus','ascent')
    assert.match(await page.textContent('#story'),/140th New York/)
    const seek=async t=>{
      await page.locator('#time').fill(String(t))
      return page.evaluate(async count=>{
        const {field}=await import('./scenery.js')
        const coats=field.getObjectByName('tunic').instanceMatrix.array
        return Array.from({length:count},(_,i)=>{
          const k=(22+i)*16+12
          return Array.from(coats.slice(k,k+3))
        })
      },paths.length)
    }
    const start=await seek(0),middle=await seek(6),end=await seek(12)
    for(let i=0;i<start.length;i++){
      assert(end[i][0]-start[i][0]>4 && end[i][1]>start[i][1], 'Expected uphill movement '+i)
      assert(start[i][0]<middle[i][0] && middle[i][0]<end[i][0])
    }
    assert.deepEqual(await seek(6),middle)
    assert.equal(new URL(page.url()).searchParams.get('detail'),'ascent')
    await page.reload()
    await page.waitForSelector('#moment:visible')
    assert.equal(await page.inputValue('#focus'),'ascent')
    assert.equal(await page.inputValue('#time'),'6')
    assert.deepEqual(await seek(6),middle)
    await page.selectOption('#focus','climber')
    const result=await page.evaluate(async()=>{
      const {field,animateFigures,figurePoint,fieldShots}=await import('./scenery.js')
      const T=await import('../vendor/three.module.js')
      const hands=field.getObjectByName('grip'),rifles=field.getObjectByName('carriedArm')
      const m=new T.Matrix4(),hand=new T.Vector3(),stock=new T.Vector3()
      let error=0
      const track=[]
      for(let k=0;k<=48;k++){
        animateFigures(k*.25)
        track.push(figurePoint(7))
        for(let i=0;i<rifles.count;i++){
          // The supporting hand slides back while shouldering the rifle.
          const shot=fieldShots.find(s=>s.weapon===i)
          const t=k*.25-shot?.time
          const raise=shot?T.MathUtils.smoothstep(t,-2.4,-1.06)*(1-T.MathUtils.smoothstep(t,.8,2.14)):0
          for(const j of [0,1]){
            hands.getMatrixAt(i*2+j,m)
            hand.set(-.031,-.081,0).applyMatrix4(m)
            rifles.getMatrixAt(i,m)
            stock.set(0,j?.232-.35*raise:-.213,j?0:.006).applyMatrix4(m)
            error=Math.max(error,hand.distanceTo(stock))
          }
        }
      }
      animateFigures(6)
      return {error,count:rifles.count,hands:hands.count,track}
    })
    assert(result.count>25 && result.hands===2*result.count)
    assert(result.error<.001,'Hand slipped from stock by '+result.error+' m')
    assert(result.track.at(-1)[0]-result.track[0][0]>4)
    console.log('Two-handed carries',result.count,'maximum grip error (m)',result.error)
    await seek(4)
    await page.reload()
    await page.waitForSelector('#moment:visible')
    assert.equal(await page.inputValue('#focus'),'climber')
    assert.equal(await page.inputValue('#time'),'4')
    if(process.argv.includes('--capture'))await page.locator('section').screenshot({path:'artifacts/gettysburg/climber.jpg',quality:95})
    await page.selectOption('#moment','evening')
    assert.equal(await page.locator('#focus option[value=ascent]').count(),0)
    assert.equal(await page.locator('#focus option[value=lowerSlope]').count(),0)
    assert.equal(await ranks(),0)
    assert.deepEqual(await inspect(),{rocks:morning.rocks,soldiers:22})
    await page.locator('#dates button').nth(3).click()
    assert((await inspect()).rocks>morning.rocks+300)
    assert.match(await page.textContent('#story'),/breastworks/)
    await page.click('#walk')
    await page.waitForSelector('#walk[aria-pressed=true]')
    await page.reload()
    await page.waitForSelector('#walk[aria-pressed=true]')
    assert.equal(await page.inputValue('#place'),'6')
    await page.goto(base+'?chapter=little-round-top&at=6')
    await page.waitForSelector('#journey:visible')
    assert.equal(await page.inputValue('#place'),'6')
    if(process.argv.includes('--capture')){
      for(const width of [390,1280]){
        await page.setViewportSize({width,height:850})
        await page.locator('section').screenshot({path:'artifacts/gettysburg/summit-'+width+'.jpg',quality:95})
      }
    }
    assert.deepEqual(errors,[])
    console.log('Summit direct links, exposed slope, defense, stone works, walking and chapter passed')
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
