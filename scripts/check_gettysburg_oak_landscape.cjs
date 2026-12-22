const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1200,height:920},reducedMotion:'reduce'})
    page.setDefaultTimeout(90000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto(base+'?place=oak-ridge&day=1&view=plan&pin=-390.13,-2839.49,600')
    await page.waitForSelector('#plan[aria-pressed=true]')
    const stats=await page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      const {surveyPixel,surveyPoint}=await import('./survey.js')
      const {parcelTexture,roadLines,northernEdges,orchardEdges}=await import('./parcels.js')
      const group=field.parent.getObjectByName('Survey woodland')
      const texture=parcelTexture()
      const {data}=texture.image.getContext('2d').getImageData(0,1500,1500,900)
      texture.dispose()
      const roads=roadLines().flatMap(line=>{
        const p=line.map(pair=>surveyPoint(...pair))
        return p.slice(1).map((b,i)=>[p[i],b])
      })
      let woods=0,fruit=0,min=Infinity
      const blocks=new Set()
      for(const batch of group.children)for(const tree of batch.userData.trees){
        const {x,z,h,block}=tree
        const [u,v]=surveyPixel(x,z)
        if(v>=1450)continue
        blocks.add(block)
        if(tree.fruit){
          if(h<4.5 || h>6.5)throw Error('Incorrect orchard scale')
          fruit++
        }else woods++
        for(const [a,b] of roads){
          const dx=b.x-a.x,dz=b.z-a.z
          const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz)))
          min=Math.min(min,Math.hypot(x-a.x-t*dx,z-a.z-t*dz))
        }
      }
      const pixel=(x,y)=>Array.from(data.slice(4*(1500*y+x),4*(1500*y+x)+3))
      return {woods,fruit,min,blocks:blocks.size,expected:northernEdges.length+orchardEdges.length,
        grove:pixel(123,185),orchard:pixel(326,330),road:pixel(322,230),field:pixel(285,450)}
    })
    console.log(stats)
    assert(stats.woods>3000 && stats.fruit>800 && stats.blocks===stats.expected)
    assert(stats.min>=10)
    assert(stats.grove[0]===255 && stats.orchard[0]===66 && stats.road[1]>180 && stats.field[0]===0)
    const capture=async name=>{
      if(process.argv.includes('--capture'))await page.locator('section canvas').screenshot({path:'artifacts/gettysburg/oak-'+name+'.jpg',quality:95})
    }
    assert.deepEqual(new URL(page.url()).searchParams.get('pin').split(',').map(Number),[-390.13,-2839.49,600])
    await capture('parcels')
    await page.goto(base+'?place=oak-ridge&day=1&view=walk&pose=-390.13,-2839.49,0.58,-0.02')
    await page.waitForSelector('#walk[aria-pressed=true]')
    assert(new URL(page.url()).searchParams.has('pose'))
    await capture('northwest')
    const grass=()=>page.evaluate(async()=>{
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      const {field}=await import('./scenery.js')
      return field.parent.getObjectByName('Oak Ridge grass').children.map(layer=>{
        if(!layer.visible)return null
        let count=0,hash=1863
        for(const tile of layer.children){
          if(!tile.visible)continue
          count+=tile.count
          const data=tile.instanceMatrix.array
          for(let i=0;i<tile.count*16;i++)hash=Math.imul(hash^Math.round(data[i]*10000),16777619)
        }
        return {count,hash}
      })
    })
    const first=await grass()
    assert(first.every(layer=>layer.count>1000))
    for(const value of [0,100]){
      await page.locator('#era').evaluate((el,v)=>{
        el.value=v
        el.dispatchEvent(new Event('input'))
      },value)
      assert.deepEqual(await grass(),value?first:[null,null])
    }
    await page.reload()
    await page.waitForSelector('#walk[aria-pressed=true]')
    assert.deepEqual(await grass(),first)
    console.log('Oak Ridge grass restored after era switch and reload',first)
    assert.deepEqual(errors,[])
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
