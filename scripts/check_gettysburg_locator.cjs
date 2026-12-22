const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base=process.argv.find(v=>v.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:320,height:690},reducedMotion:'reduce'})
    page.setDefaultTimeout(90000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto(base+'?chapter=farm-morning')
    await page.waitForSelector('#locateChapter')
    const count=await page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      const {chapters}=await import('./chronology.js')
      let scene=field
      while(scene.parent)scene=scene.parent
      const old=scene.onBeforeRender
      scene.onBeforeRender=function(renderer,s,c,...rest){
        window.view=c.matrixWorld.elements.slice()
        old.call(this,renderer,s,c,...rest)
      }
      window.rows=chapters
      return chapters.length
    })
    assert.equal(count,26)
    const start=page.url()
    await page.click('#locateChapter')
    assert.equal(page.url(),start)
    async function verify(i){
      await page.evaluate(async i=>{
        for(let j=0;j<2;j++)await new Promise(r=>requestAnimationFrame(r))
        const el=id=>document.getElementById(id)
        const map=el('chapterMap'),eye=el('chapterEye').transform.baseVal
        const {e,f}=eye.getItem(0).matrix
        const theta=eye.getItem(1).angle*Math.PI/180
        const yaw=Math.atan2(-view[8],view[10])
        if(Math.hypot(e-view[12],f-view[14])>.001 || Math.cos(yaw-theta)<.999999)
          throw Error('Camera mismatch at '+i)
        const prev=el('previousStop'),pins=el('chapterStops').children
        const changed=i>0 && rows[i-1][1]!==rows[i][1]
        if((prev.style.display!=='none')!==changed)throw Error('Unexpected marker at '+i)
        if(changed){
          const from=pins[rows[i-1][1]],to=pins[rows[i][1]]
          for(const key of ['cx','cy'])if(prev.getAttribute(key)!==from.getAttribute(key))throw Error('Previous stop changed')
          const d=Math.hypot(from.cx.baseVal.value-to.cx.baseVal.value,from.cy.baseVal.value-to.cy.baseVal.value)
          const expected=d>=1000?(d/1000).toFixed(1)+' km':Math.round(d/10)*10+' m'
          if(!el('chapterLeg').textContent.startsWith(expected))throw Error('Distance at '+i)
        }
        if(map.querySelector('image').getAttribute('transform')!==document.querySelector('.mapFrame image').getAttribute('transform'))
          throw Error('Wrong sheet registration')
        const rect=el('storyLocator').getBoundingClientRect()
        const svg=map.querySelector('svg').getBoundingClientRect()
        if(svg.height<88 || rect.height<svg.height || rect.right>innerWidth)throw Error('Map size at '+i)
        for(const id of ['focus','tour','mapOpen','survey','views','travel','cinema']){
          const other=el(id).getBoundingClientRect()
          if(other.width && other.height && rect.right>other.left && rect.left<other.right &&
            rect.bottom>other.top && rect.top<other.bottom)throw Error('Overlap '+i+' '+id)
        }
      },i)
    }
    for(let i=0;i<count;i++){
      await page.selectOption('#chapters',String(i))
      await verify(i)
    }
    console.log('All chapter cameras, bearings, transitions and phone controls passed')
    for(const [width,height,at] of [[320,690,149],[390,844,123],[390,844,256.75],[390,844,221],[1200,860,236.25]]){
      await page.setViewportSize({width,height})
      await page.locator('#storyTime').fill(String(at))
      await verify(Math.floor(at/12))
      if(process.argv.includes('--capture'))await page.screenshot({path:'artifacts/gettysburg/story-map-'+width+(at===221?"-road":at===256.75?'-fire':'')+'.jpg',quality:95})
    }
    await page.click('#expand')
    await verify(await page.evaluate(()=>window.rows.findIndex(row=>row[5]==="across-fields")))
    await page.click('#locateChapter')
    assert(!await page.isVisible('#chapterMap'))
    await page.click('#restore')
    await page.click('#startStory')
    await page.waitForSelector('#storyLocator',{state:'hidden'})
    assert.deepEqual(errors,[])
    console.log('Scrub, full view and exit passed')
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
