const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:980,height:820},reducedMotion:'no-preference'})
    page.setDefaultTimeout(90000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.route('**/studio.js',async route=>{
      const response=await route.fetch()
      const body=(await response.text()).replace("defender=equipmentModel('defender')",`
        defender=equipmentModel('defender')
        const apply=defender.userData.crouch
        window.poses=[]
        window.figure=defender
        defender.userData.crouch=t=>{
          apply(t)
          window.poses.push(t)
        }`)
      await route.fulfill({response,body})
    })
    await page.goto(base+'?place=culps-hill&day=2&detail=trench&at=3')
    await page.waitForFunction(()=>document.querySelector('#focus').value==='trench')
    await page.click('#browseScenes')
    await page.click('#modelsOpen')
    await page.click('[data-kind=trench]')
    await page.click('#sectionView')
    const step=async(name,goal)=>{
      await page.evaluate(()=>{window.poses=[]})
      await page.click('[data-stance='+name+']')
      await page.waitForFunction(t=>window.poses.at(-1)===t,goal)
      return page.evaluate(()=>window.poses)
    }
    const up=await step('stand',0),down=await step('crouch',1)
    for(const [i,values] of [up,down].entries()){
      assert(values.some(t=>t>0 && t<1))
      assert(values.every((v,j)=>!j || (i?v>=values[j-1]:v<=values[j-1])))
    }
    await page.emulateMedia({reducedMotion:'reduce'})
    assert.deepEqual(await step('stand',0),[0])
    const stats=await page.evaluate(async()=>{
      const T=await import('../vendor/three.module.js')
      const {sectionHeight}=await import('./earthworks.js')
      const sole=figure.getObjectByName('sole'),eyes=figure.getObjectByName('globe')
      const m=new T.Matrix4(),v=new T.Vector3(),p=sole.geometry.attributes.position
      const start=sole.instanceMatrix.array.slice()
      let gap=0,drift=0,top=0,previous=Infinity,drop=0
      for(let j=0;j<=40;j++){
        figure.userData.crouch(j/40)
        eyes.getMatrixAt(0,m)
        const h=m.elements[13]
        if(!(h<previous))throw Error('Unexpected head motion at '+j)
        previous=h
        if(!j)top=h
        drop=top-h
        for(let i=0;i<start.length;i++)drift=Math.max(drift,Math.abs(start[i]-sole.instanceMatrix.array[i]))
        for(let i=0;i<2;i++){
          sole.getMatrixAt(i,m)
          for(let k=0;k<p.count;k++)if(p.getY(k)<-.0029){
            v.fromBufferAttribute(p,k).applyMatrix4(m)
            gap=Math.max(gap,Math.abs(v.y-sectionHeight(v.x,v.z)))
          }
        }
      }
      return {drift,gap,drop}
    })
    console.log({riseFrames:up.length,lowerFrames:down.length,...stats})
    assert(stats.drift===0 && stats.gap<.02 && stats.drop>.3 && stats.drop<.55)
    assert.deepEqual(errors,[])
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
