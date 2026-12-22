const assert=require('node:assert/strict')
const {chromium}=require('playwright')
;(async()=>{
 const {contacts,hoofPath}=await Promise.all([import('../parent-pwa/battles/ambience.js'),import('../parent-pwa/battles/draft.js')]).then(([a,b])=>({...a,...b}))
 let count=0
 for(let i=1;i<=1200;i++)for(const leg of contacts((i-1)/100,i/100)){
   assert.equal(hoofPath(leg,i/100).lift,0)
   count++
 }
 assert.equal(count,35)
 assert.deepEqual(contacts(0,6),[])
 assert.deepEqual(contacts(4,0),[])
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']})
 try{
  const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:390,height:844}})
  page.setDefaultTimeout(240000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    const connect=AudioNode.prototype.connect
    window.starts=0;window.rumbles=0;window.reports=0
    window.steps=[]
    AudioNode.prototype.connect=function(target,...args){
      if(target instanceof AudioDestinationNode){
        window.master=this
        window.meter=this.context.createAnalyser()
        connect.call(this,meter)
        const silence=this.context.createGain()
        silence.gain.value=0
        connect.call(meter,silence)
        return connect.call(silence,target)
      }
      return connect.call(this,target,...args)
    }
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      window.starts++
      if(Math.abs(this.buffer.duration-.72)<.001)window.reports++
      if(Math.abs(this.buffer.duration-1.6)<.001)window.rumbles++
      if(Math.abs(this.buffer.duration-.23)<.001)steps.push(this.playbackRate.value)
      return start.apply(this,args)
    }
    window.power=()=>{
      const samples=new Float32Array(meter.fftSize)
      meter.getFloatTimeDomainData(samples)
      return Math.max(...samples.map(Math.abs))
    }
  })
  await page.goto('http://127.0.0.1:8764/battles/?place=oak-ridge&day=1&detail=wagon')
  await page.waitForFunction(()=>document.querySelector('#focus').value==='wagon')
  await page.evaluate(async()=>{await navigator.serviceWorker.register('../sw.js');await navigator.serviceWorker.ready})
  await page.context().setOffline(true)
  await page.reload()
  await page.waitForFunction(()=>document.querySelector('#focus').value==='wagon')
  assert.equal(await page.evaluate(()=>starts),0)
  await page.click('header .ambience')
  assert.equal(await page.evaluate(()=>master.gain.value),0)
  await page.click('#run')
  await page.waitForFunction(()=>power()>.002)
  await page.waitForFunction(()=>starts>=2)
  await page.click('#run')
  await page.waitForFunction(()=>master.gain.value===0)
  await page.click('#expand')
  assert.equal(await page.getAttribute('#cinema .ambience','aria-pressed'),'true')
  assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
  await page.click('#cinema .ambience')
  await page.click('#restore')
  assert.equal(await page.getAttribute('header .ambience','aria-pressed'),'false')
  await page.click('header .ambience')
  await page.click('#run')
  await page.waitForFunction(()=>power()>.002)
  await page.click('#dates button:first-child')
  await page.waitForFunction(()=>master.gain.value===0)
  for(const [place,detail] of [['cemetery-ridge','crowd'],['town-square','residents']]){
    await page.goto('http://127.0.0.1:8764/battles/?place='+place+'&day=3&detail='+detail)
    await page.waitForFunction(id=>document.querySelector('#focus').value===id,detail)
    await page.click('header .ambience')
    await page.locator('#time').fill('3')
    assert.equal(await page.evaluate(()=>steps.length),0)
    await page.click('#run')
    await page.waitForFunction(()=>steps.length>0 || document.querySelector('#run').textContent==='Replay')
    const rates=await page.evaluate(()=>steps.slice())
    assert(rates.length>0 && rates.every(v=>v>.90 && v<1.10))
    await page.locator('#time').fill('1')
    await page.waitForFunction(()=>master.gain.value===0)
    const stopped=await page.evaluate(()=>starts)
    await page.waitForTimeout(250)
    assert.equal(await page.evaluate(()=>starts),stopped)
    console.log(place,rates.length,'nearby footsteps, quiet seek and pause passed')
  }
  await page.goto('http://127.0.0.1:8764/battles/?place=oak-ridge&day=1&detail=oakLine&at=5')
  await page.waitForSelector('#moment:visible')
  await page.click('header .ambience')
  await page.locator('#time').fill('7.5')
  assert.equal(await page.evaluate(()=>reports),0)
  await page.locator('#time').fill('5.8')
  await page.click('#run')
  await page.waitForFunction(()=>reports>0 || document.querySelector('#run').textContent==='Replay')
  assert(await page.evaluate(()=>reports>0))
  await page.locator('#time').fill('9')
  const heard=await page.evaluate(()=>reports)
  await page.waitForFunction(()=>master.gain.value===0)
  await page.locator('#time').fill('6')
  assert.equal(await page.evaluate(()=>reports),heard)
  console.log('Oak Ridge playback and quiet seek passed')
  await page.goto('http://127.0.0.1:8764/battles/?place=culps-hill&day=3&moment=morning&detail=defense&at=2.9')
  await page.waitForFunction(()=>document.querySelector('#focus').value==='defense')
  await page.click('header .ambience')
  assert.equal(await page.evaluate(()=>reports),0)
  await page.click('#run')
  await page.waitForFunction(()=>reports>0 || document.querySelector('#run').textContent==='Replay')
  assert(await page.evaluate(()=>reports>0))
  await page.locator('#time').fill('0')
  await page.waitForFunction(()=>master.gain.value===0)
  console.log('East slope playback and pause passed')
  await page.goto('http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=midday')
  await page.waitForSelector('#moment:visible')
  await page.click('header .ambience')
  await page.locator('#time').fill('1')
  assert.equal(await page.evaluate(()=>rumbles),0)
  await page.click('#run')
  await page.waitForFunction(()=>rumbles>0 || document.querySelector('#run').textContent==='Replay')
  assert(await page.evaluate(()=>rumbles>0))
  await page.locator('#time').fill('0')
  await page.waitForFunction(()=>master.gain.value===0)
  assert.deepEqual(errors,[])
  console.log(count,'landings, offline opt-in, signal, pause, full screen and aerial mute passed')
 }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
