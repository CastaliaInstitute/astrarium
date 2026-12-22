// Compare the actual visible image with all ground patches forcibly submitted.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:940,height:760},reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
    await page.goto(base)
    await page.waitForFunction(()=>document.querySelector('#position').textContent.includes('°'))
    for(const [date,subject] of [['Jul 1','horse'],['Jul 2','earth'],['Jul 3','wall'],['Jul 3','house']]){
      await page.locator('#dates').getByText(date).click()
      await page.selectOption('#focus',subject)
      async function render(cull){
        const total=await page.evaluate(async cull=>{
          const {field}=await import('./scenery.js')
          window.drawn=new Set()
          let total=0
          const active=field.parent.getObjectByName('Leister farm buildings').parent.children.find(g=>g.position.equals(field.position))
          const cover=active.children.find(g=>g.name.startsWith('Vegetation '))
          for(const mesh of [...field.children,...cover.children]){
            if(!['blade','fern','litter','culm'].includes(mesh.name)) continue
            mesh.frustumCulled=cull
            mesh.onBeforeRender=()=>window.drawn.add(mesh.id)
            total++
          }
          return total
        },cull)
        await page.locator('#time').fill('2')
        await page.locator('#time').fill('3')
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
        const image=await page.locator('canvas').screenshot()
        const count=await page.evaluate(()=>window.drawn.size)
        return {total,count,image}
      }
      const subset=await render(true),all=await render(false)
      console.log(subject,subset.count,'of',all.total,'ground patches')
      assert.equal(all.count,all.total)
      assert(subset.count>0 && subset.count<all.total)
      assert(subset.image.equals(all.image),'Culling changed visible pixels for '+subject)
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>process.stderr.write(String(e.stack??e)+'\n',()=>process.exit(1)))
