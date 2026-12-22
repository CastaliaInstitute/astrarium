const assert=require('node:assert/strict')
const {chromium}=require('playwright')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:390,height:844}})
 await p.context().setOffline(true)
 await p.goto(require('url').pathToFileURL('artifacts/docents/Mission-planner.html').href)
 assert.equal(await p.locator('#list button').count(),1273)
 assert.match(await p.locator('h2').innerText(),/Chichen/)
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 for(const [key,match] of [['Move a hand','follows'],['Move the light','other way'],['Watch','quiet pause']]){
 await p.getByRole('button',{name:key,exact:true}).click({timeout:2000})
 assert((await p.locator('#result').innerText()).includes(match))
 }
 await p.fill('#q','1689')
 assert.match(await p.locator('article').innerText(),/Nell/)
 await p.fill('#q','31')
 assert.equal(await p.locator('#fork').count(),0)
 await p.fill('#q','')
 await p.selectOption('#statusFilter','Hand planned')
 assert.equal(await p.locator('#list button').count(),11)
 await p.emulateMedia({media:'print'})
 assert(await p.locator('#printBranches').isVisible())
 console.log('offline mobile rehearsal and print passed')
 }finally{await b.close()}
})()
