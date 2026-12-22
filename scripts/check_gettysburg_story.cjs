const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1200,height:850},reducedMotion:'reduce'})
  page.setDefaultTimeout(Number(process.env.ATLAS_TEST_TIMEOUT || 30000))
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const base=process.argv.find(v=>v.startsWith('http'))||'http://127.0.0.1:8764/battles/'
  await page.goto(base+'?chapter=1')
  await page.waitForSelector('#journey:visible',{timeout:Number(process.env.ATLAS_TEST_TIMEOUT || 10000)})
  const places=[0,0,0,5,4,0,1,4,3,1,6,1,3,1,1,2,2,1,2,2,2,2,2,5,4,2]
  const moments=['morning','morning','featured','','featured','evening','morning','','featured','featured','featured','evening','council','predawn','morning','morning','midday','featured','fences','featured','featured','featured','crossing','featured','','evening']
  const {chapters,chapterIndex}=await import('../parent-pwa/battles/chronology.js')
  assert.equal(new Set(chapters.map(c=>c[5])).size,26)
  const legacy='farm-morning oak-ridge through-town farm-dusk wooded-heights town-square headquarters earthworks woods-evening council before-sunrise morning-hill open-fields haze fighting-shifts across-fields care-in-town ridge-evening'.split(' ')
  legacy.forEach((slug,i)=>assert.equal(chapters[chapterIndex(String(i+1))][5],slug))
  for(const invalid of [null,'','0','19','1.5','unknown'])assert.equal(chapterIndex(invalid),-1)
  const snap=async name=>{
    if(process.argv.includes('--capture')) await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/story-'+name+'.jpg'),quality:94})
  }
  for(let i=0;i<places.length;i++){
    if(i)await page.click('#later')
    await page.waitForFunction(n=>document.querySelector('#chapters').selectedIndex===n,i)
    assert.equal(await page.inputValue('#place'),String(places[i]))
    assert.equal(await page.inputValue('#moment'),moments[i])
    assert.equal(await page.textContent('#dates [aria-pressed=true]'),'Jul '+(i<6?1:i<13?2:3))
    assert.equal(chapterIndex(chapters[i][5]),i)
    if(['woods-evening','morning-hill'].includes(chapters[i][5])){
      assert.equal(chapters[i][3],'defense')
      assert.equal(await page.evaluate(async()=>{
        const {fieldShots}=await import('./scenery.js')
        return fieldShots.length
      }),7)
    }
    if(places[i]===5){
      assert.equal(chapters[i][3],'brianHome')
      assert.match(await page.textContent('#story'),i===3?/Abraham and Elizabeth/:/broken siding/)
      assert.match(await page.textContent('#brianCaption'),i===3?/before damage/:/estimated damage/)
    }
    assert.equal(new URL(page.url()).searchParams.get('chapter'),chapters[i][5])
    assert.equal(await page.getAttribute('#tour','aria-pressed'),'false')
    if([1,3,4,8,10,11,12,17,18,19,20,21,22,23,24].includes(i))await snap(i+1)
  }
  assert(await page.isDisabled('#later'))
  const scrub=async t=>{
    await page.locator('#storyTime').fill(String(t))
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  }
  await scrub(18.25)
  assert.match(await page.textContent('#story'),/wagon/)
  assert.equal(new URL(page.url()).searchParams.get('chapter'),'farm-road')
  assert.equal(new URL(page.url()).searchParams.get('at'),'6.25')
  const wagon=await page.textContent('#position')
  await scrub(249)
  assert.match(await page.textContent('#story'),/stone wall/)
  assert.equal(new URL(page.url()).searchParams.get('chapter'),'at-the-wall')
  await scrub(18.25)
  assert.equal(await page.textContent('#position'),wagon)
  await page.reload()
  await page.waitForSelector('#journey:visible')
  assert.equal(await page.inputValue('#storyTime'),'18.25')
  assert.equal(await page.inputValue('#time'),'6.25')
  await page.selectOption('#chapters','21')
  await page.reload()
  await page.waitForSelector('#journey:visible')
  assert.equal(await page.inputValue('#chapters'),'21')
  assert.equal(new URL(page.url()).searchParams.get('chapter'),'wall-fire')
  await scrub(256.75)
  assert.match(await page.textContent('#story'),/illustrative/)
  assert.equal(await page.inputValue('#moment'),'featured')
  assert(await page.evaluate(async()=>{
    const {field,fieldShots}=await import('./scenery.js')
    return fieldShots.length===5 && field.getObjectByName('Wall volley').count>0
  }))
  await snap('wall-fire')
  await page.click('#later')
  assert.equal(new URL(page.url()).searchParams.get('chapter'),'over-the-wall')
  await scrub(268.5)
  assert.equal(await page.inputValue('#moment'),'crossing')
  assert.match(await page.textContent('#story'),/Armistead/)
  assert.equal(await page.getAttribute('#storyTime','max'),'312')
  assert.equal(await page.textContent('#storyCounter'),'4:28 / 5:12')
  await snap('crest')
  await scrub(264)
  await page.setViewportSize({width:360,height:820})
  await snap('mobile')
  assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
  await page.click('#tour')
  await page.waitForFunction(()=>document.querySelector('#progress').value>22/26+.002)
  await page.click('#tour')
  const paused=await page.$eval('#progress',p=>p.value)
  await page.waitForTimeout(300)
  assert.equal(await page.$eval('#progress',p=>p.value),paused)
  await page.click('#earlier')
  await page.click('#view')
  assert(await page.isHidden('#journey'))
  assert(!page.url().includes('chapter='))
  await page.click('#startStory')
  assert.equal(await page.inputValue('#chapters'),'0')
  await page.click('#startStory')
  assert(await page.isVisible('#motion'))
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.setViewportSize({width:970,height:780})
  // Supply 1 second per animation tick to the tour clock, still drawing
  // each sampled frame through the real browser and WebGL renderer.
  await page.evaluate(()=>{
    const raf=window.requestAnimationFrame.bind(window)
    let clock
    window.requestAnimationFrame=fn=>raf(now=>{
      if(fn.name!=='tick') return fn(now)
      clock=(clock??now)+1000
      fn(clock)
    })
    window.shots=[]
    const menu=document.querySelector('#chapters')
    function observe(){
      if(!menu.parentElement.hidden && window.shots.at(-1)!==menu.selectedIndex)
        window.shots.push(menu.selectedIndex)
      raf(observe)
    }
    observe()
  })
  await page.click('#startStory')
  await page.click('#expand')
  await page.waitForSelector('#narrative:visible')
  const [caption,story]=await page.evaluate(()=>['#narrative','#story'].map(id=>document.querySelector(id).textContent))
  assert.equal(caption,story)
  await snap('cinema')
  await page.waitForFunction(()=>document.querySelector('#progress').value===1 && document.querySelector('#journey').hidden,null,{timeout:Number(process.env.ATLAS_TEST_TIMEOUT || 180000)})
  assert.deepEqual(await page.evaluate(()=>window.shots),places.map((_,i)=>i))
  await page.click('#restore')
  assert(await page.isVisible('#motion'))
  assert.equal(await page.inputValue('#place'),'2')
  assert.equal(await page.inputValue('#moment'),'evening')
  assert(!page.url().includes('chapter='))
  assert.deepEqual(errors,[])
  console.log('26 chapters, direct links, mobile, pause, chapter navigation and exit passed')
 }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
