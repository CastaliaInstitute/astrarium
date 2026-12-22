// Render the real WebGL viewer at deterministic animation times, independent of
// local GPU speed. Usage: node scripts/render_gettysburg_preview.cjs [viewer URL]
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const output=path.resolve(__dirname,'../artifacts/gettysburg')
const fps=24
const timeline=process.argv.includes('--moments')
const title=timeline?'moments':'preview'
const shots=timeline?[
  [0,1,['morning','featured','evening']],
  [1,2,['morning','featured','evening']],
  [1,3,['predawn','morning','featured']],
  [2,3,['morning','midday','featured','evening']]
].flatMap(([site,day,ids])=>ids.map(id=>[day,site===1 && day===3?'view':'reset',1,2,site,id])):[
  [1,'view',1,3],
  [1,'horse',.2,3],
  [1,'withdrawal',2,4,4],
  [2,'shops',1,3,4],
  [2,'residents',1,3,4],
  [2,'house',1,3,3],
  [2,'earth',1,3],
  [2,'pair',.4,3],
  [3,'ridge',1,3,2,'midday'],
  [3,'crowd',2,5,2,'featured'],
  [3,'brianHome',1,4,5]
]
async function render(){
  fs.mkdirSync(output,{recursive:true})
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  const partial=path.join(output,title+'.part.mp4')
  let encoder
  try{
    const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'})
    page.setDefaultTimeout(240000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
    await page.goto(process.argv.find(a=>a.startsWith("http"))||'http://127.0.0.1:8764/battles/')
    await page.waitForSelector('#dates button')
    await page.addStyleTag({content:'#cinema button{display:none} #caption{font-size:21px}'})
    encoder=spawn('ffmpeg',['-nostdin','-v','error','-y','-f','image2pipe','-c:v','mjpeg',
      '-framerate',String(fps),'-i','pipe:0','-an','-c:v','libx264','-crf','16','-pix_fmt','yuv420p',
      '-movflags','+faststart',partial],{stdio:['pipe','ignore','inherit']})
    const closed=once(encoder,'close')
    const total=fps*shots.reduce((sum,shot)=>sum+shot[3],0)
    let frames=0
    for(const [day,view,first,duration,site,id] of shots){
      const place=site===undefined?'auto':String(site)
      if(await page.inputValue('#place')!==place) await page.selectOption('#place',place)
      await page.locator('#dates').getByText('Jul '+day,{exact:true}).click()
      if(id){
        await page.selectOption('#moment',id)
        assert.equal(await page.inputValue('#moment'),id)
      }
      if(['view','reset'].includes(view)) await page.click('#'+view)
      else await page.selectOption('#focus',view)
      await page.click('#expand')
      await page.waitForFunction(()=>document.querySelector('canvas').clientHeight===innerHeight)
      console.log('Rendering',day,view)
      const glide=['shops','house','earth','ridge','brianHome'].includes(view)
      if(glide){
        await page.mouse.move(600,350)
        await page.mouse.down()
      }
      for(let i=0;i<fps*duration;i++){
        const t=first+i/fps
        await page.evaluate(async ([seconds,drift])=>{
          // Pan across stationary scenes using the viewer's drag controls.
          const canvas=document.querySelector('canvas')
          if(drift!==null){
            const point={pointerId:1,clientX:600-drift,clientY:350,bubbles:true}
            canvas.dispatchEvent(new PointerEvent('pointermove',point))
          }
          const input=document.querySelector('#time')
          input.step='any'
          input.value=seconds
          input.dispatchEvent(new Event('input'))
          await new Promise(resolve=>requestAnimationFrame(resolve))
        },[t,glide?i*.43:null])
        assert.deepEqual(errors,[])
        const frame=await page.screenshot({type:'jpeg',quality:95})
        if(!encoder.stdin.write(frame)) await once(encoder.stdin,'drain')
        if(++frames%fps===0) console.log('Rendered',frames,'of',total,'frames')
      }
      if(glide)await page.mouse.up()
      await page.evaluate(()=>document.querySelector('#restore').click())
      await page.waitForFunction(()=>!document.fullscreenElement)
    }
    assert.equal(frames,total)
    encoder.stdin.end()
    const [status]=await closed
    assert.equal(status,0)
    fs.renameSync(partial,path.join(output,title+'.mp4'))
    console.log('Preview saved,',frames,'frames')
  }finally{
    if(encoder?.exitCode===null) encoder.kill()
    await browser.close()
  }
}
render().then(()=>{
  // Chrome helpers on macOS may retain the stderr pipe after browser.close().
  process.stdout.write('Complete\n',()=>process.exit(0))
},error=>{
  process.stderr.write(String(error.stack??error)+'\n',()=>process.exit(1))
})
