// Check the camera itself, site geometry and period changes for all 15 stops.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
const out=path.resolve(__dirname,'../artifacts/gettysburg/timeline')
const base=process.argv.find(arg=>arg.startsWith('http')) || 'http://127.0.0.1:8764/battles/'
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1080,height:780},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
  await page.goto(base)
  await page.waitForSelector('#dates [aria-pressed=true]')
  await page.evaluate(async()=>{
    const {field}=await import('./scenery.js')
    field.parent.onBeforeRender=(_,__,camera)=>{window.view=Array.from(camera.matrixWorld.elements)}
  })
  async function snapshot(){
    return page.evaluate(async()=>{
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      const {field}=await import('./scenery.js')
      const mesh=name=>field.getObjectByName(name)
      return {
        frame:document.querySelector('canvas').getBoundingClientRect().toJSON(),camera:window.view,story:document.querySelector('#story').textContent,
        title:document.querySelector('article h2').textContent,
        visible:field.visible,
        landmarks:field.parent.getObjectByName('Leister farm buildings').parent.children.map(g=>g.visible),
        trees:field.parent.getObjectByName('Vegetation '+(Number(document.querySelector('#place').value)+1))?.getObjectByName('limb')?.instanceMatrix.array.slice(0,160)??null,
        civilians:(mesh('shirt')?.count??0)+(mesh('bodice')?.count??0),soldiers:mesh('tunic')?.count??0,logs:mesh('timber')?.count??0,
        background:mesh('Distant figures')?.count??0,
        horses:field.children.filter(o=>o.name==='Horse').length
      }
    })
  }
  if(process.argv.includes('--capture')) fs.mkdirSync(out,{recursive:true})
  const stories=new Set()
  for(const [i,title] of ['Oak Ridge','Culp’s Hill','Cemetery Ridge','Lydia Leister House','Town square'].entries()){
    await page.selectOption('#place',String(i))
    await page.focus('canvas')
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('w')
    const start=await snapshot()
    assert.equal(start.camera.length,16)
    const counts=[]
    for(const label of ['Jul 1','Jul 2','Jul 3','2024']){
      await page.locator('#dates').getByText(label,{exact:true}).click()
      const state=await snapshot()
      assert.deepEqual(state.frame,start.frame)
      assert.deepEqual(state.camera,start.camera,title+' moved on '+label)
      assert.deepEqual(state.trees,start.trees,title+' vegetation moved')
      assert.equal(state.title,title)
      assert.equal(state.visible,label!=='2024')
      assert.deepEqual(state.landmarks,Array(5).fill(label!=='2024'))
      if(label==='2024') continue
      if(i===3 && label==='Jul 2'){
        const neck=()=>page.evaluate(async()=>{
          const {field}=await import('./scenery.js')
          return field.getObjectByName('Horse').skeleton.bones[1].rotation.x
        })
        const original=await neck()
        assert.equal(await page.isEnabled('#time'),true)
        await page.locator('#time').fill('4')
        assert.notEqual(await neck(),original)
        await page.locator('#time').fill('0')
        assert.equal(await neck(),original)
      }
      stories.add(state.story)
      counts.push(state.soldiers)
      assert.equal(state.background>0,(i===2 || i===3) && label==='Jul 3' || i===0 && label==='Jul 1')
      if(i===4) assert.equal(state.civilians,{'Jul 1':20,'Jul 2':11,'Jul 3':15}[label])
      if(i===1) assert.equal(state.logs>0,label!=='Jul 1')
      if(i===3) assert.equal(state.horses>0,label!=='Jul 1')
      if(process.argv.includes('--capture')){
        await page.screenshot({path:path.join(out,'site-'+(i+1)+'-day-'+label.at(-1)+'.jpg'),quality:88})
      }
    }
    assert.deepEqual(counts,[[64,0,0],[8,24,16],[8,18,100],[0,0,100],[18,0,0]][i])
    await page.locator('#dates').getByText('Jul 3',{exact:true}).click()
    assert.deepEqual((await snapshot()).camera,start.camera)
    console.log('Fixed view verified for',title)
  }
  assert.equal(stories.size,15)
  await page.selectOption('#place','auto')
  await page.locator('#dates').getByText('Jul 1',{exact:true}).click()
  assert.equal((await snapshot()).title,'Oak Ridge')
  await page.setViewportSize({width:390,height:844})
  await page.goto(base+'?place=culps-hill&day=1&arrival=nautilus')
  await page.waitForSelector('#dates [aria-pressed=true]')
  assert.equal(await page.locator('#place').inputValue(),'1')
  assert.equal(await page.locator('#dates [aria-pressed=true]').innerText(),'Jul 1')
  const frame=await page.locator('canvas').boundingBox()
  for(const label of ['Jul 2','Jul 3','2024']){
    await page.locator('#dates').getByText(label,{exact:true}).click()
    assert.deepEqual(await page.locator('canvas').boundingBox(),frame)
  }
  assert.equal(new URL(page.url()).searchParams.get('day'),'3')
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().then(()=>process.exit(0),e=>process.stderr.write(String(e.stack??e)+'\n',()=>process.exit(1)))
