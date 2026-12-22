import assert from 'node:assert/strict'
import {bankRoots,soilSection,sectionHeight,sectionGrade} from '../parent-pwa/battles/earthworks.js'

const geometry=soilSection().geometry
const {position,normal}=geometry.attributes
const edges=new Map()
const points=Array.from({length:position.count},(_,i)=>{
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
  if(normal.getY(i)>.01)assert(Math.abs(y-sectionHeight(x,z))<1e-6)
  return [x,y,z].join(',')
})
// The cut duplicates vertices at sharp edges. Match by position to verify
// that every edge is met by exactly one oppositely wound triangle.
for(let i=0;i<geometry.index.count;i+=3){
  for(let j=0;j<3;j++){
    const a=points[geometry.index.getX(i+j)],b=points[geometry.index.getX(i+(j+1)%3)]
    assert.notEqual(a,b)
    const key=a<b?a+'|'+b:b+'|'+a
    if(!edges.has(key))edges.set(key,[])
    edges.get(key).push(a<b?1:-1)
  }
}
for(const [key,pair] of edges)assert.deepEqual(pair.sort(),[-1,1],key)
assert(sectionHeight(0,.45)<sectionGrade(0,.45))
assert(sectionHeight(0,-1.24)>sectionGrade(0,-1.24))
console.log(edges.size,'matched edges, soil profile and grade passed')

const roots=bankRoots(sectionHeight,true)
const p=roots.geometry.attributes.position
assert(p.count>1000 && roots.geometry.attributes.normal.array.every(Number.isFinite))
for(let i=0;i<p.count;i++){
  assert(Math.abs(p.getX(i))<1.4 && Math.abs(p.getZ(i))<2.2)
}
console.log(p.count,'root vertices within the cut faces')
