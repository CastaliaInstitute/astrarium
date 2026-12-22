const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const sites=require('../parent-pwa/heritage/catalog.json')
;(async()=>{
  const {docentFor,heritageDocent}=await import('../parent-pwa/destination-docents.mjs')
  const roster=new Set()
  for(const site of sites){
    const host=heritageDocent(site)
    assert(host.name && host.greeting.includes(host.name),site.id)
    assert(!roster.has(host.name),host.name)
    roster.add(host.name)
    assert.equal(docentFor({target:{type:'unesco',id:Number(site.id)}}).name,host.name)
    if(site.landmark)assert.equal(host.name,docentFor({target:{id:site.landmark}}).name)
  }
  console.log(roster.size,'unique UNESCO guides')
  const b=await chromium.launch({channel:'chrome'})
  try{
    const p=await b.newPage({viewport:{width:390,height:844}})
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.route('**/*',r=>{
      const u=new URL(r.request().url())
      if(u.host!=='atlas.test'||u.pathname.endsWith('models.json'))return r.abort()
      return r.fulfill({path:path.join('parent-pwa',u.pathname)})
    })
    await p.goto('https://atlas.test/heritage/index.html#site-483')
    for(const [id,name] of [['483','Mar'],['1689','Nell'],['1466','Teo'],['483','Mar']]){
      await p.evaluate(id=>location.hash='site-'+id,id)
      const button=p.getByRole('button',{name:'Meet '+name,exact:true})
      await button.click({timeout:5000})
      assert((await p.locator('#detail').innerText()).includes('I’m '+name))
      assert.equal(await p.locator('#detail button').filter({hasText:'Meet '}).count(),1)
    }
    assert.deepEqual(errors,[])
    console.log('Atlas guide handoffs passed')
  }finally{await b.close()}
})()
