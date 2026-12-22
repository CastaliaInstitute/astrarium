const assert=require('node:assert/strict')
const {chromium}=require('playwright')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({reducedMotion:'reduce'})
    page.setDefaultTimeout(240000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const base=process.argv.find(v=>v.startsWith('http'))||'http://127.0.0.1:8764/battles/'
    const seen=new Set()
    for(const [place,focus] of [['cemetery-ridge','person'],['town-square','residents']]){
      await page.goto(base+'?place='+place+'&day=3')
      await page.selectOption('#focus',focus)
      const stats=await page.evaluate(async()=>{
        const {field,animateFigures,updateDetail}=await import('./scenery.js')
        const T=await import('../vendor/three.module.js')
        const meshes=field.children.filter(m=>/^(face|beard(?:side|moustache)?)\dNear$/.test(m.name))
        const scalps=field.children.filter(m=>/^scalp\dNear$/.test(m.name))
        const cuts=new Set(meshes.filter(m=>m.name.startsWith('beard')).map(m=>m.name.slice(0,-5)))
        const types=new Set()
        const eye=new T.Vector3(),matrix=new T.Matrix4()
        const globe=field.getObjectByName('globe'),lids=field.getObjectByName('eyelid')
        if(!globe || globe.count!==lids.count)throw Error('Unpaired eye and eyelid')
        const socket=new T.Matrix4(),relative=new T.Matrix4()
        let pairs=0,changes=0,attached=0,minLook=Infinity,maxLook=-Infinity
        function frame(t){
          animateFigures(t)
          for(let i=0;i<globe.count;i++){
            lids.getMatrixAt(i,socket)
            globe.getMatrixAt(i,relative)
            const m=relative.premultiply(socket.invert()).elements
            if(Math.hypot(m[12],m[13],m[14]-.076)>.00003)throw Error('Eye moved out of socket')
            for(let j=0;j<3;j++){
              const d=Math.hypot(m[j],m[j+4],m[j+8])
              if(Math.abs(d-[.031,.029,.033][j])>.00001)throw Error('Eye changed shape')
            }
            const {lidFrame:rim,lidAcross:across}=globe.geometry.attributes
            if(Math.hypot(across.getX(i)-m[0]/.031,across.getY(i)-m[4]/.031,
              across.getZ(i)-m[8]/.031)>.0001)throw Error('Lid corners shifted with gaze')
            const weights=lids.morphTexture.image.data
            const close=.5*weights[i*3+1]+weights[i*3+2]
            if(Math.hypot(rim.getX(i)-m[1]/.029,rim.getY(i)-m[5]/.029,
              rim.getZ(i)-m[9]/.029,rim.getW(i)-close)>.0001)throw Error('Detached eyelid shadow')
            if(!i){
              minLook=Math.min(minLook,m[8])
              maxLook=Math.max(maxLook,m[8])
            }
          }
          const origin=field.children.find(m=>/^face\dFar$/.test(m.name))
          const far={position:new T.Vector3(0,9000,0)}
          updateDetail(far)
          if(meshes.some(m=>m.count!==0)) throw Error('Near faces survived far view')
          origin.getMatrixAt(0,matrix)
          eye.setFromMatrixPosition(matrix)
          eye.x+=3*Math.sin(t)
          updateDetail({position:field.localToWorld(eye)})
          const heads=new Map(),hair=new Map()
          for(const m of meshes){
            if(!m.count) continue
            const {data,width}=m.morphTexture.image
            if(width!==6)throw Error('Missing identity weights')
            const target=m.name.startsWith('face')?heads:hair
            if(target===heads) types.add(m.name)
            for(let i=0;i<m.count;i++){
              m.getMatrixAt(i,matrix)
              const weights=Array.from(data.slice(width*i,width*(i+1)))
              if(weights[0]!==1 || weights.some(v=>!Number.isFinite(v)||Math.abs(v)>1)) throw Error('Invalid morph')
              target.set(matrix.elements.join(','),weights.join(','))
            }
          }
          for(const [pose,weights] of hair){
            if(heads.get(pose)!==weights) throw Error('Detached beard')
            pairs++
          }
          for(const cap of scalps)for(let j=0;j<cap.count;j++){
            cap.getMatrixAt(j,matrix)
            if(!heads.has(matrix.elements.join(',')))throw Error('Detached hair')
            attached++
          }
          return [...heads.values()].join('|')
        }
        // Include portraits outside the opening camera footprint.
        updateDetail({position:new T.Vector3(0,9000,0)})
        const centers=[]
        for(const m of field.children.filter(m=>/^face\dFar$/.test(m.name))){
          if(!m.count)continue
          m.getMatrixAt(0,matrix)
          centers.push(field.localToWorld(new T.Vector3().setFromMatrixPosition(matrix)))
        }
        for(const position of centers){
          updateDetail({position})
          for(const m of meshes)if(m.count && m.name.startsWith('face')) types.add(m.name)
        }
        const start=frame(0)
        for(let i=1;i<=48;i++) if(frame(i/4)!==start) changes++
        if(!(maxLook-minLook>.0005))throw Error('Gaze stayed fixed')
        return {eyes:globe.count,cuts:[...cuts],types:[...types],pairs,changes,attached,rewind:start===frame(0)}
      })
      console.log(place,stats)
      if(place==='cemetery-ridge')assert.equal(stats.cuts.length,3)
      stats.types.forEach(t=>seen.add(t))
      assert(stats.rewind && stats.changes===48 && stats.pairs>0 && stats.attached>0)
    }
    assert.equal(seen.size,9)
    assert.deepEqual(errors,[])
  }finally{await browser.close()}
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
