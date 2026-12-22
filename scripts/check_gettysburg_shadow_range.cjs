const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1080,height:840},reducedMotion:'reduce'})
    page.setDefaultTimeout(120000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto((process.argv[2]||'http://127.0.0.1:8764/battles/')+'?place=cemetery-ridge&day=3&detail=formations&at=6')
    await page.waitForSelector('#moment:visible')
    const coverage=()=>page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      const T=await import('../vendor/three.module.js')
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      const sun=field.parent.children.find(o=>o.isDirectionalLight && o.castShadow)
      const crowd=field.getObjectByName('Distant figures')
      const p=new T.Vector3(),m=new T.Matrix4()
      const view=sun.shadow.camera
      let covered=0,prior=0
      for(let i=0;i<crowd.count;i++){
        crowd.getMatrixAt(i,m)
        p.setFromMatrixPosition(m).applyMatrix4(crowd.matrixWorld)
        p.y+=.9
        p.applyMatrix4(sun.shadow.matrix)
        const distance=Math.max(Math.abs(p.x-.5),Math.abs(p.y-.5))*2*view.right
        if(distance<38)prior++
        if(distance<view.right-1 && p.z>0 && p.z<1)covered++
      }
      return {covered,prior,span:view.right*2,pixels:sun.shadow.map.width}
    })
    for(const width of [1080,390]){
      await page.setViewportSize({width,height:840})
      const wide=await coverage()
      console.log(width,wide)
      assert.equal(wide.covered,1620)
      assert(wide.prior<wide.covered*.6)
      assert.equal(wide.pixels,1536)
      await page.selectOption('#focus','wall')
      assert.equal((await coverage()).span,76)
      await page.selectOption('#focus','formations')
      assert.deepEqual(await coverage(),wide)
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
