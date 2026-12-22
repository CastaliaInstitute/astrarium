const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage({viewport:{width:390,height:844}})
  await p.context().setOffline(true)
  await p.goto(require('url').pathToFileURL('artifacts/docents/Mission-planner.html').href)
  p.setDefaultTimeout(5000)
  const button=name=>p.getByRole('button',{name,exact:true})
  const status=p.locator('#plan [aria-live]')
  const cue=async()=>{
   await button('Mystery cue').click()
   await p.waitForFunction(()=>source===null)
  }
  await p.evaluate(()=>Math.random=()=>0.75)
  const ids=await p.evaluate(()=>rows.filter(r=>r.status==='Hand planned').map(r=>r.id))
  assert.equal(ids.length,11)
  for(const id of ids){
   await p.fill('#q',id)
   const [a,b]=await p.evaluate(()=>[0,1].map(i=>active.choices[challenges[active.id][1]^i].label))
   assert(await button('Try '+a).isDisabled())
   await cue()
   await button('Try '+b).click()
   assert.match(await status.innerText(),/Try again/)
   await cue()
   await button('Try '+a).click()
   if(['1689','426'].includes(id)){
    assert.match(await status.innerText(),/1 of 2/)
    await cue()
    await button('Try '+a).click()
    assert.match(await status.innerText(),/Unlocked/)
   }else assert.match(await status.innerText(),/Action revealed/)
   await button('New challenge').click()
   await button('Skip challenge').click()
   assert.match(await status.innerText(),/Skipped/)
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   console.log(id,'passed')
  }
 }finally{await b.close()}
})()
