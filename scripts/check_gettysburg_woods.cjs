const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1024,height:810},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto((process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/')+'?place=cemetery-ridge&day=3&view=plan&pin=570,1590,100')
  await page.waitForSelector('#plan[aria-pressed=true]')
  const state=()=>page.evaluate(async()=>{
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
    const {field}=await import('./scenery.js')
    const group=field.parent.getObjectByName('Survey woodland')
    if(group.visible){
      const forms=new Map()
      for(const tile of group.children){
        const [trunks,far]=tile.children
        if(tile.customDepthMaterial?.onBeforeCompile!==tile.material.onBeforeCompile ||
           tile.customDepthMaterial.map!==tile.material.map)throw Error('Crown and shadow geometry differ')
        forms.set(tile.geometry.uuid,tile.geometry)
        if(trunks.count!==tile.count || far.instanceMatrix!==trunks.instanceMatrix ||
          trunks.visible===far.visible)throw Error('Missing or duplicate trunks')
      }
      if(forms.size!==4)throw Error('Missing canopy variation')
      for(const g of forms.values()){
        const p=g.attributes.position,n=g.attributes.normal
        // The outer tips must reach beyond the core without becoming
        // detached cards, even on a narrow tree. Check each of four fans.
        for(let i=p.count-16;i<p.count;i+=4){
          const radius=j=>Math.hypot(p.getX(j),p.getZ(j))
          if(Math.max(radius(i),radius(i+1))>.32 ||
             Math.min(radius(i+2),radius(i+3))<.44 ||
             p.getY(i+2)<=p.getY(i))throw Error('Disconnected peripheral shoot')
        }
        let projected=0
        for(let i=0;i<g.index.count;i+=3){
          const [a,b,c]=g.index.array.subarray(i,i+3)
          if(Math.min(n.getY(a),n.getY(b),n.getY(c))<.55)continue
          projected+=.5*Math.abs((p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a))-
            (p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a)))
        }
        if(!(projected>.65))throw Error('Sparse overhead crown '+projected)
      }
    }
    return {plants:field.parent.getObjectByName("Forest floor").children.map(m=>m.count),id:group.uuid,visible:group.visible,count:group.children.reduce((n,b)=>n+b.count,0),
      active:group.children.filter(b=>b.visible).length,total:group.children.length}
  })
  const start=await state()
  console.log(start)
  assert(start.visible && start.count>10000 && start.active<start.total)
  const capture=async name=>{
    if(process.argv.includes('--capture'))await page.locator('section').screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/woods-'+name+'.jpg'),quality:93})
  }
  // A saved pin keeps the sample in the same grove across changes to pan speed.
  await capture('above')
  await page.click('#walk')
  await page.waitForFunction(()=>document.querySelector('#walk').getAttribute('aria-pressed')==='true')
  const ground=await state()
  assert.equal(ground.plants[2],ground.plants[0]/8*30)
  assert(ground.plants[2]>1200 && ground.plants[2]<=4800)
  assert(ground.plants[3]>100 && ground.plants[3]<=560)
  console.log('Forest floor instance counts',ground.plants)
  await capture('ground')
  const floor=()=>page.evaluate(async()=>{
    const {field}=await import('./scenery.js')
    const patch=field.parent.getObjectByName('Forest floor')
    const limbs=patch.getObjectByName('Woodland roots and limbs')
    const tips=patch.getObjectByName('Woodland branch tips')
    if(!tips.count || tips.count*5!==limbs.count*2 || tips.count>tips.instanceMatrix.count)
      throw Error('Missing terminal forks')
    for(let i=0;i<tips.count;i++){
      const a=limbs.instanceMatrix.array,b=tips.instanceMatrix.array
      const start=16*(Math.floor(i/2)*5+3+i%2)
      for(let j=0;j<3;j++){
        const end=a[start+12+j]+.5*a[start+4+j]
        if(Math.abs(end-b[16*i+12+j])>.0003)throw Error('Detached foliage at '+i)
      }
    }
    return ['Woodland herbs','Woodland grasses','Woodland branch tips'].map(name=>{
      const mesh=patch.getObjectByName(name)
      if(mesh.count>mesh.instanceMatrix.count || mesh.count<300)throw Error('Invalid pool size')
      if(!mesh.geometry.attributes.normal.array.every(Number.isFinite))throw Error('Invalid leaf surface')
      let hash=2166136261
      for(const attribute of [mesh.instanceMatrix,mesh.instanceColor]){
        const words=new Uint32Array(attribute.array.buffer,0,attribute.itemSize*mesh.count)
        for(const word of words)hash=Math.imul(hash^word,16777619)
      }
      return [mesh.count,hash]
    })
  })
  const original=await floor()
  if(process.argv.includes('--capture')){
    const scene=page.locator('section>canvas')
    for(let i=0;i<8;i++)await scene.press('ArrowUp')
    await state()
    await capture('canopy')
    for(let i=0;i<8;i++)await scene.press('ArrowDown')
  }
  await page.click('#plan')
  await state()
  await page.click('#walk')
  await state()
  assert.deepEqual(await floor(),original,'Forest plants moved after a map round trip')
  console.log('Restored plant transforms and colors',original)
  assert((await state()).plants.every(n=>n>100))
  await page.click('#dates button:first-child')
  assert(!(await state()).visible)
  await page.selectOption('#place','3')
  await page.click('#dates button:nth-child(3)')
  await page.click('#flight')
  // At the aerial chart scale all reconstructed geometry is hidden.
  assert(!(await state()).visible)
  await page.click('#reset')
  const end=await state()
  assert(end.visible && start.id===end.id && start.count===end.count)
  assert.deepEqual(errors,[])
 }finally{
  await Promise.all(browser.contexts().map(context=>context.close()))
  await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
    if(browser.isConnected())reject(Error('Chrome did not disconnect'))
    else resolve()
  },10000))])
 }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
