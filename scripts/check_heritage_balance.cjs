const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict')
const dir='artifacts/heritage-balance'
fs.mkdirSync(dir,{recursive:true})
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 for(const id of process.argv.slice(2)){
 const p=await b.newPage({viewport:{width:850,height:550}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message.slice(0,100)))
 p.on('console',m=>{if(m.type()==='error'&&/shader/i.test(m.text()))errors.push(m.text().slice(0,100))})
 await p.route('**/*',async r=>{
 const path=new URL(r.request().url()).pathname
 if(/\/(inspect|earth-approach|imagery-balance)\.js$/.test(path)){
 let s=process.env.LIVE?await (await r.fetch()).text():fs.readFileSync('/tmp/unesco-home-quiet'+path,'utf8')
 if(path.endsWith('/inspect.js'))s+='\nwindow.ready=()=>earth.localTerrainReady() && earth.ground.userData.hasRegionalImagery;'
 if(path.endsWith('/earth-approach.js'))s=s.replace('  const approachUniforms =',`
 window.getGains=()=>[approachGain,regionalGain,focusGain].map(x=>x.value.toArray())
 window.restore=matchImagery
 window.reset=()=>[approachGain,regionalGain,focusGain].forEach(x=>x.value.setScalar(1))
 const approachUniforms =`)
 return r.fulfill({contentType:'text/javascript',body:s})}
 return r.continue()})
 await p.goto('https://astrarium.castalia.institute/unesco/?site='+id,{waitUntil:'commit'})
 await p.waitForFunction(()=>window.ready?.(),null,{timeout:60000})
 if(await p.locator('#street-panel').isVisible())await p.locator('#street-close').click()
 await p.waitForTimeout(1100)
 if(await p.locator('#street-panel').isVisible())await p.locator('#street-close').click()
 await p.waitForTimeout(400)
 const gains=await p.evaluate(()=>window.getGains())
 console.log(id,gains.map(x=>x.map(v=>v.toFixed(3)).join('/')).join(' '))
 assert.ok(gains.flat().every(v=>v>=.625&&v<=1.6))
 await p.screenshot({path:dir+'/'+id+'.jpg'})
 assert.deepEqual(errors,[])
 if(id===process.argv[2])await p.evaluate(async()=>{
 const {balanceLayers}=await import('/unesco/nautilus/inspect/imagery-balance.js?v=1')
 const image=(value,w=128)=>{const c=document.createElement('canvas');c.width=c.height=w;const ctx=c.getContext('2d');ctx.fillStyle='rgb('+value+')';ctx.fillRect(0,0,w,w);return c}
 const a=image('100 120 140'),b=image('120 140 160'),c=image('90 110 130')
 const layer=image=>({image,rect:{x:.1,y:.1,z:.5,w:.5},uniform:{value:{set(...args){this.g=args}}}})
 const layers=[layer(b),layer(c),layer(image('0 0 0')),layer(null)]
 balanceLayers(a,layers)
 const linear=x=>((x/255+.055)/1.055)**2.4
 for(let i=0;i<3;i++){
 const expected=linear(100+20*i)
 if(Math.abs(linear(120+20*i)*layers[0].uniform.value.g[i]-expected)>.003||
 Math.abs(linear(90+20*i)*layers[1].uniform.value.g[i]-expected)>.003||
 layers[2].uniform.value.g[i]!==1||layers[3].uniform.value.g[i]!==1)throw Error('Unexpected matched exposure')
 }
 })
 await p.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,300));process.exitCode=1})
