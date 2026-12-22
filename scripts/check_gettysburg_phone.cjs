const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const {lookAngles}=await import('../parent-pwa/battles/heading.js')
  const rad=Math.PI/180
  const portrait=lookAngles({alpha:23,beta:90,gamma:0})
  const landscape=lookAngles({alpha:113,beta:0,gamma:-90})
  assert(Math.abs(portrait.yaw-landscape.yaw)<1e-9)
  assert(Math.abs(portrait.pitch-landscape.pitch)<1e-9)
  assert.equal(lookAngles({alpha:null,beta:90,gamma:0}),null)
  assert.equal(lookAngles({alpha:61,beta:0,gamma:0}),null)
  assert(Math.abs(lookAngles({alpha:0,beta:107,gamma:0}).pitch-17*rad)<1e-9)
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:390,height:844},reducedMotion:'reduce'})
    page.setDefaultTimeout(90000)
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.addInitScript(()=>{
      window.count=0
      window.listeners=new Set()
      const add=window.addEventListener,remove=window.removeEventListener
      window.addEventListener=function(name,fn,...args){
        if(name==='deviceorientation')listeners.add(fn)
        return add.call(this,name,fn,...args)
      }
      window.removeEventListener=function(name,fn,...args){
        if(name==='deviceorientation')listeners.delete(fn)
        return remove.call(this,name,fn,...args)
      }
      window.answer='granted'
      window.DeviceOrientationEvent=class{
        static async requestPermission(){
          count++
          if(answer==='wait')return new Promise(r=>window.resolvePermission=r)
          return answer
        }
      }
    })
    await page.goto(base+'?place=cemetery-ridge&day=3&view=walk&pose=317,782,1.202,.075')
    const toggle=page.locator('#phoneLook')
    await toggle.waitFor()
    const yaw=()=>page.evaluate(()=>parseFloat(document.querySelector('#compass').style.transform.slice(7)))
    const listeners=()=>page.evaluate(()=>window.listeners.size)
    const aim=async(alpha,beta=90,gamma=0)=>page.evaluate(async data=>{
      window.dispatchEvent(Object.assign(new Event('deviceorientation'),data))
      for(let i=0;i<3;i++)await new Promise(r=>requestAnimationFrame(r))
    },{alpha,beta,gamma})
    await page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      let scene=field
      while(scene.parent)scene=scene.parent
      const before=scene.onBeforeRender
      scene.onBeforeRender=function(renderer,scene,camera,...other){
        window.viewPitch=Math.asin(-camera.matrixWorld.elements[9])
        before.call(this,renderer,scene,camera,...other)
      }
    })
    const first=await yaw()
    assert.equal(await listeners(),0)
    assert.equal(await page.evaluate(()=>count),0)
    await toggle.click()
    await aim(30,0)
    assert.match(await page.innerText('#phoneHint'),/upright/)
    await aim(355)
    assert.equal(await yaw(),first)
    await aim(null,null,null)
    await aim(5)
    await page.waitForFunction(initial=>Math.abs(parseFloat(document.querySelector('#compass').style.transform.slice(7))-initial)>.1,first)
    assert(Math.abs(await yaw()-first-10*rad)<.0001)
    assert(!new URL(page.url()).searchParams.has('pose'))
    assert.equal(await listeners(),1)
    await aim(95,0,-90)
    assert(Math.abs(await yaw()-first-10*rad)<.0001)
    if(process.argv.includes('--capture'))await page.screenshot({path:'artifacts/gettysburg/phone-look.jpg',quality:93})
    await aim(5,107,0)
    await page.waitForFunction(expected=>Math.abs(window.viewPitch-expected)<.001,.075+17*rad)
    await page.click('#expand')
    assert(await toggle.isVisible())
    await page.click('#restore')
    await page.click('#mapOpen')
    assert.equal(await listeners(),0)
    await page.keyboard.press('Escape')
    await page.evaluate(()=>window.answer='denied')
    await toggle.click()
    assert.match(await page.innerText('#phoneHint'),/Drag/)
    assert.equal(await listeners(),0)
    await page.evaluate(()=>window.answer='wait')
    await toggle.click()
    await toggle.click()
    await page.evaluate(()=>window.resolvePermission('granted'))
    assert.equal(await listeners(),0)
    await page.evaluate(()=>window.answer='granted')
    await toggle.click()
    await aim(0)
    await aim(35)
    await page.mouse.move(126,225)
    await page.mouse.down()
    await page.mouse.move(191,208,{steps:4})
    await page.mouse.up()
    assert.equal(await listeners(),0)
    await toggle.click()
    await aim(0)
    await page.click('#plan')
    await toggle.waitFor({state:'hidden'})
    assert.equal(await listeners(),0)
    assert(!new URL(page.url()).searchParams.has('pin'))
    assert.deepEqual(errors,[])
    console.log('Relative aim, wraparound, tilt, landscape, privacy, denial, cancellation and cleanup passed')
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
