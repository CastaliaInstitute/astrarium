// Cross-check model distances against independent manual measurements of
// the PA-341 lot plan and inspect both new viewpoints in the live viewer.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const base=process.argv.find(a=>a.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const {barn,buildBarn}=await import('../parent-pwa/battles/leister.js')
  // Sheet 1 at 1000 px wide. The 0–100 ft scale spans about 216 px.
  const metres=30.48/216
  assert(Math.abs(barn.width-47*metres)<.3)
  assert(Math.abs(barn.length-79*metres)<.5)
  assert(Math.abs(Math.hypot(barn.x,barn.z)-Math.hypot(412,17)*metres)<2)
  const parts=[]
  buildBarn((...p)=>parts.push(p),(x,z)=>174+.041*x-.028*z)
  for(const [shape,color,x,y,z,w,h,d,...angles] of parts){
    assert([color,x,y,z,w,h,d,...angles].every(Number.isFinite))
    assert(w>0 && h>0 && d>0)
    assert(Math.abs(x-barn.x)<5 && Math.abs(z-barn.z)<6.2)
  }
  assert(parts.some(p=>p[0]==='bark') && parts.filter(p=>p[0]==='slate').length===3)
  console.log(parts.length,'barn components, separation',Math.hypot(barn.x,barn.z),'m')
  const {angle,angleRuns,farmLines,fieldRails}=await import('../parent-pwa/battles/parcels.js')
  const terrain=(x,z)=>160+.04*x-.023*z
  const counts={bark:0,planks:0,verge:0}
  assert.equal(farmLines().length,11)
  const {leister}=await import('../parent-pwa/battles/leister.js')
  let joins=0
  fieldRails((shape,color,x,y,z,w,h,d,...angles)=>{
    counts[shape]++
    assert([x,y,z,w,h,d,...angles].every(Number.isFinite))
    assert(Math.abs(x-20.73-.044*z)>7)
    assert(Math.hypot(x+28,z)>56)
    if(shape==='verge')assert(Math.abs(y-terrain(x,z)+.018)<1e-6)
    if(shape==='bark' || shape==='planks'){
      const north=(leister.lat-angle.lat)*111030-z,east=x+(leister.lon-angle.lon)*85590
      for(const [a,b,c,d] of angleRuns){
        const u=((north-a)*(c-a)+(east-b)*(d-b))/((c-a)**2+(d-b)**2)
        if(u<=0 || u>=1)continue
        const distance=Math.hypot(north-a-u*(c-a),east-b-u*(d-b))
        assert(distance>.35,'Wooden rails or posts intersect the wall')
        if(shape==='bark' && distance<.55)joins++
      }
    }
    if(shape==='planks'){
      const tilt=angles[2]
      assert(Math.abs(Math.sin(tilt)*w)<.17)
    }
  },terrain)
  assert.equal(joins,2)
  assert(counts.planks>3000 && counts.bark>1000 && counts.verge>6000)
  console.log('Farm boundaries and road clearance passed',counts)
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    for(const width of [1200,390]){
      await page.setViewportSize({width,height:width===390?844:800})
      await page.goto(base+'?place=leister-house&day=2&detail=barn')
      await page.waitForFunction(()=>document.querySelector('#focus').value==='barn')
      for(const name of ['barn','yard','fields','rows']){
        await page.selectOption('#focus',name)
        await page.waitForFunction(n=>document.querySelector('article h2').textContent===n,
          name==='rows'?'Among the rows':name==='fields'?'Farm fields':name==='barn'?'Leister barn':'Leister farm')
        assert.equal(new URL(page.url()).searchParams.get('detail'),name)
        await page.waitForTimeout(300)
        const position=await page.innerText('#position')
        if(name==='barn') assert.match(position,/39.81436° N · 77.23279° W/)
        if(process.argv.includes('--capture')) await page.screenshot({
          path:path.resolve(__dirname,'../artifacts/gettysburg/leister-'+name+'-'+width+'.jpg'),quality:94})
        await page.locator('#dates').getByText('2024').click()
        assert.equal(await page.innerText('#position'),position)
        await page.locator('#dates').getByText('Jul 2').click()
        assert.equal(await page.innerText('#position'),position)
      }
      await page.click('#reset')
      assert.equal(new URL(page.url()).searchParams.has('detail'),false)
      assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
      console.log(width,'farm views passed')
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>process.stderr.write(String(e.stack??e)+'\n',()=>process.exit(1)))
