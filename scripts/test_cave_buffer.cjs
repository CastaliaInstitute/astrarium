const fs=require('node:fs'),assert=require('node:assert/strict'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process')
const dir='/tmp/unesco-home-quiet/unesco/nautilus/inspect/'
const read=(f,old)=> (old?execFileSync('git',['-C',dir,'show','ef10e645:unesco/nautilus/inspect/'+f],{encoding:'utf8'}):fs.readFileSync(dir+f,'utf8')).toString().replace(/^import .*$/gm,'').replaceAll('export function','function')
const {normals,caveBuffer}=new Function(read('cave-build.js')+';return {normals,caveBuffer}')()
function digest(c){
 const h=crypto.createHash('sha256')
 c.scene.traverse(m=>{
  if(!m.isMesh)return
  for(const a of [...Object.values(m.geometry.attributes),m.geometry.index,m.instanceMatrix,m.instanceColor])if(a)h.update(a.array)
  if(m.material.map?.image?.data)h.update(m.material.map.image.data)
 })
 return h.digest('hex')
}
;(async()=>{
 const T=await import('/tmp/cc-three.mjs')
 const modules={}
 let frames=0,freed=0,builds=0
 global.requestAnimationFrame=cb=>{frames++;setImmediate(cb)}
 const buf=caveBuffer(modules,null,()=>freed++)
 for(const [id,name] of [['150','Mammoth'],['721','Carlsbad']]){
   const load=old=>{
     const m=new Function('THREE','createNautilusEscort','document','normals',read('mammoth.js',old)+';return {createMammoth,limestone}')(T,()=>{}, {getElementById:()=>null},normals)
     if(name==='Mammoth')return m
     return new Function('T','createNautilusEscort','document','normals','limestone',read('carlsbad.js',old)+';return {createCarlsbad}')(T,()=>{},{getElementById:()=>null},normals,m.limestone)
   }
   const old=load(true)
   const start=performance.now()
   const prior=old['create'+name]()
   const ms=performance.now()-start
   const expected=digest(prior)
   const m=load(false)
   modules[id]=async()=>{builds++;return m}
   const now=frames
   const pending=buf.prepare(id)
   assert(buf.waiting())
   assert.equal(pending,buf.prepare(id))
   const warmed=await pending
   assert(!buf.waiting())
   assert(frames-now>1)
   const value=await buf.take(id,()=>true)
   assert.equal(value,warmed)
   if(digest(value)!==expected){
     const flat=s=>{const ms=[];s.traverse(m=>ms.push(m));return ms};for(const [i,m] of flat(value.scene).entries())if(m.isMesh){
        for(const [k,a] of Object.entries({...m.geometry.attributes,index:m.geometry.index,instanceMatrix:m.instanceMatrix}))if(a){
          const o=flat(prior.scene)[i],b=(o.geometry.attributes[k]||o.geometry[k]||o[k]).array
          let max=0,count=0
          for(let j=0;j<b.length;j++)if(b[j]!==a.array[j]){count++;max=Math.max(max,Math.abs(b[j]-a.array[j]))}
          if(count)console.log(i,k,count,max)
        }
     }
   }
   assert.equal(digest(value),expected)
   console.log(name,'previous synchronous ms',Math.round(ms),'yielded',frames-now,'times, reused byte-identical geometry',expected.slice(0,16))
 }
 assert.equal(builds,2)
 const stale=buf.prepare('721')
 await new Promise(setImmediate)
 const current=buf.prepare('150')
 assert.equal(await stale,undefined)
 assert(await current)
 buf.discard()
 assert.equal(freed,1)
 assert(!buf.waiting())
 console.log('Supersession and discard passed')
})().catch(e=>{console.error(e);process.exit(1)})
