const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage({viewport:{width:390,height:844}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
await p.context().setOffline(true)
await p.goto(require('url').pathToFileURL('artifacts/docents/Mission-planner.html').href)
const button=name=>p.getByRole('button',{name,exact:true})
for(const title of (await p.locator('#musicFilter option').allTextContents()).slice(1)){
 await p.selectOption('#musicFilter',{label:title})
 if(await button('Practice matching instead').count())await button('Practice matching instead').click()
 assert(await button('Choose left').isDisabled())
 for(const name of ['Play call','Hear left','Hear right']){
  await button(name).click({timeout:4000})
  await p.waitForFunction(()=>source===null,null,{timeout:5000})
 }
 const results=[]
 for(const side of ['left','right']){
 await button('Choose '+side).click({timeout:2500})
 results.push(await p.locator('#plan [aria-live]').innerText())
 }
 assert.equal(new Set(results).size,2)
 await button('New turn').click()
 assert(await button('Choose right').isDisabled())
 console.log(title, 'passed')
}
assert.deepEqual(errors,[])
}finally{await b.close()}
})()
