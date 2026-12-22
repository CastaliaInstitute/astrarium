const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try {
 const p=await b.newPage()
 await p.route('**/*',async r=>{
 const url=new URL(r.request().url())
 const file=path.join('parent-pwa',url.pathname)
 if(url.host!=='demo.test'||!fs.existsSync(file))return r.abort()
 if(url.pathname==='/saucer-world.html')return r.fulfill({contentType:'text/html',body:fs.readFileSync(file,'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')})
 return r.fulfill({path:file})
 })
 await p.goto('https://demo.test/saucer-world.html')
 const result=await p.evaluate(async()=>{
 const {bindMissions}=await import('./saucer-missions.js?v=418')
 const {docentFor}=await import('./destination-docents.mjs')
 const lines=[]
 speechSynthesis.getVoices=()=>[]
 bindMissions({setCourse(){},stopTheme(){}})
 const choice=document.querySelector('#missionChoice')
 for(const id of ['great-wall','giza','galactic-goodnight','saturn','great-wall']){
 choice.value=id
 choice.dispatchEvent(new Event('change'))
 const preview=document.querySelector('#missionPreview')
 preview.nextElementSibling.click()
 lines.push([preview.nextElementSibling.textContent,preview.nextElementSibling.nextElementSibling.textContent])
 }
 return {lines,unknown:!!docentFor({target:{id:'coordinates',latitude:0,longitude:0}})}
 })
 assert.equal(result.unknown,false)
 assert.deepEqual(result.lines.map(([name])=>name),['Meet Mei','Meet Nour','Meet Rosa','Meet Iris','Meet Mei'])
 for(const [name,line] of result.lines)assert(line.includes(name.slice(5)))
 console.log(result.lines)
 }finally{await b.close()}
})()
