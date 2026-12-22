const {chromium}=require(require.resolve('playwright',{paths:[process.cwd()]})),fs=require('fs')
;(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{const root='/tmp/unesco-home-quiet'
fs.mkdirSync('artifacts/heritage-chankillo',{recursive:true});for(const id of [1624]){
 const p=await b.newPage({viewport:{width:960,height:600}})
 const errors=[],tiles={}
 p.on('pageerror',e=>errors.push(e.name))
 p.on('console',m=>{if(m.type()==='error'&&m.text().includes('Shader'))errors.push(m.text().slice(0,350))})
 p.on('response',r=>{const a=r.url().match(/World_Imagery\/MapServer\/tile\/(\d+)\//);if(a)tiles[a[1]]=(tiles[a[1]]||0)+1})
 await p.route('**/*',async r=>{
 const path=new URL(r.request().url()).pathname
 if(path.endsWith('/inspect.js')){
 let s=process.env.LIVE?await (await r.fetch()).text():fs.readFileSync(root+path,'utf8')
 return r.fulfill({contentType:'text/javascript',body:s+'\nwindow.testEarth=earth;window.inspectMesh=()=>asset;'})
 }
 if(!process.env.LIVE){
 if(path==='/unesco/')return r.fulfill({path:root+'/unesco/index.html'})
 if(path.endsWith('/earth-approach.js')||path.endsWith('/earth-imagery.js')||path.includes('/surfaces/')&&fs.existsSync(root+path))return r.fulfill({path:root+path})
 }
 return r.continue()})
 await p.goto('https://astrarium.castalia.institute/unesco/?site='+id,{waitUntil:'commit'})
 await p.waitForFunction(()=>window.testEarth?.ground.userData.hasElevation && window.testEarth.localTerrainReady(),null,{timeout:80000})
 const check=await p.evaluate(()=>{
    const m=window.inspectMesh(),g=window.testEarth
    if(!g.ground.userData.hasRegionalElevation)throw Error('No crest')
    m.updateMatrixWorld(true)
    const tests=Array.from({length:13},()=>[Infinity,-Infinity,-Infinity,0])
    m.traverse(o=>{
      if(!o.isMesh)return
      const pos=o.geometry.attributes.position,v=o.position.clone()
      for(let i=0;i<pos.count;i++){
        v.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld)
        const tower=Math.round((v.z/m.scale.x+95.39)/15.8)
        const t=tests[tower]
        if(!t)throw Error('Outside ridge')
        const dy=(v.y-g.inspectionGroundHeight(v.x,v.z))/m.scale.x
        if(v.y/m.scale.x+g.ground.geometry.userData.zeroMetres<190)throw Error('Invalid elevation')
        if(dy<0)t[3]++
        t[0]=Math.min(t[0],dy);t[1]=Math.max(t[1],dy);t[2]=Math.max(t[2],v.y/m.scale.x)
      }
    })
    return tests.map(t=>t.map(n=>+n.toFixed(2)))
 })
 console.log('vertical extents relative to ground',check)
 if(!check.every(([low,high])=>low<0&&high>1&&high<6.15))throw Error('Detached or buried tower')
 const data=await p.evaluate(()=>{const u=testEarth.ground.userData;return [u.imagery,u.hasRegionalImagery,u.focusLevel,document.querySelector('#models').value]})
 if(await p.locator('#street-panel').isVisible())await p.locator('#street-close').click()
 for(const n of [1,2,3,4,5]){await p.waitForTimeout(3100);await p.screenshot({path:'artifacts/heritage-chankillo/towers-'+id+'-'+n+'.jpg'})}
 console.log(id,data,tiles,errors)
 if(errors.length||!data[1]||data[3]!=='chankillo-1624.glb')throw Error('Missing site model or imagery')
 await p.close()
}
}finally{await b.close()}})().catch(e=>{console.error(e.name,e.message.slice(0,100));process.exitCode=1})
