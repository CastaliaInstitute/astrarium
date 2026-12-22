const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage()
    const errors=[]
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.route(base+'hands-test',r=>r.fulfill({contentType:'text/html',body:'<link rel="icon" href="data:,">'}))
    await page.goto(base+'hands-test')
    const results=await page.evaluate(async()=>{
      const T=await import('../vendor/three.module.js')
      const {readPeople,handMaterial,handSurface,relaxedHand}=await import('./people.js')
      const {shapes}=await readPeople()
      const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
      renderer.setSize(720,480)
      document.body.appendChild(renderer.domElement)
      const scene=new T.Scene(),camera=new T.OrthographicCamera(-.18,.18,.12,-.12,.1,3)
      camera.position.set(1,-.09,0)
      camera.lookAt(0,-.09,0)
      renderer.setClearColor(0x263639)
      const sun=new T.DirectionalLight(0xfff4e3,2.1)
      sun.position.set(2,2,1)
      scene.add(sun,new T.HemisphereLight(0xe3f0ff,0xfac9a7,1.3))
      const material=handMaterial()
      const rest=[]
      for(const side of [1,-1]){
        const hand=side===1?shapes.leftHand:shapes.rightHand
        handSurface(hand,side)
        relaxedHand(hand,side)
        rest.push(hand.attributes.handRest.array)
        const edges=new Map(),index=hand.index.array
        for(let i=0;i<index.length;i++){
          const a=index[i],b=index[i%3===2?i-2:i+1]
          if(!edges.delete(b+':'+a))edges.set(a+':'+b,true)
        }
        if(edges.size)throw Error('Open wrist')
        for(const pose of hand.morphAttributes.position){
          const p=hand.attributes.position
          for(let i=0;i<p.count;i++)if(p.getY(i)>.01 && pose.getY(i)!==p.getY(i))throw Error('Wrist moved')
        }
        const mesh=new T.InstancedMesh(hand,material,1)
        mesh.frustumCulled=false
        mesh.setColorAt(0,new T.Color(0xc68e71))
        const pose=new T.Matrix4().makeRotationY(side===1?0:Math.PI)
        mesh.setMatrixAt(0,pose.setPosition(0,0,side*.064))
        mesh.setMorphAt(0,{morphTargetInfluences:side===1?[0]:[0,1]})
        mesh.morphTexture.needsUpdate=true
        scene.add(mesh)
      }
      window.relax=()=>{
        for(const mesh of scene.children.filter(c=>c.isInstancedMesh)){
          const right=mesh.geometry.morphAttributes.position.length===2
          mesh.setMorphAt(0,{morphTargetInfluences:right?[.85,0]:[.85]})
          mesh.morphTexture.needsUpdate=true
        }
        camera.position.set(1,-.53,.44)
        camera.lookAt(0,-.09,0)
        renderer.render(scene,camera)
      }
      renderer.render(scene,camera)
      const gl=renderer.getContext()
      const pixels=new Uint8Array(720*480*4)
      gl.readPixels(0,0,720,480,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
      const coverage=[0,0]
      for(let i=0;i<pixels.length;i+=4){
        if(pixels[i]>pixels[i+1]+12)coverage[Number((i/4)%720>=360)]++
      }
      return [rest[0].length,rest[0].every((v,i)=>Math.abs(v-rest[1][i])<1e-5),renderer.info.render.triangles,...coverage]
    })
    console.log(results)
    if(process.argv.includes('--capture'))await page.locator('canvas').screenshot({path:'artifacts/gettysburg/hands.jpg',quality:98})
    await page.evaluate(()=>window.relax())
    if(process.argv.includes('--capture'))await page.locator('canvas').screenshot({path:'artifacts/gettysburg/hands-relaxed.jpg',quality:98})
    assert.deepEqual(errors,[])
    assert(results[0]>1000 && results[1] && results[2]>1000 && results[3]>30000 && results[4]>30000)
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
