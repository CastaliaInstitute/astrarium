const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const root=process.argv[2]
const dir='artifacts/heritage-sculptures'
fs.mkdirSync(dir,{recursive:true})
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 if(process.env.FLIGHT){
  const page=await browser.newPage({viewport:{width:1080,height:680}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.name))
  await page.goto('https://astrarium.castalia.institute/unesco/?site=286',{waitUntil:'commit'})
  for(const [filename,phase] of [['','Inspecting the site terrain'],['study-pieta.glb','Inspecting details'],['study-torso.glb','Inspecting details']]){
    await page.waitForFunction(([file,phase])=>document.getElementById('models')?.value===file&&document.getElementById('phase')?.textContent.includes(phase),[filename,phase],{timeout:120000})
    if(!filename)await page.locator('#tour-startup').waitFor({state:'hidden',timeout:90000})
    await page.waitForTimeout(2300)
    await page.screenshot({path:dir+'/tour-'+(filename||'terrain')+'.jpg',quality:92})
    console.log(filename,phase)
  }
  await page.waitForFunction(()=>document.getElementById('phase').textContent.includes('In flight to'),null,{timeout:90000})
  assert.deepEqual(errors,[])
  console.log(await page.locator('#phase').textContent())
  return
 }
 for(const key of process.env.JAR?['banchiang']:['pieta','torso','venus','banchiang']){
 const page=await browser.newPage({viewport:{width:940,height:620}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.name))
 if(root)await page.route('**/*',route=>{
   const url=new URL(route.request().url())
   const f=path.join(root,url.pathname==='/unesco/'?'unesco/index.html':url.pathname)
   return url.hostname==='astrarium.castalia.institute'&&fs.existsSync(f)&&fs.statSync(f).isFile()?route.fulfill({path:f}):route.continue()
 })
 const id=key==='banchiang'?575:key==='venus'?970:286
 const filename='study-'+key+'.glb'
 await page.goto('https://astrarium.castalia.institute/unesco/?site='+id+'&model='+filename,{waitUntil:'commit'})
 await page.waitForFunction(()=>document.getElementById('phase')?.textContent.includes('Flying past'),null,{timeout:75000})
 assert.equal(await page.locator('#models').inputValue(),filename)
 assert.match(await page.locator('#coverage').textContent(),/illustrative/)
 for(const [name,w,h] of [['approach',940,620],['mobile',390,780],['desktop',1050,710]]){
   await page.setViewportSize({width:w,height:h})
   await page.waitForTimeout(name==='approach'?250:2450)
   await page.screenshot({path:dir+'/'+key+'-'+name+'.jpg',quality:92})
 }
 assert.deepEqual(errors,[])
 console.log(key,'OK')
 await page.close()
 }
 }finally{await browser.close()}
})().then(()=>process.exit(0)).catch(e=>{console.error(e.message.slice(0,180));process.exitCode=1})
