const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const base=process.argv.find(arg=>arg.startsWith('http'))||'http://127.0.0.1:8764/battles/'
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:1080,height:810},reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    await page.goto(base)
    await page.locator('#dates').getByText('Jul 1').click()
    await page.selectOption('#focus','person')
    await page.click('#expand')
    await page.waitForFunction(()=>document.querySelector('canvas').clientHeight===innerHeight)
    const result=await page.evaluate(async()=>{
      const {field,animateFigures,updateDetail}=await import('./scenery.js')
      const T=await import('../vendor/three.module.js')
      const mesh=name=>field.getObjectByName(name)
      const m=new T.Matrix4(),n=new T.Matrix4(),point=new T.Vector3(),target=new T.Vector3()
      const rot=new T.Quaternion()
      const stats={}
      // Compare identical poses with and without the fine compression
      // shading. This catches missing varyings and a silent shader fallback.
      const renderer=new T.WebGLRenderer()
      renderer.setSize(256,256)
      const shot=new T.OrthographicCamera(-.20,.20,.20,-.20,.05,3)
      shot.position.set(.7,0,1)
      shot.lookAt(0,0,0)
      const stage=new T.Scene()
      const sun=new T.DirectionalLight(0xfff4e3,2)
      sun.position.set(1,2,1)
      stage.add(sun,new T.HemisphereLight(0xe3f0ff,0xfac9a7,1.4))
      for(const name of ['sleeve','walkingLeg']){
        const source=mesh(name),cloth=new T.InstancedMesh(source.geometry.clone(),source.material,1)
        cloth.frustumCulled=false
        cloth.setMatrixAt(0,new T.Matrix4())
        cloth.setColorAt(0,new T.Color(0x766854))
        stage.add(cloth)
        const flat=source.material.clone()
        flat.onBeforeCompile=shader=>{
          source.material.onBeforeCompile(shader)
          shader.fragmentShader=shader.fragmentShader.replace('#define FLEXIBLE_WOOL','')
        }
        const {bendRotation,shoulderRotation}=cloth.geometry.attributes
        shoulderRotation.setXYZW(0,0,0,0,1)
        const render=(angle,material)=>{
          bendRotation.setXYZW(0,-Math.sin(angle/2),0,0,Math.cos(angle/2))
          bendRotation.needsUpdate=true
          cloth.material=material
          renderer.render(stage,shot)
          const gl=renderer.getContext(),pixels=new Uint8Array(256*256*4)
          gl.readPixels(0,0,256,256,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
          return pixels
        }
        for(const angle of [0,1.14]){
          const a=render(angle,flat),b=render(angle,source.material)
          const changed=a.reduce((n,v,i)=>n+Number(Math.abs(v-b[i])>2),0)
          if(angle===0?changed!==0:changed<500)throw Error(name+' crease response '+angle+' '+changed)
        }
        stage.remove(cloth)
        cloth.geometry.dispose()
        flat.dispose()
        cloth.dispose()
      }
      renderer.dispose()
      const {equipmentModel}=await import('./scenery.js')
      const studio=equipmentModel('soldier')
      for(const rifle of [studio.getObjectByName('longArm'),mesh('longArm')]){
        const weights={morphTargetInfluences:[0,0,0,0]}
        if(!rifle?.count)throw Error('Missing shoulder model')
        for(let i=0;i<rifle.count;i++){
          rifle.getMorphAt(i,weights)
          const sum=weights.morphTargetInfluences.reduce((a,b)=>a+b,0)
          if(!(Math.abs(sum-1)<1e-6))throw Error('Unfitted sling '+i)
        }
      }
      const rifles=mesh('longArm')
      const fits=rifles.morphTexture.image.data.slice()
      const straps=mesh('capStrap'),pins=mesh('capButton')
      if(!straps.count || pins.count!==2*straps.count)throw Error('Missing cap hardware')
      for(const time of [0,2.5,7,12,0]){
        animateFigures(time)
        if(!fits.every((x,i)=>x===rifles.morphTexture.image.data[i]))throw Error('Sling fit changed with stride')
        for(let i=0;i<straps.count;i++){
          straps.getMatrixAt(i,m)
          m.invert()
          for(let side=0;side<=1;side++){
            pins.getMatrixAt(2*i+side,n)
            point.setFromMatrixPosition(n).applyMatrix4(m)
            target.fromBufferAttribute(straps.geometry.attributes.position,5*41+side*40)
            target.lerp(new T.Vector3().fromBufferAttribute(straps.geometry.attributes.position,6*41+side*40),.5)
            if(point.distanceTo(target)>.002)throw Error('Cap button detached at '+time)
          }
        }
      }
      const strip=mesh('placket'),buttons=mesh('coatButton'),coat=mesh('tunic')
      if(strip.count!==coat.count+mesh('shirt').count || buttons.count!==5*strip.count)throw Error('Incomplete coat fronts')
      const surface=new T.Mesh(strip.geometry,new T.MeshBasicMaterial({side:T.DoubleSide}))
      const probe=new T.Raycaster()
      probe.ray.direction.set(0,0,-1)
      let gap=0
      for(const time of [0,3,8,12,0]){
        animateFigures(time)
        for(let i=0;i<strip.count;i++){
          strip.getMatrixAt(i,m)
          if(i<coat.count)coat.getMatrixAt(i,n)
          else mesh('shirt').getMatrixAt(i-coat.count,n)
          if(!m.equals(n))throw Error('Placket moved off coat')
          m.invert()
          for(let j=0;j<5;j++){
            buttons.getMatrixAt(i*5+j,n)
            point.setFromMatrixPosition(n).applyMatrix4(m)
            probe.ray.origin.set(point.x,point.y,1)
            const hit=probe.intersectObject(surface,false)[0]
            if(!hit)throw Error('Button outside coat front')
            gap=Math.max(gap,Math.abs((point.z-hit.point.z)*.326-.001))
          }
        }
      }
      surface.material.dispose()
      if(gap>.0001)throw Error('Button offset '+gap)
      console.log(buttons.count,'buttons, maximum seating error',gap)
      const hand=mesh('rightHandNear')
      const fingerFrame=t=>{
        animateFigures(t)
        const camera={position:new T.Vector3()}
        mesh('sleeve').getMatrixAt(42,m)
        camera.position.setFromMatrixPosition(m).applyMatrix4(field.matrixWorld)
        updateDetail(camera)
        if(hand.morphTexture.image.width!==3 || !hand.count)throw Error('Missing finger animation')
        const data=hand.morphTexture.image.data
        if(t===3.17 && !Array.from({length:hand.count},(_,i)=>data[3*i+2]).includes(1))
          throw Error('Missing strap contact at full reach')
        return Array.from({length:hand.count},(_,i)=>data[3*i+1])
      }
      const relaxed=fingerFrame(0),reaching=fingerFrame(3.17)
      if(!relaxed.every(w=>w>.3 && w<1) || !reaching.includes(0))
        throw Error('Hand did not open during reach')
      if(fingerFrame(0).some((w,i)=>w!==relaxed[i]))throw Error('Finger rewind drift')
      const sleeve=mesh('sleeve').geometry.attributes.tailoring
      for(const key of ['sleeve','cuff','walkingLeg','tunic']){
        const g=mesh(key).geometry
        const data=g.attributes.tailoring
        if(!data.array.every(Number.isFinite))throw Error('Missing wear data '+key)
        if(!g.attributes.color || g.type==='SphereGeometry')throw Error('Wrong garment '+key)
        for(let i=0;i<data.count;i++){
          if(data.getX(i)!==sleeve.getX(key==='tunic'?2*i:i))throw Error('Wear mismatch '+key)
        }
      }
      const {position,normal,uv}=mesh('sleeve').geometry.attributes
      const crown=position.getY(position.count-1)
      let seam=0
      for(let i=0;i<position.count;i++){
        if(uv.getX(i)===0)seam=i
        if(uv.getX(i)===1){
          for(const attr of [position,normal]){
            const a=new T.Vector3().fromBufferAttribute(attr,seam)
            const b=new T.Vector3().fromBufferAttribute(attr,i)
            if(a.distanceTo(b)>1e-5)throw Error('Split sleeve seam')
          }
        }
        if(uv.getY(i)<uv.getY(position.count-1) && position.getY(i)>=crown)
          throw Error('Inverted shoulder crown')
      }
      const cuff=mesh('cuff').geometry
      cuff.computeBoundingBox()
      if(cuff.boundingBox.max.y>.05 || cuff.boundingBox.min.y<-.015)throw Error('Cuff size')
      for(const key of ['sleeve','walkingLeg']){
        const cloth=mesh(key),pose=cloth.geometry.attributes.bendRotation
        const first=pose.array.slice()
        const anchor=cloth.geometry.attributes.shoulderRotation
        const original=anchor.array.slice(),cap=new T.Quaternion()
        // Grips, open hands and planted feet are separate instance batches.
        // Match each joint once at frame zero, then lock its identity.
        const targets=[],matches=[]
        const hands=['rightHandFar','leftHandFar','grip']
        function compareJoint(i){
          if(!matches[i]){
            const match=targets.find(t=>!t.used && t.start.distanceTo(point)<.0001)
            if(!match)throw Error('No matching '+key+' joint '+i+' at '+point.toArray()+
              ' nearest '+Math.min(...targets.map(t=>t.start.distanceTo(point))))
            for(const t of targets)if(t.batch===match.batch && t.index===match.index)t.used=true
            matches[i]=match
          }
          const {batch,index,offset}=matches[i]
          batch.getMatrixAt(index,n)
          target.copy(offset).applyMatrix4(n)
        }
        let seamError=0
        let maxError=0,peak=0,peakTime=0,step=0
        for(let frame=0;frame<=144;frame++){
          const t=frame/12
          animateFigures(t)
          // Place all hands in one batch to preserve their actor order.
          updateDetail({position:new T.Vector3(0,9000,0)})
          if(!frame){
            for(const name of key==='sleeve'?hands:['sole']){
              const batch=mesh(name)
              for(let index=0;index<batch.count;index++){
                batch.getMatrixAt(index,n)
                const side=index%2?1:-1
                // Planted legs align to the boot center. Walking legs
                // have a lateral offset between ankle and shoe center.
                const offsets=name==='sole'?[new T.Vector3(0,.117,0),
                  new T.Vector3(-.0138*side,.117,0).applyAxisAngle(new T.Vector3(0,1,0),-.1*side)]:
                  [new T.Vector3()]
                for(const offset of offsets)targets.push({batch,index,offset,start:offset.clone().applyMatrix4(n)})
              }
            }
          }
          for(let i=0;i<cloth.count;i++){
            cloth.getMatrixAt(i,m)
            rot.fromBufferAttribute(pose,i)
            if(Math.abs(rot.length()-1)>.00001 || rot.w<0) throw Error('Invalid bend')
            if(i===42 && 2*Math.acos(rot.w)>peak){
              peak=2*Math.acos(rot.w)
              peakTime=t
            }
            // A sleeve's wrist is the origin of its corresponding hand mesh.
            if(key==='sleeve'){
              // The neck shares the chest transform. Compare an off-axis
              // seam sample in both frames to catch rotation as well as drift.
              const side=i%2?1:-1
              cap.fromBufferAttribute(anchor,i)
              field.children.find(c=>c.name==='neck' && c.isInstancedMesh).getMatrixAt(i>>1,n)
              target.set((.212*side-.027*side)/.96,1.396+.024-1.699,(.019-.006)/.97).applyMatrix4(n)
              point.set(-.027*side,.024,.019).applyQuaternion(cap)
              point.y+=.306
              point.applyMatrix4(m)
              seamError=Math.max(seamError,point.distanceTo(target))
              point.set(0,-.295,0).applyQuaternion(rot).applyMatrix4(m)
            }else{
              if(anchor.getW(i)!==1)throw Error('Shoulder correction reached trousers')
              point.set(0,-.395,0).applyQuaternion(rot).applyMatrix4(m)
            }
            compareJoint(i)
            maxError=Math.max(maxError,point.distanceTo(target))
            step++
          }
        }
        animateFigures(0)
        stats[key]={seamError,maxError,peak,peakTime,step,rewind:original.every((x,i)=>x===anchor.array[i]) && first.every((x,i)=>x===pose.array[i])}
      }
      return stats
    })
    console.log(result)
    for(const [key,stat] of Object.entries(result)){
      assert(stat.seamError<.0001 && stat.step===130*145 && stat.peak>.65 && stat.maxError<.0001 && stat.rewind)
      if(process.argv.includes('--capture')){
        await page.locator('#time').evaluate((e,t)=>{
          e.value=t
          e.dispatchEvent(new Event('input'))
        },stat.peakTime)
        await page.waitForTimeout(250)
        await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/'+key+'.jpg'),quality:94})
        if(key==='walkingLeg'){
          await page.mouse.move(500,340)
          await page.mouse.down()
          await page.mouse.move(690,316,{steps:5})
          await page.mouse.up()
          await page.mouse.wheel(0,670)
          await page.waitForTimeout(320)
          await page.screenshot({path:path.resolve(__dirname,'../artifacts/gettysburg/stride-side.jpg'),quality:94})
        }
      }
    }
    await page.click('#restore')
    await page.locator('#dates').getByText('Jul 2').click()
    await page.waitForFunction(async()=>{
      const {field}=await import('./scenery.js')
      const pants=field.getObjectByName('trouser')?.geometry
      return pants?.attributes.color && pants.attributes.tailoring.array.every(Number.isFinite)
    })
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>process.stderr.write(String(e.stack??e)+'\n',()=>process.exit(1)))
