const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
async function verify(){
 const b=await chromium.launch({args:['--enable-unsafe-swiftshader']})
 try{
  const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true})
  const errors=[]
  p.setDefaultTimeout(80000)
  p.on('pageerror',e=>{console.log(e.message);errors.push(e)})
  if(process.env.STAGE)await p.route('**/lcars/**',r=>{
   const name=path.basename(new URL(r.request().url()).pathname)
   if(['nautilus-atlas.js','nautilus-atlas.css','saucer-world.html','saucer-world.js'].includes(name)){
    const file=path.join(process.env.STAGE,name)
    if(fs.existsSync(file))return r.fulfill({path:file})
   }
   return r.continue()
  })
  await p.goto(process.argv[2]||'https://astrarium.castalia.institute/lcars/saucer-world.html?camera=reality&atlas=earth&v=507',{waitUntil:'domcontentloaded'})
  await p.waitForSelector('#world.atlasOrbit')
  const nav=p.locator('#world>.astrolabeMirror[data-station=navigation]')
  assert.equal(await p.locator('#atlasDock:visible,#touchFlight button:visible').count(),0)
  await nav.tap()
  await p.waitForSelector('#atlasHits button')
  console.log(await p.locator('#atlasHits button').allTextContents())
  if(process.env.SNAPSHOT)await p.screenshot({path:process.env.SNAPSHOT})
  await p.locator('#atlasQuery').fill('Apollo 11')
  await p.locator('#atlasHits button').first().tap()
  await p.waitForSelector('#navigationDrawer:not([open])',{state:'attached'})
  assert.match(await p.locator('#atlasStatus').textContent(),/Apollo 11/)
  await nav.tap()
  await p.locator('#atlasLayers').tap()
  await p.waitForSelector('#atlasOptions')
  await p.check('#atlasOptions input[value=political]')
  await p.waitForSelector('#atlasOptions input[value=political]:enabled')
  assert(await p.isChecked('#atlasOptions input[value=political]'))
  assert.deepEqual(errors,[])
  console.log('Destination suggestions, lunar selection and Earth layers passed')
 }finally{await b.close()}
}
verify().catch(e=>{console.error(e);process.exitCode=1})
