const assert=require('node:assert/strict')
const {chromium}=require('playwright')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1120,height:800},reducedMotion:'reduce'})
    page.setDefaultTimeout(240000)
    const errors=[]
    page.on('console',m=>{if(m.type()==='error') errors.push(m.text())})
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto('http://127.0.0.1:8764/battles/?place=oak-ridge&day=1&detail=wagon&at=6')
    await page.waitForFunction(()=>document.querySelector('#focus').value==='wagon')
    await page.evaluate(async()=>{
      const {field,animateFigures}=await import('./scenery.js')
      const {tracks,legs,hoofPath,travel,period}=await import('./draft.js')
      const dust=field.getObjectByName('Farm road dust')
      const sample=t=>{
        animateFigures(t)
        return Array.from(dust.instanceMatrix.array.slice(0,dust.count*16))
      }
      const expected=sample(6)
      let strikes=0
      for(const leg of legs)for(let k=1;k<=10;k++){
        const time=period*(k-leg.phase)
        if(time>12)break
        const x=-8+leg.x,z=4.2+hoofPath(leg,time).z
        const hit=t=>{
          const data=sample(t)
          for(let j=12;j<data.length;j+=16)
            if(Math.hypot(data[j]-x,data[j+2]-z)<.004)return true
          return false
        }
        if(hit(time-.001) || !hit(time+.001))throw Error('Dust missed a landing')
        strikes++
      }
      if(strikes!==35 || sample(0).length || !expected.length ||
        JSON.stringify(sample(6))!==JSON.stringify(expected))throw Error('Dust rewind')
      for(let frame=0;frame<=288;frame++){
        const t=frame/24
        animateFigures(t)
        if(!tracks.active.value)throw Error('No tracks')
        for(const w of tracks.wheels.value){
          if(Math.abs(w.z-w.y-travel(t))>1e-6)throw Error('Wheel run length')
        }
        legs.forEach((leg,i)=>{
          const foot=hoofPath(leg,t),mark=tracks.prints.value[i]
          if(foot.lift===0 && (mark.y>mark.z || Math.abs(mark.z-4.2-foot.z)>1e-6 || Math.abs(mark.x+8-leg.x)>1e-6))
            throw Error('Misplaced print')
        })
      }
      const scene=field.parent,original=scene.onBeforeRender
      window.showTracks=async(on,t)=>{
        scene.onBeforeRender=on?original:function(...args){
          original.apply(this,args)
          tracks.active.value=on
        }
        const slider=document.querySelector('#time')
        slider.value=t
        slider.dispatchEvent(new Event('input'))
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      }
    })
    const shot=async(on,t)=>{
      await page.evaluate(([on,t])=>showTracks(on,t),[on,t])
      return (await page.locator('canvas').screenshot()).toString('base64')
    }
    const relief=await page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      const {Vector3,Matrix4}=await import('../vendor/three.module.js')
      const road=field.parent.getObjectByName('Oak Ridge road relief')
      const read=()=>road.children.map(m=>m.geometry.attributes.position.array.slice())
      await showTracks(true,0)
      const rest=read()
      await showTracks(true,6)
      if(!road.visible)throw Error('Road relief hidden')
      const moved=read()
      const tire=field.getObjectByName('tire')
      let gap=0
      for(let i=0;i<4;i++){
        const matrix=new Matrix4()
        tire.getMatrixAt(i,matrix)
        const hub=new Vector3().setFromMatrixPosition(matrix)
        // The vertical below the hub misses the tire center on a bank.
        const bottom=hub.clone().add(new Vector3(matrix.elements[1],-matrix.elements[0],0).multiplyScalar(.6))
        const p=road.children[bottom.x<-8?0:1].geometry.attributes.position
        const row=(hub.z-p.getZ(0))/(p.getZ(19)-p.getZ(0))
        const j=Math.floor(row)*19+9
        const surface=p.getY(j)+(row%1)*(p.getY(j+19)-p.getY(j))
        field.getObjectByName('groundShade').getMatrixAt(i,matrix)
        gap=Math.max(gap,Math.abs(bottom.y-surface),Math.abs(matrix.elements[12]-bottom.x),Math.abs(matrix.elements[13]-.005-surface))
      }
      await showTracks(true,0)
      if(!read().every((a,i)=>a.every((x,j)=>x===rest[i][j])))throw Error('Residual soil deformation')
      return {gap,depths:moved.map((a,i)=>a.reduce((d,x,j)=>Math.max(d,rest[i][j]-x),0))}
    })
    console.log('Road relief in metres',relief)
    assert(relief.gap<.001)
    assert(relief.depths.every((d,i)=>d>(i<2?.011:.014) && d<.02))
    const frames=[]
    for(const [on,t] of [[true,6],[false,6],[true,12],[true,6]])frames.push(await shot(on,t))
    const result=await page.evaluate(async frames=>{
      const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true})
      const pixels=[]
      for(const s of frames){
        const b=await createImageBitmap(await(await fetch('data:image/png;base64,'+s)).blob())
        ctx.canvas.width=b.width
        ctx.canvas.height=b.height
        ctx.drawImage(b,0,0)
        pixels.push(ctx.getImageData(0,0,b.width,b.height).data)
      }
      return pixels.slice(1).map(p=>{
        let n=0
        for(let i=0;i<p.length;i+=4)if(Math.abs(p[i]-pixels[0][i])>3)n++
        return n
      })
    },frames)
    console.log('Changed pixels with tracks hidden, end, rewind',result)
    assert(result[0]>100 && result[1]>1000 && result[2]===0)
    await page.locator('#dates').getByText('Jul 3').click()
    assert.equal(await page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      const {tracks}=await import('./draft.js')
      return !!field.getObjectByName('Farm road dust') || tracks.active.value || field.parent.getObjectByName('Oak Ridge road relief').visible
    }),false)
    assert.deepEqual(errors,[])
    console.log('Track rendering and date isolation passed')
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
