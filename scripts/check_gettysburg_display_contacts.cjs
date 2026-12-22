const assert=require('node:assert/strict')
const {chromium}=require('playwright')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({reducedMotion:'reduce'})
    page.setDefaultTimeout(90000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto((process.argv[2]||'http://127.0.0.1:8764/battles/')+'?model=carriage')
    await page.waitForSelector('#studio canvas')
    await page.evaluate(async()=>{
      const T=await import('../vendor/three.module.js')
      const before=T.Scene.prototype.onBeforeRender
      T.Scene.prototype.onBeforeRender=function(...args){
        if(this.getObjectByName('Display contact shadows'))window.display=this
        return before.apply(this,args)
      }
    })
    for(const [kind,wheels] of [['carriage',2],['wagon',4],['horse',4],['team',2],['limber',2],['rifle',0]]){
      await page.click('[data-kind='+kind+']')
      const result=await page.evaluate(async kind=>{
        const T=await import('../vendor/three.module.js')
        const control=document.querySelector(kind==='carriage'?'#recoilTime':kind==='horse'?'#strideTime':'#unused')
        const m=new T.Matrix4(),p=new T.Vector3()
        const {legs,hoofPath}=await import('./draft.js')
        let error=0,offset=0,tip=0,count,hooves=0,raised=0,fold=0
        const frames=control?16:1
        for(let i=0;i<frames;i++){
          if(control){
            control.value=Number(control.max)*i/(frames-1)
            control.dispatchEvent(new Event('input'))
          }
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
          const tires=display.getObjectByName('tire')
          const floor=display.children.find(o=>o.material?.isShadowMaterial).position.y
          const marks=display.getObjectByName('Display contact shadows')
          count=marks.count
          if(!tires)continue
          function bottom(mesh,i){
            mesh.getMatrixAt(i,m)
            m.premultiply(mesh.matrixWorld)
            const pos=mesh.geometry.attributes.position
            let y=Infinity
            for(let j=0;j<pos.count;j++)y=Math.min(y,p.fromBufferAttribute(pos,j).applyMatrix4(m).y)
            return y-floor
          }
          for(let j=0;j<tires.count;j++){
            error=Math.max(error,Math.abs(bottom(tires,j)))
            const x=m.elements[12],z=m.elements[14]
            marks.getMatrixAt(j,m)
            offset=Math.max(offset,Math.hypot(m.elements[12]-x,m.elements[14]-z))
          }
          let index=tires.count
          display.traverse(body=>{
            if(!body.isSkinnedMesh || body.name!=='Horse')return
            const g=body.geometry.attributes
            for(const [j,leg] of legs.entries()){
              hooves++
              const joint=body.getObjectByName('hoof'+j)
              const foot=control?hoofPath(leg,Number(control.value)):{lift:0,pitch:0}
              fold=Math.max(fold,Math.abs(joint.rotation.x))
              if(Math.abs(joint.rotation.x-foot.pitch)>1e-6)throw Error('Unexpected hoof angle')
              const box=new T.Box3()
              for(let k=0;k<g.position.count;k++){
                if(g.position.getY(k)>.06 || g.skinIndex.getW(k)!==11+3*j)continue
                body.getVertexPosition(k,p).applyMatrix4(body.matrixWorld)
                box.expandByPoint(p)
              }
              if(box.isEmpty() || box.min.y<floor-.0001)throw Error('Invalid hoof contact')
              marks.getMatrixAt(index++,m)
              box.getCenter(p)
              if(Math.hypot(m.elements[12]-p.x,m.elements[14]-p.z)>.015)throw Error('Hoof shadow drift')
              if(foot.lift===0){
                if(Math.abs(box.min.y-floor)>.003 || m.elements[0]<.33)throw Error('Floating hoof')
              }else if(foot.lift>.09){
                raised++
                if(m.elements[0]>.12 || box.min.y-floor<.05)throw Error('Lifted hoof')
              }
            }
          })
          if(kind==='carriage')tip=Math.max(tip,Math.abs(bottom(display.getObjectByName('trailShoe'),0)))
        }
        return {count,error,offset,tip,hooves,raised,fold}
      },kind)
      console.log(kind,result)
      const feet=kind==='team'?24:kind==='horse'?4:0
      assert.equal(result.count,wheels+feet+Number(kind==='carriage'))
      if(kind==='horse')assert(result.raised>0 && result.fold>.2)
      assert(result.error<.004 && result.offset<.00001 && result.tip<.005)
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
