import assert from 'node:assert/strict'
import {buildLeister} from '../parent-pwa/battles/leister.js'
import {paling} from '../parent-pwa/battles/surfaces.js'

const courses=new Map(),counts={}
buildLeister((shape,tint,x,y,z,w,h,d,angle)=>{
  counts[shape]=(counts[shape]||0)+1
  if(shape!=='shingle')return
  const key=[y,z,angle].join(',')
  if(!courses.has(key))courses.set(key,[])
  courses.get(key).push({left:x-w/2,right:x+w/2,porch:Math.abs(angle)<.5})
},()=>175)
assert.equal(courses.size,57)
assert.equal(counts.pane,8)
assert.equal(counts.clapboard,92)
assert.equal(counts.paling+counts.roundPaling,75)
let previous,index=0
for(const row of courses.values()){
  const half=(24+10/12+(row[0].porch?.73:1.04))*.3048/2
  const gap=.009*.3048
  assert(Math.abs(row[0].left+half-gap/2)<1e-6)
  assert(Math.abs(row.at(-1).right-half+gap/2)<1e-6)
  for(let i=1;i<row.length;i++)assert(Math.abs(row[i].left-row[i-1].right-gap)<1e-6)
  const course=index++%21
  assert.equal(row.length,42+course%2)
  if(course>0)
    assert(Math.abs(row[0].right-previous[0].right)>.08)
  previous=row
}
for(const shaped of [false,true]){
  const g=paling(shaped)
  g.computeBoundingBox()
  assert(g.attributes.normal.array.every(Number.isFinite))
  assert.deepEqual(g.boundingBox.min.toArray(),[-.5,-.5,-.5])
  assert.deepEqual(g.boundingBox.max.toArray(),[.5,.5,.5])
}
console.log('Roof spans, joint spacing, windows and picket profiles passed',counts.shingle)
