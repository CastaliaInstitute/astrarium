const {chromium}=require('playwright')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--mute-audio']})
  try{
    const page=await browser.newPage({viewport:{width:1080,height:840},reducedMotion:'reduce'})
    page.setDefaultTimeout(120000)
    const errors=[]
    page.on('pageerror',error=>errors.push(error.message))
    const base=process.argv.find(s=>s.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    await page.goto(base+'?place=cemetery-ridge&day=3&moment=midday&detail=westernBattery&at=1.4')
    await page.waitForFunction(()=>document.querySelector('#focus').value==='westernBattery')
    assert.equal(await page.innerText('h2'),'Seminary Ridge')
    assert.equal(await page.inputValue('#time'),'1.4')
    await page.evaluate(async()=>{
      const {field,animateFigures}=await import('./scenery.js')
      const {carriageTracks}=await import('./draft.js')
      const {westernGuns,ridgeGuns,ridgeSmoke}=await import('./chronology.js')
      const group=field.getObjectByName('Seminary Ridge battery')
      const barrels=group.getObjectByName('ridgeProfile')
      const smoke=field.getObjectByName('Ridge smoke')
      const light=field.getObjectByName('Ridge flash')
      if(barrels.count!==9 || westernGuns.length!==9)throw Error('Incomplete battery')
      group.updateMatrix()
      const matrix=group.matrix.clone()
      // Independently sample the terrain triangles under the eight parked
      // tires and the four pole shoes. Use the actual transformed vertices.
      const {Vector3}=await import('../vendor/three.module.js')
      field.updateWorldMatrix(true,true)
      const dem=new Uint16Array(await (await fetch('./elevation.u16')).arrayBuffer())
      const ground=(x,z)=>{
        const u=(x/6847.2+.5)*768,v=(z/8882.4+.5)*768
        const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=769*j+i
        return (a+b<=1?dem[k]*(1-a-b)+dem[k+1]*a+dem[k+769]*b:
          dem[k+770]*(a+b-1)+dem[k+1]*(1-b)+dem[k+769]*(1-a))/10
      }
      const dust=field.getObjectByName('Carriage dust'),soil=field.getObjectByName('Recoil soil')
      const atGun=(mesh,gun)=>{
        const particles=[]
        for(let j=0;j<mesh.count;j++){
          mesh.getMatrixAt(j,matrix)
          const v=new Vector3().setFromMatrixPosition(matrix)
          if(Math.hypot(v.x-gun.north,v.z-gun.east)>4)continue
          const world=v.clone().applyMatrix4(field.matrixWorld)
          const lift=world.y-ground(world.x,world.z)
          if(!Number.isFinite(lift) || lift<-.001 || lift>.42)throw Error('Soil height '+lift)
          particles.push(v.toArray())
        }
        return particles
      }
      for(const gun of [...westernGuns,...ridgeGuns]){
        const sample=t=>{
          animateFigures(gun.start+t)
          return [atGun(dust,gun),atGun(soil,gun)]
        }
        if(sample(0).some(row=>row.length))throw Error('Premature dust')
        const [tracks,clods]=sample(.05)
        if(tracks.length!==3 || clods.length<6)throw Error('Missing recoil soil')
        const sign=gun.west?-1:1
        for(const [j,[x,,z]] of tracks.entries()){
          const width=j<2?.77:0
          const along=j<2?.09:2.19
          if(Math.abs(Math.abs(x-gun.north)-width)>.05 || Math.abs(sign*(z-gun.east)-along)>.08)
            throw Error('Soil missed its track')
        }
        if(sample(1.5).some(row=>row.length))throw Error('Lingering recoil soil')
        if(JSON.stringify(sample(.05))!==JSON.stringify([tracks,clods]))throw Error('Soil rewind')
      }
      animateFigures(0)
      if(soil.count || dust.count)throw Error('Soil visible on reset')
      const tire=group.getObjectByName('tire')
      const iron=group.getObjectByName('limberIron')
      const lids=group.getObjectByName('limberLid')
      if(tire.count!==26 || lids.count!==4)throw Error('Missing parked limbers')
      const point=new Vector3()
      function clearance(mesh,i){
        mesh.getMatrixAt(i,matrix)
        matrix.premultiply(mesh.matrixWorld)
        const vertices=mesh.geometry.attributes.position
        let min=Infinity
        for(let j=0;j<vertices.count;j++){
          point.fromBufferAttribute(vertices,j).applyMatrix4(matrix)
          min=Math.min(min,point.y-ground(point.x,point.z))
        }
        return min
      }
      for(let i=18;i<tire.count;i++){
        const gap=clearance(tire,i)
        if(Math.abs(gap)>.006)throw Error('Limber wheel clearance '+gap)
      }
      let shoes=0
      for(let i=0;i<iron.count;i++){
        const gap=clearance(iron,i)
        if(gap<-.006)throw Error('Buried pole fitting '+gap)
        if(gap<.006)shoes++
      }
      if(shoes!==4)throw Error('Grounded pole shoes '+shoes)
      const parked=()=>[lids.instanceMatrix.array.join(),tire.instanceMatrix.array.slice(18*16).join()].join()
      const restLimbers=parked()
      const team=field.getObjectByName('Cemetery Ridge horse team')
      const animals=team.children.filter(m=>m.isSkinnedMesh)
      const traces=team.getObjectByName('trace')
      if(team.getObjectByName('shaftLoop'))throw Error('Wagon straps on artillery team')
      for(const name of ['girth','draftCollar','tug1','tug-1']){
        const band=team.getObjectByName(name)
        if(band.count!==6)throw Error('Incomplete '+name)
        for(const [i,animal] of animals.entries()){
          band.getMatrixAt(i,matrix)
          if(matrix.elements.some((x,k)=>Math.abs(x-animal.matrix.elements[k])>.0001))
            throw Error('Detached '+name)
        }
      }
      if(animals.length!==6 || new Set(animals.map(m=>m.skeleton)).size!==6 ||
         traces.count!==112 || team.getObjectByName('groundShade').count!==26)
        throw Error('Incomplete artillery team')
      function tracePoint(i,t){
        traces.getMatrixAt(i,matrix)
        return new Vector3(0,t,0).applyMatrix4(matrix)
      }
      let segment=0
      for(const [i,animal] of animals.entries()){
        const side=i<3?-1:1
        for(const edge of [-1,1]){
          const end=new Vector3(edge*.43,1.16,.29).applyMatrix4(animal.matrix)
          for(let j=0;j<(i%3===0 && edge===-side?2:1);j++){
            for(let k=1;k<8;k++)
              if(tracePoint(segment+k-1,.5).distanceTo(tracePoint(segment+k,-.5))>.003)
                throw Error('Loose trace segment')
            if(tracePoint(segment+7,.5).distanceTo(end)>.002)throw Error('Detached harness ring')
            segment+=8
          }
        }
      }
      if(segment!==traces.count)throw Error('Unused traces')
      const teamState=()=>animals.map(m=>m.skeleton.bones[1].rotation.x)
      animateFigures(0)
      const initialTeam=teamState()
      animateFigures(3.7)
      if(teamState().some((v,i)=>v===initialTeam[i]) || new Set(teamState()).size!==6)
        throw Error('Missing independent horse movement')
      animateFigures(0)
      if(teamState().some((v,i)=>v!==initialTeam[i]))throw Error('Team rewind failed')
      const turf=group.children.filter(mesh=>mesh.name==='blade')
      animateFigures(0)
      const startHeights=turf.map(mesh=>mesh.instanceMatrix.array.slice())
      function pressed(gun){
        const paths=[0,0,0]
        for(const [j,mesh] of turf.entries()){
          const data=mesh.instanceMatrix.array
          for(let k=0;k<data.length;k+=16){
            const x=westernGuns[0].north-data[k+12]-gun.north
            const travel=gun.east-westernGuns[0].east+data[k+14]-(Math.abs(x)<.32?2.1:0)
            if(Math.abs(x)>1 || travel<.2 || travel>.87)continue
            if(data[k+5]<startHeights[j][k+5]*.5)paths[Math.round(x/.77)+1]++
          }
        }
        return paths
      }
      const state=()=>[barrels,group.getObjectByName('tire'),field.getObjectByName('tunic')]
        .map(mesh=>mesh.instanceMatrix.array.join()).join()
      const initial=state()
      for(const [i,gun] of westernGuns.entries()){
        const uniforms=field.getObjectByName('tunic')
        let crew=0
        for(let j=0;j<uniforms.count;j++){
          uniforms.getMatrixAt(j,matrix)
          const offset=matrix.elements[12]-gun.north
          const depth=matrix.elements[14]-gun.east
          if(Math.hypot(offset,depth)>5)continue
          if(Math.abs(offset)<1 || depth>1)throw Error('Crew in carriage path')
          crew++
        }
        if(crew!==3)throw Error('Missing crew at gun '+i)
        const barrel=()=>{
          barrels.getMatrixAt(i,matrix)
          return matrix.premultiply(group.matrix).elements[14]
        }
        const puff=6*ridgeSmoke.findIndex(cue=>cue[3]===gun)
        const plume=()=>smoke.instanceMatrix.array[puff*16+14]
        animateFigures(gun.start)
        const rest=barrel()
        const run=carriageTracks.runs.value[ridgeGuns.length+i]
        if(run.z || pressed(gun).some(Boolean))throw Error('Premature western tracks')
        if(Math.abs(rest-gun.east-.45)>.1 || light.intensity)throw Error('Wrong resting position')
        animateFigures(gun.start+.05)
        if(!light.intensity || Math.abs(light.position.x-gun.north)>.1 ||
          Math.abs(light.position.z-gun.east-1.62)>.1 || Math.abs(plume()-light.position.z)>.3)
          throw Error('Detached flash or smoke')
        const start=plume()
        animateFigures(gun.start+.85)
        for(let wheel=0;wheel<2;wheel++){
          group.getObjectByName('tire').getMatrixAt(i*2+wheel,matrix)
          const east=matrix.premultiply(group.matrix).elements[14]
          if(Math.abs(east-(gun.east-run.z))>.0001)throw Error('Wheel left its track')
        }
        if(run.x!==gun.north || run.y!==gun.east || Math.abs(run.z-(rest-barrel()))>.01 ||
          pressed(gun).some(count=>!count))throw Error('Missing western tire or trail marks '+[i,run.z,rest-barrel(),...pressed(gun)])
        if(parked()!==restLimbers)throw Error('Parked limber moved during recoil')
        if(barrel()>rest-.65 || plume()<start+.35)throw Error('Incorrect recoil or drift')
      }
      animateFigures(0)
      if(turf.some((mesh,i)=>mesh.instanceMatrix.array.some((v,k)=>v!==startHeights[i][k])))
        throw Error('Western grass failed to rewind')
      if(state()!==initial || light.intensity)throw Error('Rewind mismatch')
      animateFigures(1.4)
      const {environment}=await import('./ambience.js')
      const {PerspectiveCamera}=await import('../vendor/three.module.js')
      const button=document.createElement('button')
      const sound=environment([button],()=>{},[])
      const camera=new PerspectiveCamera(),gun=westernGuns[0]
      const start=AudioBufferSourceNode.prototype.start
      let reports=0
      AudioBufferSourceNode.prototype.start=function(...args){
        if(Math.abs(this.buffer.duration-1.6)<.001)reports++
        return start.apply(this,args)
      }
      button.click()
      try{
        for(const distance of [10,1156]){
          const origin={x:0,z:0}
          camera.position.set(gun.east+1.44+distance,0,-gun.north)
          const tick=t=>sound(2,3,t,camera,null,1,true,origin)
          const arrival=gun.start+distance/343
          reports=0
          tick(arrival-.02)
          tick(arrival-.001)
          if(reports)throw Error('Premature sound')
          tick(arrival+.001)
          if(reports!==1)throw Error('Missing or duplicate delayed report')
        }
      }finally{
        button.click()
        AudioBufferSourceNode.prototype.start=start
      }
    })
    for(const detail of ['ridge','gunLine','westernBattery']){
      await page.selectOption('#focus',detail)
      assert.equal(await page.inputValue('#time'),'1.4')
      assert.equal(new URL(page.url()).searchParams.get('detail'),detail)
    }
    await page.setViewportSize({width:390,height:840})
    if(process.argv.includes('--capture'))await page.locator('section').screenshot({path:'artifacts/gettysburg/western-phone.jpg'})
    await page.selectOption('#focus','gunLine')
    await page.reload()
    await page.waitForFunction(()=>document.querySelector('#focus').value==='gunLine')
    assert.equal(await page.innerText('h2'),'Seminary Ridge')
    assert.match(await page.innerText('#story'),/Nine Confederate guns/)
    if(process.argv.includes('--capture'))await page.locator('section').screenshot({path:'artifacts/gettysburg/gunline-phone.jpg'})
    await page.selectOption('#moment','featured')
    assert.equal(await page.locator('#focus option[value=gunLine]').count(),0)
    assert.equal(await page.inputValue('#focus'),'ridge')
    assert.equal(await page.locator('#focus option[value=westernBattery]').count(),0)
    assert.equal(await page.evaluate(async()=>!!(await import('./scenery.js')).field.getObjectByName('Seminary Ridge battery')),false)
    assert.equal(await page.evaluate(async()=>!!(await import('./scenery.js')).field.getObjectByName('Cemetery Ridge horse team')),false)
    assert.equal(await page.locator('#focus option[value=team]').count(),0)
    assert(await page.evaluate(async()=>{
      const {field}=await import('./scenery.js')
      return !field.getObjectByName('Carriage dust') && !field.getObjectByName('Recoil soil')
    }))
    assert.deepEqual(errors,[])
    console.log('Western gun positions, recoil, smoke, delayed sound, rewind, shared time and scene cleanup passed')
  }finally{
    await Promise.all(browser.contexts().map(context=>context.close()))
    await Promise.race([browser.close(),new Promise((resolve,reject)=>setTimeout(()=>{
      if(browser.isConnected())reject(Error('Chrome did not disconnect'))
      else resolve()
    },10000))])
  }
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
