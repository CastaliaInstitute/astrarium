const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1120,height:810},reducedMotion:'reduce'})
  page.setDefaultTimeout(Number(process.env.ATLAS_TEST_TIMEOUT||30000))
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
  await page.goto(base+'?place=culps-hill&day=2&detail=pair')
  await page.waitForFunction(()=>document.querySelector('#focus').value==='pair')
  for(const day of [2,3,1]){
    if(day!==2)await page.locator('#dates').getByText('Jul '+day).click()
    await page.selectOption('#focus','pair')
    assert.equal(new URL(page.url()).searchParams.get('detail'),'pair')
    assert.match(await page.textContent('#story'),/anonymous/)
    const result=await page.evaluate(async()=>{
      const {field,animateFigures}=await import('./scenery.js')
      const T=await import('../vendor/three.module.js')
      const heads=field.getObjectByName('hatBand')
      const soles=field.getObjectByName('sole')
      const sample=t=>{
        animateFigures(t)
        return Array.from({length:heads.count},(_,i)=>{
          const m=new T.Matrix4()
          heads.getMatrixAt(i,m)
          return {p:new T.Vector3().setFromMatrixPosition(m),f:new T.Vector3(0,0,1).transformDirection(m)}
        })
      }
      sample(0)
      const start=heads.instanceMatrix.array.slice(),feet=soles.instanceMatrix.array.slice()
      const angles=[]
      for(const [i,t] of [[2,.45],[7,4.17],[16,7.54]]){
        if(i+1>=heads.count)continue
        const pair=sample(t+1.68)
        for(const [a,b] of [[i,i+1],[i+1,i]])angles.push(pair[a].f.angleTo(pair[b].p.clone().sub(pair[a].p)))
      }
      sample(0)
      return {angles,rewind:start.every((v,i)=>v===heads.instanceMatrix.array[i]),fixed:feet.every((v,i)=>v===soles.instanceMatrix.array[i])}
    })
    console.log(day,result)
    assert.equal(result.angles.length,day===1?2:day===2?6:4)
    assert(result.angles.every(a=>a<.33) && result.fixed && result.rewind)
    for(const width of [1120,390]){
      await page.setViewportSize({width,height:width===390?844:810})
      await page.evaluate(async()=>{
        const {field}=await import('./scenery.js')
        const T=await import('../vendor/three.module.js')
        field.parent.onBeforeRender=(_,__,camera)=>{
          const m=new T.Matrix4(),heads=field.getObjectByName('hatBand')
          const rect=document.querySelector('canvas').getBoundingClientRect()
          window.centers=[2,3].map(i=>{
            heads.getMatrixAt(i,m)
            const v=new T.Vector3(0,-.05,0).applyMatrix4(m).applyMatrix4(field.matrixWorld).project(camera)
            return [rect.left+rect.width*(1+v.x)/2,rect.top+rect.height*(1-v.y)/2]
          })
        }
      })
      await page.locator('#time').fill('0')
      await page.locator('#time').fill('2.1')
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
      assert(await page.evaluate(()=>window.centers.every(([x,y])=>{
        const rect=document.querySelector('canvas').getBoundingClientRect()
        if(x<38 || x>rect.width-38 || y<rect.top+45 || y>rect.bottom-45)return false
        return ![...document.querySelectorAll('h1,section button,#focus')].some(el=>{
          const r=el.getBoundingClientRect()
          return x>=r.left-24 && x<=r.right+24 && y>=r.top-24 && y<=r.bottom+24
        })
      })))
      if(day===2 && process.argv.includes('--capture'))await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/glances'+(width===390?'-mobile':'')+'.jpg'),quality:93})
      await page.evaluate(async()=>{const {field}=await import('./scenery.js');field.parent.onBeforeRender=()=>{}})
    }
    await page.click('#reset')
    assert.doesNotMatch(await page.textContent('#story'),/anonymous/)
    assert(!new URL(page.url()).searchParams.has('detail'))
    if(day===1){
      await page.selectOption('#place','0')
      assert.equal(await page.locator('#focus option[value=pair]').count(),0)
    }
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
