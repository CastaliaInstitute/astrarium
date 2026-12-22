// Run a burst of overlapping contacts in one task so onended cannot
// release voices between simulated frames, even on a slow test host.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
  try{
    const page=await browser.newPage()
    const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    await page.route(base+'voice-test',r=>r.fulfill({contentType:'text/html',body:'<button>Sound</button>'}))
    await page.goto(base+'voice-test')
    const counts=await page.evaluate(async()=>{
      const {environment}=await import('./ambience.js')
      const T=await import('../vendor/three.module.js')
      const camera=new T.PerspectiveCamera(),button=document.querySelector('button')
      const sources=[]
      const start=AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start=function(...args){
        if(!this.loop)sources.push(this.buffer)
        return start.apply(this,args)
      }
      const point=new T.Vector3(2,0,0)
      const contacts=(_,emit)=>{for(let j=0;j<16;j++)emit(point,1,j,j%2?null:'stone')}
      const shots=[.14,.15,.16,.17].map(time=>({time,world:point}))
      const update=environment([button],contacts,shots)
      button.click()
      for(const t of [0,.04,.08,.12,.2])update(2,3,t,camera,point,1,true)
      button.click()
      const count=d=>sources.filter(b=>Math.abs(b.duration-d)<.001).length
      const stone=sources[0].getChannelData(0),grass=sources[1].getChannelData(0)
      const attack=data=>{
        let sum=0
        for(let i=1;i<800;i++)sum+=(data[i]-data[i-1])**2
        return sum
      }
      return [sources.length,count(.72),count(.18),count(.23),attack(stone)>attack(grass)]
    })
    assert.deepEqual(counts,[12,4,5,3,true])
    console.log('All four overlapping rifle reports played within the twelve-voice limit')
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
