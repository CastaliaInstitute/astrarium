const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try {
 const p=await browser.newPage({viewport:{width:800,height:450}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 if(!process.argv[2])await p.context().setOffline(true)
 await p.addInitScript(()=>{
   window.lines=0
   const speak=speechSynthesis.speak.bind(speechSynthesis)
   speechSynthesis.speak=u=>{window.lines++;return speak(u)}
   window.strikes=[]
   const start=AudioBufferSourceNode.prototype.start
   AudioBufferSourceNode.prototype.start=function(t,...args){
     const data=this.buffer.getChannelData(0)
     let peak=0;for(const x of data)peak=Math.max(peak,Math.abs(x))
     window.strikes.push([t,peak,this.context.state])
     return start.call(this,t,...args)
   }
 })
 await p.goto(process.argv[2]||pathToFileURL('artifacts/chichen/First-Flights.html').href)
 await p.waitForSelector('#desk[open]',{timeout:70000})
 await p.evaluate(async()=>{window.j=await window.journey})
 await p.click('#hear-ship')
 const hits=()=>p.evaluate(()=>window.strikes)
 assert.equal((await hits()).length,4)
 await p.click('#begin')
 for(const [t,name,count] of [[2.45,'welcome',4],[11.6,'waiting',3],[36.5,'approach',4],[62,'farewell',3]]){
    const before=(await hits()).length
    await p.evaluate(t=>j.go(t-.12),t)
    await p.waitForFunction(n=>j.playback.shipCall===n,name,{timeout:6000})
    const events=(await hits()).slice(before)
    assert.equal(events.length,count)
    assert(events.every(([,peak,status])=>peak>.2&&peak<.6&&status==='running'))
    if(name==='welcome'){
      await p.screenshot({path:'/tmp/naut-call.jpg'})
      await p.waitForTimeout(1750)
      const [x,y]=await p.evaluate(()=>{
        const bar=j.ship.getObjectByName('Marimba bar 3')
        const point=bar.getWorldPosition(j.camera.position.clone()).project(j.camera)
        return [(1+point.x)*innerWidth/2,(1-point.y)*innerHeight/2]
      })
      await p.mouse.click(x,y)
      assert.equal(await p.evaluate(()=>j.playback.shipCall),'waiting')
      assert(!await p.evaluate(()=>j.playback.paused))
    }
    await p.keyboard.press('Space')
    await p.waitForFunction(()=>j.playback.paused && !j.playback.shipCall)
    console.log(name,'passed')
 }
 await p.keyboard.press('Escape')
 await p.selectOption('#language','silent')
 assert(await p.isDisabled('#hear-ship'))
 await p.click('#begin')
 const total=(await hits()).length
 await p.evaluate(()=>j.go(2.34))
 await p.waitForFunction(()=>j.playback.time>3)
 assert.equal((await hits()).length,total)
 await p.keyboard.press('Escape')
 await p.selectOption('#language','live')
 const lines=await p.evaluate(()=>window.lines)
 await p.click('#begin')
 await p.waitForFunction(()=>j.playback.shipCall==='welcome',null,{timeout:10000})
 assert.equal(await p.evaluate(()=>window.lines),lines)
 assert.equal((await hits()).length,total+4)
 assert.deepEqual(errors,[])
 console.log('Reply, pause, silence passed')
 }finally{await browser.close()}
})()
