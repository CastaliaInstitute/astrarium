const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const code=fs.readFileSync(process.argv[2]+'/earth-elevation.js','utf8').replace(/^import .*$/m,'').replaceAll('export ','')
async function test(child,parent){
 const seen=[]
 const ctx=vm.createContext({AbortSignal,
  landscapeImage:async url=>{const z=Number(url.split('/').at(-3));seen.push(z);return z===14?child:parent},
  createImageBitmap:async data=>({data,width:2,height:1,close(){}}),
  OffscreenCanvas:class{getContext(){let bitmap;return {drawImage(b){bitmap=b},getImageData(){return bitmap}}}}
 })
 vm.runInContext(code,ctx)
 const sample=await ctx.elevationSampler(0.001,0.001,0.02,0.01)
 return [sample(.002,.003),sample(.018,.003),seen]
}
;(async()=>{
 const valid=[126,112,128,255],fine=[130,12,0,255],missing=[0,0,0,255],clear=[128,0,0,0]
 assert.deepEqual(await test([...valid,...fine],null),[-399.5,524,[14]])
 for(const pixel of [missing,clear]){
  assert.deepEqual(await test([...valid,...pixel],[...fine,...fine]),[-399.5,524,[14,13]])
  assert.deepEqual(await test([...valid,...pixel],[...missing,...missing]),[-399.5,null,[14,13,12,11,10,9]])
 }
 console.log('Valid, below sea level, zero, transparent, parent and missing samples checked')
})()
