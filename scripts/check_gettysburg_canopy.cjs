const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const base=process.argv.find(v=>v.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage()
    const errors=[]
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.route(base+'canopy-test',r=>r.fulfill({contentType:'text/html',body:'<link rel="icon" href="data:," />'}))
    await page.goto(base+'canopy-test')
    const result=await page.evaluate(async()=>{
      const T=await import('../vendor/three.module.js')
      const {canopyMap,canopyGLSL,woodlandSites}=await import('./landscape.js')
      const {sites,project}=await import('./terrain.js')
      const {town}=await import('./town.js')
      const {leister}=await import('./leister.js')
      const trees=woodlandSites([...sites,leister,town].map(t=>project(t.lat,t.lon)),()=>0)
      const {data,width,depth}=canopyMap(trees).image
      let missing=0
      for(const {x,z} of trees){
        const i=Math.floor(x/256),j=Math.floor(z/256)
        const layer=data[((j+64)*width+i+64)*2]
        const k=2*((layer*width+Math.floor(z/2)-j*128+2)*width+Math.floor(x/2)-i*128+2)
        if(!layer || data[k]+data[k+1]<120)missing++
      }
      const renderer=new T.WebGLRenderer()
      const scene=new T.Scene(),camera=new T.PerspectiveCamera()
      const map=canopyMap([{x:256,z:-256,w:12,h:18},{x:-257,z:255,w:5,h:5}])
      const uniforms={shadowUV:{value:1.1},treeCover:{value:map},treeSun:{value:new T.Vector3()},samplePoint:{value:new T.Vector2()}}
      const shader=new T.ShaderMaterial({uniforms,
        vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader:canopyGLSL+'uniform float shadowUV;uniform vec2 samplePoint;void main(){gl_FragColor=vec4(vec3(canopyLight(samplePoint,outsideShadow(vec3(shadowUV,.5,.5)))),1.);}'})
      const quad=new T.Mesh(new T.PlaneGeometry(2,2),shader)
      quad.frustumCulled=false
      scene.add(quad)
      const target=new T.WebGLRenderTarget(1,1)
      renderer.setRenderTarget(target)
      function sample(x,z,sx=0,sy=0){
        uniforms.treeSun.value.set(sx,sy,0).normalize()
        uniforms.samplePoint.value.set(x,z)
        renderer.render(scene,camera)
        const pixel=new Uint8Array(4)
        renderer.readRenderTargetPixels(target,0,0,1,1,pixel)
        return pixel[0]
      }
      const seam=[-.01,.01].flatMap(x=>[-.01,.01].map(z=>sample(256+x,-256+z)))
      const light=[sample(245,-256,1,1),sample(245,-256,-1,1),sample(267,-256,-1,1),
        sample(245,-256,1,-1),sample(-260.7,255,1,1),sample(-268,255,1,1)]
      uniforms.shadowUV.value=.96
      const edge=sample(245,-256,1,1)
      uniforms.shadowUV.value=.5
      const near=sample(245,-256,1,1)
      target.dispose()
      renderer.dispose()
      return {trees:trees.length,depth,bytes:data.byteLength,missing,seam,light,edge,near}
    })
    console.log(result)
    assert.deepEqual(errors,[])
    assert(result.trees>25000 && !result.missing && result.depth<256)
    assert(Math.max(...result.seam)<210 && Math.max(...result.seam)-Math.min(...result.seam)<=1)
    const [west,east,reverse,night,orchard,beyond]=result.light
    assert(result.edge>west && result.edge<result.near)
    assert(west<180 && reverse<180 && orchard<180 && east===255 && night===255 && beyond===255 && result.near===255)
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
