const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1160,height:880},reducedMotion:'reduce'})
    page.setDefaultTimeout(90000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto(base+'?place=cemetery-ridge&day=3&at=5&view=plan&pin=311.54760,777.21000,600.00000')
    const frame=async()=>{
      await page.waitForSelector('#splitEras:visible')
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
      return page.locator('section canvas').screenshot()
    }
    const camera=()=>page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      const scene=field.parent,prior=scene.onBeforeRender
      return new Promise(resolve=>{
        scene.onBeforeRender=function(renderer,world,view,...args){
          scene.onBeforeRender=prior
          prior.call(this,renderer,world,view,...args)
          resolve([...view.matrixWorld.elements,...view.projectionMatrix.elements])
        }
        document.querySelector('#era').dispatchEvent(new Event('input'))
      })
    })
    await page.waitForSelector('#splitEras:visible')
    const initialCamera=await camera()
    const first=await frame()
    const original=page.url()
    const verify=async label=>{
      await page.waitForSelector('#splitEras:visible')
      assert.deepEqual(await camera(),initialCamera,label)
      const actual=await frame()
      assert.equal(page.url(),original,label)
      if(actual.equals(first))return
      // Compare decoded pixels. GPU rounding can move a few channels
      // by one byte even with exactly the same texture and camera.
      const diff=await page.evaluate(async frames=>{
        const [a,b]=await Promise.all(frames.map(async data=>{
          const img=new Image()
          img.src='data:image/png;base64,'+data
          await img.decode()
          const c=document.createElement('canvas')
          c.width=img.width
          c.height=img.height
          const ctx=c.getContext('2d')
          ctx.drawImage(img,0,0)
          return ctx.getImageData(0,0,c.width,c.height).data
        }))
        if(a.length!==b.length)throw Error('Frame dimensions changed')
        let channels=0,peak=0
        for(let i=0;i<a.length;i++)if(a[i]!==b[i]){
          channels++
          peak=Math.max(peak,Math.abs(a[i]-b[i]))
        }
        return {channels,peak}
      },[first,actual].map(frame=>frame.toString('base64')))
      console.log(label,diff)
      assert(diff.channels<=10 && diff.peak<=1,label)
    }
    if(process.argv.includes('--capture'))await page.screenshot({path:'artifacts/gettysburg/field-rows.jpg',quality:95})
    const stats=await page.evaluate(async()=>{
      const {parcelTexture}=await import('./parcels.js')
      const sample=()=>{
        const texture=parcelTexture()
        const data=texture.image.getContext('2d').getImageData(0,0,1500,texture.image.height).data
        texture.dispose()
        return data
      }
      const a=sample(),b=sample()
      const variety=(x,y)=>{
        const tones=new Set()
        for(let i=x;i<x+40;i++)for(let j=y;j<40+y;j++){
          const k=4*(j*1500+i)
          if(!a[k] && !a[k+1])tones.add(a[k+2])
        }
        return tones.size
      }
      // Sample inside separate broad western fields, away from edges.
      const variation=[variety(245,498),variety(170,770),variety(430,768)]
      const roads=new Set()
      for(let i=1;i<a.length;i+=4)if(a[i])roads.add(a[i])
      const valley=(x,y)=>Array.from(a.slice(4*((2400+y)*1500+150+x),4*((2400+y)*1500+150+x)+3))
      return {variation,levels:roads.size,same:a.every((v,i)=>v===b[i]),
        field:valley(325,340),wood:valley(206,380),road:valley(308,440),
        orchard:valley(448,369),open:valley(663,384)}
    })
    console.log(stats)
    assert(stats.same && stats.levels>30 && stats.variation.every(n=>n>=20))
    assert(stats.wood[0]===255 && stats.orchard[0]===66 && stats.open[0]===155)
    assert(stats.road[1]>170 && stats.field[0]===0 && stats.field[1]===0)
    const blend=async value=>page.locator('#era').evaluate((el,n)=>{
      el.value=n
      el.dispatchEvent(new Event('input'))
    },value)
    await blend(0)
    assert(!(await frame()).equals(first))
    await blend(100)
    await verify('Era restoration')
    await page.reload()
    await verify('Reload')
    await page.goto(base+'?place=little-round-top&day=2&moment=morning&view=plan&pin=-443,3000,600')
    await frame()
    if(process.argv.includes('--capture'))await page.locator('section').screenshot({path:'artifacts/gettysburg/valley.jpg',quality:95})
    assert.deepEqual(errors,[])
    console.log('Parcel texture, era isolation and pinned view reload passed')
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
