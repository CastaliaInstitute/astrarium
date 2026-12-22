const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:960,height:760},reducedMotion:'reduce'})
  page.setDefaultTimeout(Number(process.env.ATLAS_TEST_TIMEOUT || 30000))
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto((process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/')+'?place=cemetery-ridge&day=3')
  await page.waitForSelector('#dates button')
  const portrait=await page.evaluate(async()=>{
    const {field}=await import('./scenery.js')
    const g=field.getObjectByName('Distant figures').geometry
    const {joint,position}=g.attributes
    let triangles=0,lo=Infinity,hi=-Infinity
    for(let i=0;i<g.index.count;i+=3){
      const a=g.index.getX(i)
      if(joint.getY(a)!==5)continue
      triangles++
      for(let k=i;k<i+3;k++){
        const j=g.index.getX(k)
        if(joint.getX(j)!==6 || joint.getY(j)!==5)throw Error('Detached portrait')
        lo=Math.min(lo,position.getY(j))
        hi=Math.max(hi,position.getY(j))
      }
    }
    return {triangles,lo,hi}
  })
  assert(portrait.triangles>100 && portrait.triangles<300)
  assert(portrait.lo<1.49 && portrait.hi>1.65)
  console.log('Distant portrait',portrait)
  const draw=async (split,t)=>{
    const result=await page.evaluate(async ([split,t])=>{
      const {field}=await import('./scenery.js')
      const sections=field.children.filter(o=>o.name.endsWith(' section'))
      const sources=new Set()
      for(const batch of sections){
        const source=field.getObjectByName(batch.name.slice(0,-8))
        if(source.instanceMatrix.array.buffer!==batch.instanceMatrix.array.buffer)
          throw Error('Section detached from animation')
        sources.add(source)
        source.visible=!split
        source.frustumCulled=false
        batch.visible=split
      }
      if(!sources.size)throw Error('Missing draw sections')
      const counts={}
      field.parent.onAfterRender=renderer=>Object.assign(counts,renderer.info.render)
      const time=document.querySelector('#time')
      time.value=t
      time.dispatchEvent(new Event('input'))
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      // Capture inside the render frame. A composited browser screenshot
      // includes text and gradients over the WebGL canvas.
      const canvas=document.querySelector('section canvas')
      time.dispatchEvent(new Event('input'))
      const image=await new Promise(resolve=>requestAnimationFrame(()=>resolve(canvas.toDataURL())))
      return {counts,image}
    },[split,t])
    assert(result.image.length>10000)
    return {stats:result.counts,image:Buffer.from(result.image.split(',')[1],'base64')}
  }
  for(const [focus,t] of [['crowd',0],['crowd',5.5],['crowd',12],['person',5.5],['wall',5.5],['defenders',5.5]]){
    await page.selectOption('#focus',focus)
    const all=await draw(false,t),subset=await draw(true,t)
    console.log(focus,t,all.stats.triangles,subset.stats.triangles,all.stats.calls,subset.stats.calls,all.image.equals(subset.image))
    assert(subset.stats.triangles<all.stats.triangles)
    assert(all.image.equals(subset.image),'Culling changed visible pixels')
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
