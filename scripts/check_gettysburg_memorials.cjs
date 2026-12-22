const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({reducedMotion:'reduce'})
    page.setDefaultTimeout(90000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto('http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&detail=breach&at=12')
    await page.waitForSelector('#wallMarkers span:visible')
    assert.match(await page.innerText('#story'),/71st Pennsylvania/)
    for(const [width,height] of [[1120,840],[390,844],[320,740]]){
      await page.setViewportSize({width,height})
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
      const positions=await page.locator('#wallMarkers span').evaluateAll(nodes=>nodes.map(n=>{
        const b=n.getBoundingClientRect()
        return [b.x,b.y,b.width]
      }))
      const labels=await page.locator('#wallMarkers b').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().toJSON()))
      assert(labels[0].left>0 && labels[1].right<width && labels[0].right<labels[1].left)
      assert(positions[0][0]<positions[1][0])
      console.log(width,positions)
      assert(positions.every(([x,y,w])=>x>0 && x<width && y>0 && w>0))
      if(process.argv.includes('--capture'))await page.screenshot({path:'artifacts/gettysburg/memorials-'+width+'.jpg',quality:94})
    }
    await page.selectOption('#moment','morning')
    assert(await page.isHidden('#wallMarkers'))
    assert.equal(await page.locator('#focus option[value=breach]').count(),0)
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
