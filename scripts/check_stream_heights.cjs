const fs=require('node:fs'),assert=require('node:assert/strict')
const {chromium}=require('playwright')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage()
 const base='https://astrarium.castalia.institute'
 await p.route(base+'/unesco/check-heights',r=>r.fulfill({contentType:'text/html',body:'<html></html>'}))
 await p.route('**/lcars/saucer-stream-terrain.js*', async r=>{
 const src=process.env.LIVE?await (await r.fetch()).text():fs.readFileSync('/tmp/unesco-home-quiet/lcars/saucer-stream-terrain.js','utf8')
 await r.fulfill({contentType:'text/javascript',body:src.replace('const height = fallback?.','if(!window.fixture)window.voids=(window.voids||0)+1;const height = fallback?.').replace('async function imageAt(url) {','async function imageAt(url) { if(window.fixture)return window.fixture(url);').replace('return { rebase, update,','return { cache, address, request, get pending(){return pending}, rebase, update,')+'\nexport {demSampler};'})
 })
 await p.goto(base+'/unesco/check-heights')
 const result=await p.evaluate(async()=>{
 const THREE=await import('/lcars/vendor/three.module.js')
 const {createStreamTerrain,demSampler}=await import('/lcars/saucer-stream-terrain.js?v=void-1')
 const scene=new THREE.Scene(),v=new THREE.Vector4()
 const create=()=>createStreamTerrain(scene,v,v,{requireImagery:true,unlitImagery:true,reuseElevationGrid:true})
 const raw=demSampler([128,100,0,255,0,0,0,255,128,200,0,255,128,0,0,0],2,()=>300)
 const f=create()
 const pixel=(value,alpha=255)=>[Math.floor((value+32768)/256),(value+32768)%256,0,alpha]
 const seen=[]
 window.fixture=async url=>{
  const c=document.createElement('canvas');c.width=c.height=2
  const ctx=c.getContext('2d'),data=ctx.createImageData(2,2)
  let pixels=[pixel(500),pixel(500),pixel(500),pixel(500)]
  if(url.includes('terrarium/')){
    const z=Number(url.split('/').at(-3));seen.push(z)
    if(z===8)pixels=[pixel(-32768),pixel(410),pixel(410),pixel(410)]
    if(z===9)pixels=[pixel(-350),pixel(400,0),pixel(-32768),pixel(300)]
  }
  data.data.set(pixels.flat());ctx.putImageData(data,0,0)
  return createImageBitmap(c)
 }
 async function tile(f,z,x,y){
  const t=f.address(z,x,y);f.request(t,performance.now())
  while(f.pending)await new Promise(resolve=>setTimeout(resolve,5))
  if(!t.mesh||!t.photo)throw Error('Tile unavailable '+t.key)
  return t
 }
 const root=await tile(f,8,101,100)
 const child=await tile(f,9,202,200)
 const fallback=[root.height[0],root.height.at(-1),child.height[0],child.height.at(-1),Math.min(...child.height),Math.max(...child.height)]
 delete window.fixture
 const real=create()
 const u=44.0094/360+.5,vv=.5-Math.asinh(Math.tan(36.1912*Math.PI/180))/(2*Math.PI)
 let total=0,lo=Infinity,hi=-Infinity,voids=0
 for(let z=8;z<=14;z++){
  const x=Math.floor(u*2**z),y=Math.floor(vv*2**z)
  const t=await tile(real,z,x,y)
  if(z===14){
   for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
    const col=x+dx,row=y+dy
    for(let level=8;level<14;level++)await tile(real,level,col>>(14-level),row>>(14-level))
    const sample=await tile(real,14,col,row)
    for(const h of sample.height){lo=Math.min(lo,h);hi=Math.max(hi,h);total++}
   }
  }
 }
 voids=window.voids||0;return {voids,mix:raw(.5,.5),seen,fallback,lo,hi,total}
 })
 console.log(result)
 assert.equal(result.mix,225)
 assert.deepEqual(result.seen,[8,7,9])
 assert.deepEqual(result.fallback.slice(0,5),[500,410,-350,300,-350])
 assert.ok(result.fallback[5]<=500)
 assert.ok(result.lo>200&&result.hi<700&&result.total===9801)
 }finally{await b.close()}
})().catch(e=>{console.error(e.message.slice(0,400));process.exitCode=1})
