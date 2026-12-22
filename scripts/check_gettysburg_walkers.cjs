const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const path=require('node:path')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1140,height:790},reducedMotion:'reduce'})
  page.setDefaultTimeout(Number(process.env.ATLAS_TEST_TIMEOUT || 30000))
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.goto((process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/')+'?place=cemetery-ridge&day=3&detail=crowd')
  await page.waitForFunction(()=>document.querySelector('#focus').value==='crowd')
  const shot=async t=>{
    await page.evaluate(async seconds=>{
      const input=document.querySelector('#time')
      input.value=seconds
      input.dispatchEvent(new Event('input'))
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
    },t)
    const n=await page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      const far=field.getObjectByName('Distant figures')
      const close=field.children.filter(c=>/^Field walkers [0-5]$/.test(c.name))
      const windows=field.children.filter(c=>/^Field walkers [0-5] section$/.test(c.name))
      const drawn=windows.reduce((n,c)=>n+c.count,0)
      if(!far.material.isMeshLambertMaterial || !close.every(m=>m.material.isMeshStandardMaterial &&
        m.material.userData.wool?.isTexture && m.material.userData.leather?.isTexture))
        throw Error('Missing close surface maps or incorrect material level')
      const studs=field.getObjectByName('buttonStud')
      if(!(studs.material.metalness>.5 && studs.material.roughness<.5))throw Error('Missing worn metal')
      const seen=new Set()
      for(const mesh of close)for(let i=0;i<mesh.count;i++){
        const m=mesh.instanceMatrix.array.slice(i*16,i*16+16)
        const j=far.instanceMatrix.array.findIndex((v,k)=>k%16===12 && v===m[12] && far.instanceMatrix.array[k+2]===m[14])
        const id=(j-12)/16
        if(j<0 || seen.has(id) || !far.geometry.attributes.hiddenFigure.getX(id)) throw Error('Wrong identity')
        if(mesh.name!=='Field walkers '+Math.floor(far.geometry.attributes.bearing.getY(id)*6))
          throw Error('Changed character')
        seen.add(id)
        for(const key of ['leftPose','rightPose','bearing','posture','gesture']){
          const a=mesh.geometry.attributes[key],b=far.geometry.attributes[key]
          for(let k=0;k<4;k++)if(a.array[4*i+k]!==b.array[4*id+k]) throw Error('Pose mismatch')
        }
      }
      if(seen.size!==far.geometry.attributes.hiddenFigure.array.reduce((a,b)=>a+b,0))throw Error('Missing figure')
      if(drawn!==seen.size)throw Error('Stale walker draw windows')
      return seen.size
    })
    console.log(t,n)
    assert(n>0)
    return page.locator('canvas').screenshot(process.argv.includes('--capture')?{path:path.resolve(__dirname,'../artifacts/gettysburg/walkers-'+t+'.jpg'),quality:92}:{})
  }
  const first=await shot(0)
  for(const t of [3,6,9,12])await shot(t)
  assert(first.equals(await shot(0)))
  // Inspect the following camera at clothing distance, then seek back.
  await page.mouse.move(570,340)
  await page.mouse.wheel(0,-730)
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  const close=await shot(4.25)
  assert(!close.equals(await shot(4.5)))
  assert(close.equals(await shot(4.25)))
  const eyes=await page.evaluate(async()=>{
    const {field}=await import('./scenery.js')
    const models=field.children.filter(c=>/^Field walkers [0-5]$/.test(c.name))
    const portraits=new Set()
    function carriedBounds(model){
      const {joint,position}=model.geometry.attributes
      let lo=Infinity,hi=-Infinity,count=0,sling=0
      for(let i=0;i<joint.count;i++)if(Math.abs(joint.getX(i))===14){
        if(joint.getX(i)<0)sling++
        lo=Math.min(lo,position.getY(i))
        hi=Math.max(hi,position.getY(i))
        count++
      }
      if(count<90 || sling<40 || count-sling<50 || lo>.6 || hi<2)throw Error('Missing slung model')
      return [lo,hi]
    }
    const farBounds=carriedBounds(field.getObjectByName('Distant figures'))
    for(const m of models){
      if(carriedBounds(m).some((x,i)=>Math.abs(x-farBounds[i])>.001))
        throw Error('Carried silhouette changed with distance')
    }
    const T=await import('../vendor/three.module.js')
    // Check that each brass button crosses the raised center strip, with
    // its face exposed and its back embedded in the same garment.
    function checkButtons({attributes:{position,joint},index}){
      const cloth=[]
      for(let i=0;i<index.count;i+=3){
        const a=index.getX(i)
        if(joint.getX(a)===0 && joint.getY(a)===1)
          cloth.push(a,index.getX(i+1),index.getX(i+2))
      }
      const shell=new T.BufferGeometry().setAttribute('position',position).setIndex(cloth)
      const coat=new T.Mesh(shell,new T.MeshBasicMaterial({side:T.DoubleSide}))
      const ray=new T.Raycaster()
      ray.ray.direction.set(0,0,-1)
      for(let j=0;j<5;j++){
        const y=1.068+j*.074
        ray.ray.origin.set(0,y,1)
        const hits=ray.intersectObject(coat,false)
        if(!hits.length)throw Error('Missing chest panel')
        const z=hits[0].point.z
        let front=-Infinity,back=Infinity
        for(let i=0;i<joint.count;i++){
          if(joint.getX(i)!==0 || joint.getY(i)!==3 || Math.abs(position.getY(i)-y)>.014)continue
          front=Math.max(front,position.getZ(i))
          back=Math.min(back,position.getZ(i))
        }
        if(!(front>z+.002 && front<z+.01 && back<z))throw Error('Button fit '+j+' '+[back,z,front])
      }
      shell.dispose()
      coat.material.dispose()
    }
    const lids=models.map(model=>{
      checkButtons(model.geometry)
      const {joint,position,hiddenFigure}=model.geometry.attributes
      for(const part of [10,15,16]){
        let count=0
        for(let i=0;i<joint.count;i++)if(joint.getX(i)===part)count++
        if(count<100)throw Error('Missing hand or sling '+part)
      }
      const eyes=[[],[]],globes=[0,0]
      let jaw=0,cheek=0,beard=0,hash=2166136261
      const regions=new Set(),hats=new Set()
      let strapTop=0,neckTop=0,neckBase=Infinity
      const shoulders=[0,0],capStuds=[0,0],strapFrames=[0,0],cuffs=[0,0]
      for(let i=0;i<joint.count;i++){
        const id=joint.getX(i),y=position.getY(i)
        if(id===-6)throw Error('Detached iris geometry')
        if(joint.getY(i)===12){
          const center=joint.getZ(i)
          const radius=Math.hypot((position.getX(i)-center)/.0155,(y-1.605)/.0145,(position.getZ(i)-.076)/.0165)
          if(id!==6 || Math.abs(radius-1)>.0001)throw Error('Misaligned eye surface')
          globes[Number(center>0)]++
        }
        const side=Number(position.getX(i)>0)
        if(id===-7 && joint.getY(i)===3.125)capStuds[side]++
        if(id===9 && joint.getY(i)===3 && position.getZ(i)>0)strapFrames[side]++
        if(Math.abs(id)===5 && y>.85 && y<.92)cuffs[side]++
        if(id===9)strapTop=Math.max(strapTop,y)
        if(Math.abs(id)===12)shoulders[Number(id>0)]=Math.max(shoulders[Number(id>0)],Math.abs(position.getX(i)))
        if(id===6 && joint.getY(i)===4 && y<1.57){
          neckTop=Math.max(neckTop,y)
          neckBase=Math.min(neckBase,y)
        }
        if(joint.getY(i)===6){
          for(const v of [position.getX(i),position.getY(i),position.getZ(i)])
            hash=Math.imul(hash^Math.round(v*10000),16777619)
          jaw=Math.max(jaw,-joint.getW(i))
          cheek=Math.max(cheek,joint.getZ(i))
        }
        if(Math.abs(id)===7 || id===8)hats.add(joint.getY(i))
        if(Math.floor(joint.getY(i))===7){
          if(beard%6 && joint.getY(i)!==joint.getY(i-1))throw Error('Split beard ribbon')
          regions.add(joint.getY(i))
          if(beard%6 && joint.getW(i)!==joint.getW(i-1))throw Error('Detached beard strand')
          beard++
        }
      }
      if([...capStuds,...strapFrames,...cuffs].some(n=>!n))
        throw Error('Missing uniform detail '+JSON.stringify({capStuds,strapFrames,cuffs}))
      if(!(neckBase<1.45 && neckTop>1.55 && strapTop>1.43 && strapTop<1.45 &&
           shoulders.every(x=>x>.26 && x<.29)))throw Error('Shoulder fit '+JSON.stringify({neckBase,neckTop,strapTop,shoulders}))
      if(!(jaw>.002 && cheek>.002 && regions.size===3 && hats.has(2.125) && hats.has(2.25)))
        throw Error('Missing facial deformation')
      for(let i=0;i<model.count;i++)if(!(hiddenFigure.getX(i)<0 && hiddenFigure.getX(i)>-1))throw Error('Invalid jaw motion')
      for(let i=0;i<joint.count;i++)if(joint.getY(i)===4 && joint.getZ(i)!==0)
        eyes[Number(position.getX(i)>0)].push([joint.getZ(i),joint.getW(i)])
      if(globes[0]<200 || globes[0]!==globes[1])throw Error("Missing eye surfaces")
      if(JSON.stringify(eyes[0])!==JSON.stringify(eyes[1]))throw Error('Lid movement differs between eyes')
      for(let i=0;i<model.count;i++){
        const b=hiddenFigure.getY(i)
        if(!(b>=0 && b<=1 && Math.abs(hiddenFigure.getZ(i))<.003 && Math.abs(hiddenFigure.getW(i))<.001))
          throw Error('Invalid gaze')
      }
      portraits.add(hash)
      return eyes[0].length
    })
    if(portraits.size!==6)throw Error('Repeated head geometry')
    return lids
  })
  assert(eyes.length===6 && eyes.every(n=>n>100))
  console.log('Paired eyelid vertices per model',eyes)
  assert.deepEqual(errors,[])
  console.log("Walker identity, pose continuity and pixel-identical rewind passed")
 }finally{
  await Promise.all(browser.contexts().map(context=>context.close()))
  await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
    if(browser.isConnected())reject(Error('Chrome did not disconnect'))
    else resolve()
  },10000))])
 }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
