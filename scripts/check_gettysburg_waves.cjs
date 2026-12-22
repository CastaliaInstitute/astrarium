const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base=process.argv.find(v=>v.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1100,height:850}})
    page.setDefaultTimeout(35000)
    const errors=[]
    page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const q=()=>new URL(page.url()).searchParams
    async function capture(name){
      if(process.argv.includes('--capture')){
        await page.waitForTimeout(250)
        await page.screenshot({path:'artifacts/gettysburg/road-eyes-'+name+'.jpg',quality:95})
      }
    }
    await page.goto(base+'?place=cemetery-ridge&day=3&moment=fences&detail=formations&at=5')
    await page.waitForSelector('#waveSection:visible')
    const stats=await page.evaluate(async()=>{
      const {formationEye,marchPositions,animateFigures,fieldShots}=await import('./scenery.js')
      const T=await import('../vendor/three.module.js')
      const records=[]
      marchPositions((data,index,union,passage,source,walker)=>records.push({data,index,source,walker}))
      const {walkerBlink}=await import('./distance.js')
      const listeners=records.slice(36).map(r=>r.walker).filter(a=>a.responses)
      const repeated=listeners.filter(a=>a.responses.length>1)
      for(const a of listeners){
        let prior=-Infinity
        for(const cue of a.responses){
          const delay=cue.at-fieldShots[cue.index].time-cue.range/343
          if(delay<.0749 || delay>.2551 || cue.at-prior<=3.4)throw Error('Invalid reflex timing')
          if(walkerBlink(a,cue.at+.07)!==1)throw Error('Missed blink')
          prior=cue.at
        }
      }
      if(!repeated.length)throw Error('No repeated responses among '+listeners.length+' listeners')
      const listener=repeated[0]
      const {source,index}=records.find(r=>r.walker===listener)
      const slot=(index-12)/16
      const {posture,bearing}=source.geometry.attributes
      const sample=t=>{
        animateFigures(t)
        return [posture.getY(slot),posture.getZ(slot),bearing.getX(slot),...listener.body.elements]
      }
      // Compare the actual renderer inputs with and without each cue.
      // Once the stride recovers, even the foot clock must agree again.
      const cues=listener.responses
      for(const cue of cues){
        const active=sample(cue.at+.26)
        const recovered=sample(cue.at+2.7)
        listener.responses=cues.filter(c=>c!==cue)
        const baseline=sample(cue.at+.26)
        const later=sample(cue.at+2.7)
        listener.responses=cues
        if(active[0]-baseline[0]<.02)throw Error('No shoulder response')
        if(later.some((v,i)=>v!==recovered[i]))throw Error('Residual stride offset')
        if(sample(cue.at+.26).some((v,i)=>v!==active[i]))throw Error('Changed reaction on rewind')
      }
      const eye=new T.Vector3()
      for(const t of [0,5,68,103,140,160,5]){
        animateFigures(t)
        for(const [id,r] of records.entries()){
          const m=r.walker.body.elements
          for(let k=0;k<3;k++)if(Math.abs(m[12+k]-r.data[r.index+k])>.0001)throw Error('Pose mismatch '+id)
          formationEye(r,eye)
          if(!(eye.y>m[13]+1 && eye.y<m[13]+2))throw Error('Eye mismatch '+id)
          if(id<36?!r.walker.roadSide:r.walker.section!==Math.floor((id-36)/72))throw Error('Wrong section '+id)
        }
      }
      return {count:records.length,listeners:listeners.length,repeated:repeated.length}
    })
    console.log(stats)
    assert.equal(stats.count,468)
    for(let block=0;block<12;block++){
      if(block===6)await page.setViewportSize({width:390,height:844})
      const id=53+block*36
      await page.selectOption('#waveSection',String(id))
      assert.equal(q().get('figure'),String(id))
      assert.equal(q().get('ranks'),'1')
      if(!block)await page.locator('#time').fill('63')
      assert.equal(q().get('at'),'63')
      if(block!==0 && block!==7 && block!==11)continue
      await capture('wave-map-'+block)
      await page.click('#followCrossing')
      assert(q().has('eyes') && !q().has('ranks'))
      assert.equal(q().get('figure'),String(id))
      await capture('wave-eyes-'+block)
      await page.click('#lineView')
      await capture('wave-wall-'+block)
      if(block===7){
        const dates=page.locator('#dates button')
        await dates.first().click()
        assert.equal(q().get('blend'),'0')
        assert(q().has('line') && q().has('eyes'))
        await page.fill('#era','42')
        assert.equal(q().get('blend'),'42')
        await capture('comparison-line')
        await page.reload()
        await page.waitForSelector('#moment:visible')
        assert.equal(await page.inputValue('#era'),'42')
        assert.match(await page.textContent('#story'),/aerial photography draped/)
        assert(await page.isDisabled('#run'))
        assert.equal(await page.inputValue('#time'),'63')
        assert.equal(q().get('figure'),String(id))
        assert(q().has('line') && q().has('eyes'))
        await dates.last().click()
        assert(!q().has('blend'))
        await page.reload()
        await page.waitForSelector('#lineView:visible')
        assert.equal(q().get('figure'),String(id))
        assert.equal(q().get('at'),'63')
        assert(q().has('line'))
      }
      await page.click('#lineView')
      await page.click('#rankEye')
      await capture('wave-face-'+block)
      await page.click('#backToRanks')
    }
    // Select a different visible walker by the rendered dot, away
    // from the center ring and from the mobile controls.
    const dot=await page.locator('#formationArrows canvas').evaluate(el=>{
      const {width:w,height:h}=el
      const image=el.getContext('2d').getImageData(0,0,w,h).data
      const box=el.getBoundingClientRect()
      for(let y=Math.floor(.41*h);y<.58*h;y++)for(let x=Math.floor(.37*w);x<.63*w;x++){
        if(Math.hypot(x-w/2,y-h/2)<18)continue
        const i=4*(w*y+x)
        if(image[i]>235 && image[i+1]<205 && image[i+3]>200)
          return [box.x+x*box.width/w,box.y+y*box.height/h]
      }
    })
    assert(dot)
    await page.mouse.click(...dot)
    await page.waitForSelector('#backToRanks:visible')
    assert(+q().get('figure')>=36 && +q().get('figure')!==449)
    assert.equal(q().get('at'),'63')
    await page.click('#backToRanks')
    await page.click('#roadGap')
    assert(+q().get('figure')<36 && q().get('at')==='63')
    await page.click('#backToRoad')
    assert(!q().has('march') && !q().has('figure'))
    assert.deepEqual(errors,[])
    console.log(stats.count,'poses and eye locations, twelve sections, observer, saved view and road return passed')
  }finally{
    // Release the WebGL context before closing the browser process.
    await Promise.all(browser.contexts().map(context=>context.close()))
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
