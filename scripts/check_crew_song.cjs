const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try {
 const p=await browser.newPage({viewport:{width:680,height:440}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 if(!process.argv[2])await p.context().setOffline(true)
 await p.addInitScript(()=>{
   window.songs=[]
   const start=AudioBufferSourceNode.prototype.start
   AudioBufferSourceNode.prototype.start=function(...args){
     if(this.buffer.duration>1.8){
       const data=this.buffer.getChannelData(0)
       let peak=0;for(const x of data)peak=Math.max(peak,Math.abs(x))
       window.songs.push([this.buffer.duration,peak,this.context.state])
     }
     return start.apply(this,args)
   }
 })
 await p.goto(process.argv[2]||pathToFileURL('artifacts/chichen/First-Flights.html').href)
 await p.waitForSelector('#desk[open]',{timeout:60000})
 await p.evaluate(async()=>{window.j=await window.journey})
 await p.selectOption('#language','sing')
 await p.selectOption("#mission","all")
 await p.click('#hear-song')
 await p.click('#begin')
 for(const [sec,who] of [[5.2,'pip'],[15,'bruno'],[27,'mimo'],[64.5,'crew'],[96.5,'mimo'],[131,'crew'],[145,'pip'],[221,'pip'],[241,'crew']]){
   console.log(sec,who)
   await p.evaluate(t=>j.go(t-.22),sec)
   await p.waitForFunction(who=>j.playback.singer===who,who,{timeout:6000})
   if(sec===145||sec===131){
     await p.waitForFunction(n=>j.cast.filter(p=>p.singing).length===n,sec===131?3:1,{timeout:2300})
   }
   await p.keyboard.press('Space')
   await p.waitForFunction(()=>j.playback.paused && !j.playback.singer)
 }
 const events=await p.evaluate(()=>window.songs)
 assert.equal(events.length,10)
 assert(events.every(([d,x,s])=>d>3.6&&x>.12&&x<.8&&s==='running'))
 await p.keyboard.press('Escape')
 await p.selectOption('#language','silent')
 assert(await p.isDisabled('#hear-song'))
 await p.click('#begin')
 await p.evaluate(()=>j.go(9))
 await p.waitForFunction(()=>j.playback.time>9.65)
 assert.equal(await p.evaluate(()=>songs.length),10)
 assert.deepEqual(errors,[])
 console.log('Preview, three solos, ensemble, gesture sync, pause and silence passed')
 }finally{await browser.close()}
})()
