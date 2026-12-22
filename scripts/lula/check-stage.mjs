import {readFileSync,statSync} from 'node:fs'
import assert from 'node:assert/strict'
const root='player/projectorlauncher/build/episodeAssets/lula/'
const score=JSON.parse(readFileSync(root+'score.json'))
function floats(file){
 const bytes=readFileSync(root+'stage/'+file+'.bin')
 const f=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4)
 assert(f.every(Number.isFinite),file+' has invalid numbers')
 return f
}
const mesh=floats('mesh')
const [shapes,textures,vertices,indices,puppets]=mesh
assert(puppets>0 && puppets<=textures)
const base=5+shapes+11*vertices
assert.equal(base+indices,mesh.length)
assert.equal(mesh.slice(5,5+shapes).reduce((a,b)=>a+b),indices)
for(const n of mesh.slice(5,5+shapes))assert(n>0 && n%3===0)
for(const index of new Uint32Array(mesh.buffer,mesh.byteOffset+base*4,indices))assert(index<vertices)
for(let i=0;i<mesh[1];i++)assert(statSync(root+'stage/t'+i+'.png').size>0)
const targets=new Set()
for(const [i,scene] of score.entries()){
 const data=floats('cue'+i)
 const [frames,objects]=data
 assert.equal(frames,1+Math.ceil(scene.seconds*4))
 assert(objects>0)
 let p=6+frames*8
 for(let j=0;j<objects;j++){
   const g=data[p],t=data[p+1],n=data[p+2]
   assert(g>=0&&g<mesh[0] && t>=0 && t<=mesh[1])
   assert(n===1||n===frames)
   targets.add(data[p+3])
   p+=4+16*n
 }
 assert.equal(p,data.length)
}
assert.deepEqual([...targets].sort(),[0,1,2,3,4,5,6,7,8,9])
console.log('Validated',score.length,'cues,',mesh[0],'meshes and',mesh[1],'puppet and scenery textures')
