const {chromium}=require('playwright')
const path=require('path'),assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--autoplay-policy=no-user-gesture-required']})
try{
const page=await b.newPage()
await page.route('**/*',r=>{
const url=new URL(r.request().url())
if(url.host!=='reality.test')return r.abort()
if(url.pathname==='/')return r.fulfill({contentType:'text/html',body:'<div><output></output></div>'})
return r.fulfill({path:path.join('parent-pwa',url.pathname)})
})
await page.goto('https://reality.test/')
const results=await page.evaluate(async()=>{
const {installArtScore,cues}=await import('/painted-score.js')
const score=installArtScore(document.querySelector('div'))
let current
window.Audio=class extends Audio{constructor(src){super(src);current=this}}
const out=[]
for(const id of Object.keys(cues)){
 current=null
 score.select(id);score.play()
 for(let i=0;i<60 && !(current?.currentTime>.08);i++)await new Promise(r=>setTimeout(r,50))
 score.step(.3,1.25)
 out.push([document.querySelector('button').title,current?.currentTime,current?.playbackRate])
 score.pause();score.close()
}
return out
})
assert.equal(results.length,39); console.log(results.length,'Art performances checked at 1.25× speed')
assert(results.every(([,time,rate])=>time>0&&rate===1.25))
}finally{await b.close()}
})()
