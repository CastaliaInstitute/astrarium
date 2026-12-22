const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs')
const root='/tmp/unesco-home-quiet'
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage({viewport:{width:640,height:390}})
 const errors=[]
 if(process.env.NO_SCHEDULER)await p.addInitScript(()=>Object.defineProperty(window,'scheduler',{value:null}))
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('**/*',async r=>{
  const path=new URL(r.request().url()).pathname
  if(!path.endsWith('/inspect.js')&&!path.endsWith('/earth-approach.js')&&!path.endsWith('/earth-elevation.js')&&!path.endsWith('/earth-imagery.js'))return r.continue()
  let code=process.env.LIVE?await(await r.fetch()).text():fs.readFileSync(root+path,'utf8')
  if(path.endsWith('/earth-approach.js')){
    code='window.slices=[];\n'+code
    code=code.replace('let step;\n    do { step = iterator.next();','let step; const startSync=performance.now();\n    do { step = iterator.next();').replace('while (!step.done);','while (!step.done); window.slices.push(performance.now()-startSync);')
    code=code.replace('const deadline = performance.now() + 3;', 'const sliceStart=performance.now(),deadline=sliceStart+3;').replace('if (step.done) return step.value;', 'if(step.done){window.slices.push(performance.now()-sliceStart);return step.value;}').replace('} while (performance.now() < deadline);','} while (performance.now() < deadline);window.slices.push(performance.now()-sliceStart);')
  }else if(path.endsWith('/inspect.js')){
    code=code.replace('bufferStop(next);','/* isolate the direct visit */')+`
    window.partialFrames=0;
    function monitor(){
      if(earth.ground.visible && !earth.ground.userData.hasElevation)window.partialFrames++;
      requestAnimationFrame(monitor);
    }
    monitor();
    window.gridHash=()=>{
      let hash=0
      for(const field of ['position','normal','uv']){
        const array=earth.ground.geometry.attributes[field].array
        for(const v of new Uint32Array(array.buffer))hash=(Math.imul(hash,31)+v)|0
      }
      return hash
    }
    window.gridState=()=>earth.localTerrainReady()&&earth.ground.userData.hasElevation&&earth.ground.material.map&&{
      segments:earth.ground.geometry.parameters.widthSegments,
      datum:earth.ground.geometry.userData.zeroMetres,
      regional:earth.ground.userData.hasRegionalElevation,
      blocks:earth.ground.children.map(n=>n.name),id:stopList.value}
    window.redirectVisit=async()=>{stopMotion();const interrupted=selectStop('308',undefined,false);await selectStop('87',undefined,false);await interrupted}
    `
  }
  await r.fulfill({body:code,contentType:'text/javascript'})
 })
 await p.goto('https://astrarium.castalia.institute/unesco/?site=1496&model=taliesin-usgs-terrain-1m.glb',{waitUntil:'commit'})
 const ready=async()=>await(await p.waitForFunction(()=>window.gridState?.(),null,{timeout:65000})).jsonValue()
 const state=await ready()
 assert(state.regional&&state.segments===1024&&Math.abs(state.datum-237.70671)<.01)
 const hash=await p.evaluate(()=>window.gridHash())
 console.log('Geometry fingerprint',hash)
 const slices=await p.evaluate(()=>window.slices.slice().sort((a,b)=>a-b))
 console.log(state,slices.length,'slices, p95',slices[Math.floor(.95*slices.length)],'max',slices.at(-1))
 if(!process.env.BASELINE){
   assert.equal(hash,-391700069,'Taliesin mesh changed')
   assert(slices.length>10&&slices[Math.floor(.95*slices.length)]<12)
   await p.evaluate(()=>window.redirectVisit())
   const rerouted=await ready()
   assert(rerouted.id==='87'&&rerouted.blocks.includes('Karnak Great Hypostyle Hall'))
   console.log('Cancelled grid discarded',rerouted)
 }
 assert.equal(await p.evaluate(()=>window.partialFrames),0)
 assert.deepEqual(errors,[])
 }finally{await Promise.race([b.close(),new Promise(resolve=>b.once('disconnected',resolve))])}
})().then(()=>process.exit(0)).catch(e=>{console.error(e.message.slice(0,400));process.exit(1)})
