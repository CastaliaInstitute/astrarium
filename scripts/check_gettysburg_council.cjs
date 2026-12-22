const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1100,height:810},reducedMotion:'reduce'})
  page.setDefaultTimeout(Number(process.env.ATLAS_TEST_TIMEOUT || 30000))
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
  await page.goto(base+'?chapter=10')
  await page.waitForSelector('#journey:visible')
  async function check(id,glow){
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    assert.equal(await page.inputValue('#moment'),id)
    const state=await page.evaluate(async()=>{
      const {councilLight}=await import('./surfaces.js')
      const {field}=await import('./scenery.js')
      return [councilLight.value.w,field.parent.children.filter(c=>c.isPointLight && c.visible).length]
    })
    assert.deepEqual(state,[glow,2*glow])
  }
  await check('council',1)
  assert.match(await page.textContent('#story'),/decided to stay/)
  if(process.argv.includes('--capture'))await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/council.jpg'),quality:94})
  await page.click('#later')
  await check('predawn',0)
  await page.click('#earlier')
  await check('council',1)
  await page.click('#startStory')
  await page.selectOption('#moment','featured')
  await check('featured',0)
  await page.selectOption('#moment','council')
  await check('council',1)
  assert.equal(new URL(page.url()).searchParams.get('moment'),'council')
  await page.setViewportSize({width:390,height:844})
  assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
  await page.locator('#dates').getByText('2024').click()
  await check('council',0)
  assert.deepEqual(errors,[])
  console.log('Council chapter, dawn, afternoon, direct link, mobile width and modern lighting passed')
 }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
