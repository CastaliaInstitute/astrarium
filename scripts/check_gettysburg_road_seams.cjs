// With an identical camera looking across the road, changing only the
// sky must not affect the lower half of the frame beneath the wagon.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1080,height:840},reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const base=process.argv.find(v=>v.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    await page.goto(base+'?place=oak-ridge&day=1&detail=horse&at=3.3')
    await page.waitForSelector('#moment:visible',{timeout:90000})
    assert.equal(await page.inputValue('#focus'),'horse')
    const data=[]
    for(const color of ['1.,0.,0.','0.,0.,1.']){
      await page.evaluate(async color=>{
        const {field}=await import('./scenery.js')
        const sky=field.parent.getObjectByName('Gettysburg sky')
        sky.material.fragmentShader='void main(){gl_FragColor=vec4('+color+',1.);}'
        sky.material.needsUpdate=true
        document.querySelector('#time').dispatchEvent(new Event('input'))
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      },color)
      data.push((await page.locator('canvas').screenshot()).toString('base64'))
    }
    const result=await page.evaluate(async frames=>{
      const [a,b]=await Promise.all(frames.map(async src=>{
        const image=new Image()
        image.src='data:image/png;base64,'+src
        await image.decode()
        const c=document.createElement('canvas')
        c.width=image.width
        c.height=image.height
        const ctx=c.getContext('2d')
        ctx.drawImage(image,0,0)
        return ctx.getImageData(0,0,c.width,c.height)
      }))
      let sky=0,road=0
      for(let i=0;i<a.data.length;i+=4){
        const delta=a.data[i]-b.data[i]+b.data[i+2]-a.data[i+2]
        if(delta<=15)continue
        if(i<4*a.width*260)sky++
        else road++
      }
      return {sky,road}
    },data)
    console.log('Pixels affected by sky',result)
    assert(result.sky>10000)
    assert.equal(result.road,0)
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
