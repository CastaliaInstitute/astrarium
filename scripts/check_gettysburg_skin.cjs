const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const base=process.argv.find(v=>v.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage()
    const errors=[]
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.route(base+'skin-test',r=>r.fulfill({contentType:'text/html',body:'<link rel="icon" href="data:,">'}))
    await page.goto(base+'skin-test')
    const samples=await page.evaluate(async()=>{
      const T=await import('../vendor/three.module.js')
      const {complexion}=await import('./people.js')
      const renderer=new T.WebGLRenderer()
      const scene=new T.Scene(),camera=new T.OrthographicCamera(-.001,.001,.001,-.001,.01,2)
      camera.position.z=1
      const sun=new T.DirectionalLight(0xffffff,3)
      const skin=complexion()
      const patch=new T.PlaneGeometry(.005,.005)
      patch.setAttribute('color',new T.BufferAttribute(new Float32Array(12).fill(1),3))
      const face=new T.InstancedMesh(patch,skin,1)
      face.setColorAt(0,new T.Color(1,1,1))
      face.frustumCulled=false
      scene.add(sun,face)
      const target=new T.WebGLRenderTarget(1,1)
      renderer.setRenderTarget(target)
      function read(x,z,dx,dz){
        patch.translate(x,-.021,z)
        face.setMatrixAt(0,new T.Matrix4().makeTranslation(-x,.021,-z))
        face.instanceMatrix.needsUpdate=true
        sun.position.set(dx,0,dz)
        renderer.render(scene,camera)
        const color=new Uint8Array(4)
        renderer.readRenderTargetPixels(target,0,0,1,1,color)
        patch.translate(-x,.021,-z)
        return Array.from(color.slice(0,3))
      }
      const ear=read(.078,0,0,-1),cheek=read(.04,.087,0,-1)
      const edge=read(.04,.087,1,-.07),front=read(.04,.087,0,1)
      sun.intensity=0
      const dark=read(.078,0,0,-1)
      target.dispose()
      renderer.dispose()
      return {ear,cheek,edge,front,dark}
    })
    console.log(samples)
    assert.deepEqual(errors,[])
    const {ear,cheek,edge,front,dark}=samples
    assert(ear[0]>ear[1]*2 && ear[0]>cheek[0]+10)
    assert(edge[0]>edge[1] && edge[0]<front[0])
    assert(dark.every(x=>x===0))
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
