const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:960,height:760},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto((process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/')+'?place=cemetery-ridge&day=3')
  await page.waitForSelector('#dates button')
  for(const focus of ['crowd','person','wall']){
   await page.selectOption('#focus',focus)
   const result=await page.evaluate(async()=>{
     const {field}=await import('./scenery.js')
     const scene=field.parent
     const frames=[],counts={}
     const old=scene.onAfterRender
     scene.onAfterRender=(renderer,...args)=>{
       frames.push({...renderer.info.render})
       old.call(scene,renderer,...args)
     }
     const record=m=>{
       if(!m.isInstancedMesh)return
       for(const hook of ['onBeforeRender','onBeforeShadow']){
         const fn=m[hook]
         m[hook]=function(...args){
           fn.apply(this,args)
           const name=(hook==='onBeforeShadow'?'shadow ':'')+(m.name||m.parent.name||'other')
           counts[name]=(counts[name]||0)+m.count*(m.geometry.index?.count||m.geometry.attributes.position.count)/3
         }
       }
     }
     scene.traverse(record)
     const time=document.querySelector('#time')
     async function seek(t){
       time.value=t
       time.dispatchEvent(new Event('input'))
       await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
     }
     await seek(5)
     const top=Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,10)
     const start=performance.now()
     for(let i=1;i<=10;i++)await seek(5+.05*i)
     scene.onAfterRender=old
     return {frame:frames.at(-1),sampleMs:Math.round((performance.now()-start)/10),top}
   })
   console.log(focus,result)
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
