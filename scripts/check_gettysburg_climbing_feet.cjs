const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    for(const [place,first,count] of [['little-round-top&detail=ascent',22,33],['culps-hill&moment=evening&detail=woodedClimb',31,25],['cemetery-ridge&moment=fences&detail=road',24,36]]){
      await page.goto(base+'?day='+(place.startsWith('cemetery-ridge')?3:2)+'&place='+place)
      await page.waitForSelector('#moment:visible',{timeout:90000})
      const result=await page.evaluate(async({first,count})=>{
        const {field,animateFigures}=await import('./scenery.js')
        const T=await import('../vendor/three.module.js')
        const dem=new Uint16Array(await (await fetch('./elevation.u16')).arrayBuffer())
        const ground=(x,z)=>{
          const u=(x/6847.2+.5)*768,v=(z/8882.4+.5)*768
          const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*769+i
          return (a+b<=1?dem[k]*(1-a-b)+dem[k+1]*a+dem[k+769]*b:
            dem[k+770]*(a+b-1)+dem[k+1]*(1-b)+dem[k+769]*(1-a))/10
        }
        const sole=field.getObjectByName('sole'),pos=sole.geometry.attributes.position
        const points=new Map(),m=new T.Matrix4(),v=new T.Vector3()
        for(let i=0;i<pos.count;i++){
          v.fromBufferAttribute(pos,i)
          if(v.y<-.0029)points.set(v.toArray().join(','),v.clone())
        }
        if(points.size<10 || sole.count!==2*(first+count))throw Error('Unexpected boot geometry '+sole.count)
        field.updateMatrixWorld()
        let min=Infinity,max=-Infinity,planted=0,worstSpread=0,peak=0
        const prior=[]
        for(let f=0;f<=288;f++){
          animateFigures(f/24)
          for(let i=first;i<first+count;i++){
            let support=Infinity,plantedSide=false
            for(let index=i*2;index<i*2+2;index++){
              sole.getMatrixAt(index,m)
              const fixed=prior[index]?.equals(m)
              prior[index]=m.clone()
              m.premultiply(field.matrixWorld)
              let low=Infinity,high=-Infinity
              for(const p of points.values()){
                v.copy(p).applyMatrix4(m)
                const gap=v.y-ground(v.x,v.z)
                low=Math.min(low,gap)
                high=Math.max(high,gap)
              }
              min=Math.min(min,low)
              peak=Math.max(peak,low)
              support=Math.min(support,low)
              if(fixed){
                plantedSide=true
                planted++
                worstSpread=Math.max(worstSpread,high-low)
              }
            }
            if(f && !plantedSide)throw Error('Neither boot fixed at frame '+f+' on actor '+i)
            max=Math.max(max,support)
          }
        }
        return {min,max,peak,planted,worstSpread}
      },{first,count})
      console.log(place,result)
      assert(result.min>-.001 && result.max<.001,'Boot lost terrain contact')
      assert(result.peak>.08 && result.peak<.18,'Unexpected step clearance')
      assert(result.worstSpread<.007,'Sole cuts across a terrain facet')
    }
    assert.deepEqual(errors,[])
  }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
