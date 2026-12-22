const assert=require('node:assert/strict')
const {chromium}=require('playwright')

;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--mute-audio']})
  try{
    const page=await browser.newPage()
    const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    await page.goto(base+'ambience.js')
    const results=await page.evaluate(async()=>{
      const {environment}=await import('./ambience.js')
      async function render(distance,hill){
        const rate=48000
        const ctx=new OfflineAudioContext(2,rate,rate)
        // Remove wind from this measurement while preserving the full report path.
        const start=AudioBufferSourceNode.prototype.start
        let count=0
        ctx.createBufferSource=()=>{
          const source=OfflineAudioContext.prototype.createBufferSource.call(ctx)
          source.start=function(...args){
            if(this.loop)return
            count++
            start.apply(this,args)
          }
          return source
        }
        const resume=ctx.resume.bind(ctx)
        ctx.resume=async()=>{}
        window.AudioContext=function(){return ctx}
        const button=document.createElement('button')
        const ridge={x:0,z:0},right=[1,0,0]
        const camera={position:{x:-14-distance,y:1,z:22},matrixWorld:{elements:right}}
        const sound=environment([button],()=>{},[],x=>hill && Math.abs(x+14+distance/2)<12?7:0)
        button.click()
        const tick=t=>sound(2,3,t,camera,null,1,true,ridge)
        const arrival=.45+distance/343
        tick(arrival-.04)
        tick(arrival-.001)
        if(count)throw Error('Early arrival')
        tick(arrival+.001)
        if(count!==1)throw Error('Missing or duplicate shot')
        const turn=ctx.suspend(.12)
        const rendered=ctx.startRendering()
        await turn
        right[0]=-1
        tick(arrival+.121)
        await resume()
        const buffer=await rendered
        const l=buffer.getChannelData(0),r=buffer.getChannelData(1)
        let left=0,rightPower=0,lateLeft=0,lateRight=0,treble=0
        for(let i=1;i<rate*.4;i++){
          if(i<rate*.1){
            left+=l[i]**2
            rightPower+=r[i]**2
            treble+=(r[i]-r[i-1])**2
          }
          if(i>rate*.29){
            lateLeft+=l[i]**2
            lateRight+=r[i]**2
          }
        }
        return {left,rightPower,lateLeft,lateRight,brightness:treble/rightPower}
      }
      return [await render(5,false),await render(343,false),await render(343,true)]
    })
    console.table(results)
    const [near,far,behind]=results
    for(const v of results){
      assert(v.rightPower>100*v.left)
      assert(v.lateLeft>20*v.lateRight)
    }
    assert(near.rightPower>far.rightPower && far.rightPower>behind.rightPower)
    assert(near.brightness>far.brightness && far.brightness>behind.brightness)
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
