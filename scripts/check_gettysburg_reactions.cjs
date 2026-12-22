const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1100,height:820}})
    page.setDefaultTimeout(120000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    // Read the actual roster without exposing it to the public viewer.
    await page.route(base+'scenery.js',async route=>{
      const response=await route.fetch()
      await route.fulfill({response,body:await response.text()+'\nexport {actors}\n'})
    })
    for(const [query,count] of [['chapter=oak-ridge&at=6',40],['place=culps-hill&day=3&moment=morning&detail=defense&at=2.9',7]]){
      await page.goto(base+'?'+query)
      await page.waitForSelector('#dates [aria-pressed=true]')
      const stats=await page.evaluate(async()=>{
        const {actors,field,fieldShots,animateFigures}=await import('./scenery.js')
        const {attention}=await import('./posture.js')
        const group=actors.filter(a=>a.nearby?.length)
        const eyes=field.getObjectByName('globe')
        const blink=eyes.geometry.attributes.lidFrame
        let turns=0,blinks=0,cues=0,stable=0
        for(const a of group){
          const original={...a,nearby:null}
          if(a.volley!==undefined){
            const firing=attention(a,a.volley),baseline=attention(original,a.volley)
            for(const key of ['yaw','pitch','lean','raise','kick','brace']){
              if(firing[key]!==baseline[key])throw Error('Firing pose moved '+key)
            }
            stable++
          }
          for(const {onset,side,range} of a.nearby){
            cues++
            const m=a.rest.elements
            const source=fieldShots.find(s=>s.weapon!==a.weapon[0].index &&
              Math.abs(onset-s.time-range/343-.089)<.02301 &&
              Math.abs(range-Math.hypot(s.point.x-m[12],s.point.z-m[14],s.point.y-m[13]-1.48*a.scale))<1e-6)
            if(!source || range>6.5)throw Error('Invalid source or delay')
            if(side!==Math.sign((source.point.x-m[12])*m[0]+(source.point.z-m[14])*m[2]))
              throw Error('Wrong side of listener')
            const early=attention(a,onset+.21),neutral=attention(original,onset+.21)
            if((early.eyeX-neutral.eyeX)*side<0 || early.yaw!==neutral.yaw)
              throw Error('Eyes should lead the head')
            const t=onset+.68
            if((attention(a,t).yaw-attention(original,t).yaw)*side>.05)turns++
            const before=attention(original,onset+.08)
            if(attention(a,onset+.08).blink-before.blink>.35)blinks++
          }
        }
        // Compare the actual eyelid attribute with and without the first cue.
        const sample=group.find(a=>a.nearby[0].strength>.6)
        const t=sample.nearby[0].onset+.08,index=sample.gaze[0].index
        const read=()=>{animateFigures(t);return blink.getW(index)}
        const first=read(),save=sample.nearby
        sample.nearby=null
        const natural=read()
        sample.nearby=save
        animateFigures(0)
        const repeat=read()
        return {actors:group.length,cues,turns,blinks,stable,first,natural,repeat}
      })
      console.log(stats)
      assert.equal(stats.actors,count)
      assert(stats.turns && stats.blinks>=.75*stats.cues && stats.cues>=count && stats.stable>0)
      assert(stats.first>stats.natural+.3 && stats.first===stats.repeat)
    }
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
