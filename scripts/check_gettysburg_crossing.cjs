const assert=require('node:assert/strict')
const {chromium}=require('playwright')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
  const page=await browser.newPage({viewport:{width:1120,height:840},reducedMotion:'reduce'})
  page.setDefaultTimeout(60000)
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await page.goto('http://127.0.0.1:8764/battles/?place=cemetery-ridge&day=3&moment=crossing&detail=crossing&at=0')
  await page.waitForFunction(()=>document.querySelector('#focus').value==='crossing')
  const cast=async time=>page.evaluate(async time=>{
    const {field,animateFigures}=await import('./scenery.js')
    animateFigures(time)
    const mesh=id=>field.getObjectByName(id)
    const centers=mesh('sole').instanceMatrix.array
    const tracks=[]
    for(let i=24;i<100;i++){
      const k=i*32
      tracks.push((centers[k+12]+centers[k+28])/2,(centers[k+14]+centers[k+30])/2)
    }
    const defenders=[]
    for(let i=0;i<32;i++){
      const k=i*16
      defenders.push(centers[k+12],centers[k+14],centers[k+8],centers[k+10])
    }
    const crowd=mesh('Distant figures')
    const data=new Float32Array([ ...crowd.instanceMatrix.array,...crowd.instanceColor.array,
      ...mesh('Atmosphere').instanceMatrix.array,...mesh('tunic').instanceColor.array,
      ...mesh('tire').instanceMatrix.array])
    const poses=Object.fromEntries(['tunic','globe','cap','carriedArm','longArm','grip','sole'].map(id=>
      [id,Array.from(mesh(id).instanceMatrix.array)]))
    for(const [pole,cloth] of [['Union guidon','Swallowtail'],['Confederate colors','Regimental colors']]){
      poses[pole]=[...mesh(pole).position,...mesh(pole).quaternion,...mesh(cloth).geometry.attributes.position.array]
    }
    poses.lids=Array.from(mesh('globe').geometry.attributes.lidFrame.array)
    return {tracks,defenders,poses,hash:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data.buffer)))}
  },time)
  const startCast=await cast(0)
  await page.selectOption('#moment','featured')
  const cover=await page.evaluate(async()=>{
    const {animateFigures,formationPositions}=await import('./scenery.js')
    const waiting=[],crossing=[]
    formationPositions((_,i,union,route,actor)=>{
      if(actor.coverAt!==undefined)(route===null?waiting:crossing).push(actor)
    })
    const peak=new Map()
    for(let frame=0;frame<=144;frame++){
      animateFigures(frame/12)
      for(const actor of [...waiting,...crossing]){
        const retreat=actor.z+actor.steps*actor.length-actor.body.elements[14]
        if(frame/12<=actor.coverAt)continue
        if(actor.feet.some(foot=>Math.abs(foot.z-actor.z-actor.steps*actor.length)>1e-6))
          throw Error('Foot moved while taking cover')
        peak.set(actor,Math.max(peak.get(actor)||0,retreat))
      }
    }
    const lowered=a=>peak.get(a)>.065
    const upright=a=>Math.abs(a.body.elements[14]-a.z-a.steps*a.length)<1e-6
    return [waiting.filter(lowered).length,crossing.filter(lowered).length,
      crossing.filter(upright).length,waiting.filter(upright).length]
  })
  console.log('Crouched by group and standing at cut',cover)
  assert(cover[0]===26 && cover[1]===8 && cover[2]===8 && cover[3]===0)
  const approach=await cast(12)
  assert.deepEqual(startCast.hash,approach.hash)
  for(const [name,pose] of Object.entries(startCast.poses)){
    const prior=approach.poses[name]
    assert.equal(pose.length,prior.length)
    const jump=Math.max(...pose.map((v,i)=>Math.abs(v-prior[i])))
    console.log(name,'maximum transform change at cut',jump)
    assert(jump<.0001,name+' jumped at wall crossing')
  }
  const drift=Math.max(...startCast.tracks.map((v,i)=>Math.abs(v-approach.tracks[i])))
  console.log('Foreground position difference at cut',drift)
  const shift=Math.max(...startCast.defenders.map((v,i)=>Math.abs(v-approach.defenders[i])))
  console.log('Defender sole alignment',shift)
  assert(drift<.001 && shift<.00001)
  await page.selectOption('#moment','crossing')
  await page.selectOption('#focus','crossing')
  const stats=await page.evaluate(async()=>{
    const {field,animateFigures,formationPositions,footsteps}=await import('./scenery.js')
    const rear=[],line=[]
    formationPositions((data,i,union,route,actor)=>{
      if(union || !actor.approach)return
      line.push(actor)
      if(actor.passageOffset===12)rear.push(actor)
    })
    let nearest=Infinity,late
    const {attention}=await import('./posture.js')
    const {updateDetail}=await import('./scenery.js')
    const T=await import('../vendor/three.module.js')
    const distant={position:new T.Vector3(0,5000,0)}
    const landed=line.filter(a=>a.stones)
    if(landed.length!==8)throw Error('Missing wall routes')
    const wall=field.parent.getObjectByName('Cemetery Ridge wall')
    const soles=field.getObjectByName('sole'),base=soles.geometry.attributes.position
    const ray=new T.Raycaster(),point=new T.Vector3(),matrix=new T.Matrix4()
    ray.ray.direction.set(0,-1,0)
    const shades=field.getObjectByName('stepShade')
    const {wallContacts}=await import('./stride.js')
    let penetration=0,gap=0,slip=0,stoneSounds=0,stoneShades=0
    for(const actor of landed){
      const nearby=[]
      for(const batch of wall.children.filter(b=>b.name.startsWith('fieldstone'))){
        for(let i=0;i<batch.count;i++){
          batch.getMatrixAt(i,matrix)
          if(Math.abs(matrix.elements[12]-actor.x)>1)continue
          const rock=new T.Mesh(batch.geometry,batch.material)
          rock.matrixWorld.multiplyMatrices(batch.matrix,matrix)
          nearby.push(rock)
        }
      }
      const sample=phase=>animateFigures(actor.delay+phase*actor.duration)
      for(const [side,foot] of actor.feet.entries()){
        sample(5.42+.37*side)
        const previous=actor.delay+(5.41+.37*side)*actor.duration
        const contact=actor.stones[5+side].support.clone().applyMatrix4(field.matrixWorld)
        footsteps(previous,(p,sign,phase,surface)=>{
          if(phase===actor.phase && sign===foot.side && surface==='stone' && p.distanceTo(contact)<.0001)stoneSounds++
        })
        for(let j=0;j<2;j++){
          shades.getMatrixAt(foot.shadeIndex+j,matrix)
          const facet=foot.crest[j]
          if(facet && matrix.elements[0] && Math.abs(matrix.elements[13]-facet.point.y-.006)<.001)stoneShades++
          else{
            // A sole can bridge a deep joint. Verify every missing shadow
            // against the actual stone directly beneath the heel or toe.
            const boot=new T.Matrix4()
            soles.getMatrixAt(foot.soleIndex,boot)
            const here=new T.Vector3(0,-.003,j?.113:-.036).applyMatrix4(boot)
            ray.ray.origin.copy(here).y+=1
            const hit=ray.intersectObjects(nearby,false)[0]
            if(hit){
              const up=hit.face.normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(hit.object.matrixWorld)).y
              const gap=here.y-hit.point.y
              if(gap<.102 && up>.45)throw Error('Missing shadow above supporting stone '+JSON.stringify({gap,up,facet}))
            }
          }
        }
        soles.getMatrixAt(foot.soleIndex,matrix)
        const first=matrix.clone()
        let closest=Infinity
        const probe=()=>{
          point.applyMatrix4(matrix)
          ray.ray.origin.copy(point).y+=1
          const hit=ray.intersectObjects(nearby,false)[0]
          if(hit)closest=Math.min(closest,point.y-hit.point.y)
        }
        for(let j=0;j<base.count;j++){
          if(base.getY(j)>-.0029)continue
          point.fromBufferAttribute(base,j)
          probe()
        }
        // A high spot under the arch can support a shoe between edges.
        for(const z of [-.065,0,.065,.13,.17]){
          point.set(0,-.003,z)
          probe()
        }
        penetration=Math.max(penetration,-closest)
        gap=Math.max(gap,closest)
        sample(5.98+.37*side)
        soles.getMatrixAt(foot.soleIndex,matrix)
        slip=Math.max(slip,...matrix.elements.map((v,i)=>Math.abs(v-first.elements[i])))
      }
      sample(5.81)
      const events=[]
      wallContacts(actor,actor.delay+5.4*actor.duration,(foot,a,rock)=>events.push([foot.side,!!rock]))
      if(JSON.stringify(events)!=='[[-1,true],[1,true]]')throw Error('Missing paired stone contacts')
      sample(7.84)
      let grass=0
      wallContacts(actor,actor.delay+7.43*actor.duration,(foot,a,rock)=>{if(!rock)grass++})
      if(grass!==2)throw Error('Missing grass contacts')
      sample(7.46)
      const shoe=actor.feet[0],east=shoe.z,level=shoe.y
      sample(7.75)
      if(shoe.z!==east || shoe.y!==level)throw Error('Landing boot slipped')
      const height=actor.body.elements[13]
      sample(8.7)
      if(actor.body.elements[13]<=height+.025)throw Error('No recovery after landing')
    }
    const leaders=landed.filter(a=>a.regroup?.lead)
    if(leaders.length!==2)throw Error('Missing signal')
    for(const leader of leaders){
      const {partner,start,side}=leader.regroup
      const other=landed.find(a=>a.x===partner.x)
      const time=start+1.17
      animateFigures(time)
      const cue=attention(leader,time+12)
      if(cue.signal<.85 || cue.open<.85)throw Error('Hand stayed closed')
      for(const a of [leader,other]){
        const b=a===leader?other:leader
        const yaw=Math.atan2(b.x-a.x,b.body.elements[14]-a.body.elements[14])
        const pose=attention(a,time+12)
        if(Math.abs(pose.yaw*1.18+pose.twist-Math.max(-1.95,Math.min(1.95,yaw)))>.1)
          throw Error('Missed glance on route '+a.wallPassage)
      }
      const piece=leader['hand'+side][0]
      // Send every hand to the same batch to preserve source indices.
      const snapshot=()=>{
        updateDetail(distant)
        const hand=field.getObjectByName(piece.shape+'Far').instanceMatrix.array
        return hand.slice(piece.index*16,piece.index*16+16)
      }
      const raised=snapshot()
      animateFigures(start)
      if(raised[13]<snapshot()[13]+.12)throw Error('Gesture too low')
      animateFigures(time)
      if(!snapshot().every((v,i)=>v===raised[i]))throw Error('Gesture changed on seek')
    }
    animateFigures(0)
    const boots=field.getObjectByName('sole')
    const start=boots.instanceMatrix.array.slice(),m=boots.instanceMatrix.array
    const peaks=Array(16).fill(-1),end=[]
    let maxStep=0,turn=0,still=0,spacing=Infinity,stance=Infinity
    const prior=m.slice()
    for(let f=1;f<=360;f++){
      animateFigures(f/30)
      if(f===270)late=rear.map(a=>a.body.elements[14])
      for(const a of rear)for(const b of line){
        if(a===b || Math.abs(a.x-b.x)>1.5)continue
        nearest=Math.min(nearest,Math.hypot(a.x-b.x,a.body.elements[14]-b.body.elements[14]))
      }
      for(let i=0;i<16;i++){
        const k=((24+15)*2+i)*16
        peaks[i]=Math.max(peaks[i],m[k+13]-start[k+13])
        maxStep=Math.max(maxStep,Math.hypot(m[k+13]-prior[k+13],m[k+14]-prior[k+14]))
        if(f===360)end.push(m[k+14])
      }
      for(let i=0;i<16;i++){
        const k=i*32
        let planted=Infinity
        for(const j of [k,k+16]){
          const delta=Math.atan2(m[j+8],m[j+10])-Math.atan2(prior[j+8],prior[j+10])
          turn=Math.max(turn,Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta))))
          planted=Math.min(planted,Math.hypot(m[j+12]-prior[j+12],m[j+14]-prior[j+14]))
        }
        if(f<34)still=Math.max(still,planted)
        stance=Math.min(stance,Math.hypot(m[k+12]-m[k+28],m[k+14]-m[k+30]))
        for(let j=0;j<i*32;j+=32){
          const dx=m[k+12]+m[k+28]-m[j+12]-m[j+28]
          const dz=m[k+14]+m[k+30]-m[j+14]-m[j+30]
          spacing=Math.min(spacing,Math.hypot(dx,dz)/2)
        }
      }
      prior.set(m)
    }
    const moving=rear.filter((a,i)=>a.body.elements[14]-late[i]>1).length
    animateFigures(0)
    return {stoneSounds,stoneShades,penetration,gap,slip,moving,nearest,turn,still,spacing,stance,boots:boots.count,low:Math.min(...peaks),high:Math.max(...peaks),maxStep,end:Math.min(...end),spread:Math.max(...end)-Math.min(...end),rewind:start.every((v,i)=>v===m[i])}
  })
  console.log(stats)
  assert(stats.stoneSounds===16 && stats.stoneShades>=16)
  assert(stats.penetration<.0001 && stats.gap<.0001 && stats.slip<.0001)
  assert(stats.moving===42 && stats.nearest>.55)
  assert(stats.spacing>.75 && stats.stance>.13 && stats.turn<.36 && stats.still<.003)
  for(const t of [0,.8,1.4,3.6,4.6,6,12]){
    await page.locator('#time').fill(String(t))
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    if(process.argv.includes('--capture'))await page.screenshot({path:'artifacts/gettysburg/cross-'+t+'.jpg',quality:95})
  }
  assert(stats.boots===200 && stats.low>.7 && stats.high<1.3 && stats.maxStep<.15 && stats.end>2 && stats.spread>1.2 && stats.rewind)
  await page.setViewportSize({width:390,height:844})
  await page.selectOption('#moment','featured')
  await page.selectOption('#focus','breach')
  await page.waitForSelector('#wallMarkers span:visible')
  await page.selectOption('#moment','crossing')
  assert.equal(await page.inputValue('#focus'),'crossing')
  assert.equal(new URL(page.url()).searchParams.get('moment'),'crossing')
  assert(await page.isHidden('#wallMarkers'))
  await page.locator('#time').fill('4.2')
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  if(process.argv.includes('--capture'))await page.screenshot({path:'artifacts/gettysburg/cross-mobile.jpg',quality:95})
  await page.selectOption('#moment','evening')
  assert.equal(await page.locator('#focus option[value=crossing]').count(),0)
  assert.deepEqual(errors,[])
 }finally{
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
