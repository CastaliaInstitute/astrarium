// Exercise actual browser audio, pointer events and D-pad timing against the
// native episode shell. Only the Android drawing bridge is stubbed.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const base='player/projectorlauncher/build/episodeAssets/lula'
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required']})
 try{
  const p=await browser.newPage()
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/*',r=>{
   const key=new URL(r.request().url()).pathname
   const file=[base,'parent-pwa'].map(root=>root+key).find(f=>fs.existsSync(f))
   return file?r.fulfill({path:file}):r.abort()
  })
  await p.addInitScript(()=>{
   window.LulaStage={loaded:()=>true,pilot(){},playing(){},beat(){},cue(index){window.current=index}}
  })
  await p.goto('https://episode.test/native.html?start=970')
  const button=t=>p.getByRole('button',{name:t})
  await button(/Right curtain/).click({timeout:10000})
  await p.waitForTimeout(2150)
  assert.equal(await p.evaluate(()=>window.current),87)
  await button(/Left curtain/).click()
  await p.waitForFunction(()=>window.current===88)
  await button(/Right curtain/).waitFor({timeout:13000})
  await p.keyboard.press('ArrowLeft')
  await p.waitForTimeout(2150)
  assert.equal(await p.evaluate(()=>window.current),88)
  await p.keyboard.press('ArrowRight')
  await p.waitForFunction(()=>window.current===89)
  assert.deepEqual(errors,[])
  console.log('Chrome played both calls, held both retries and advanced in reveal order.')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
