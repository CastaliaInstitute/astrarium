import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from '../parent-pwa/vendor/three.module.js'
import {lowerSlopeRoutes,summitBed,summit} from '../parent-pwa/battles/summit.js'
import {backgroundScene} from '../parent-pwa/battles/distance.js'
import {project,width,depth} from '../parent-pwa/battles/survey.js'
const dem=readFileSync(new URL('../parent-pwa/battles/elevation.u16',import.meta.url))
const anchor=project(summit.lat,summit.lon)
function ground(x,z){
  const u=((anchor.x+x)/width+.5)*768,v=((anchor.z+z)/depth+.5)*768
  const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j
  const sample=k=>dem.readUInt16LE(2*(769*j+i+k))*.1
  return a+b<=1?sample(0)*(1-a-b)+sample(1)*a+sample(769)*b:
    sample(770)*(a+b-1)+sample(769)*(1-a)+sample(1)*(1-b)
}
const paths=lowerSlopeRoutes()
const {rocks}=summitBed(()=>{},ground)
for(const path of paths){
  for(let i=0;i<=120;i++){
    const x=path.x+i*path.dx/120,z=path.z+i*path.dz/120
    assert(x<=-48 && Math.hypot(x,z)<88)
    for(const [a,b,w,d] of rocks)assert(((x-a)/w)**2+((z-b)/d)**2>1)
  }
}
for(const [day,id] of [[1,'featured'],[2,'morning'],[2,'evening'],[3,'featured']]){
  const field=new T.Group()
  backgroundScene(7,field,ground,day,{id})
  assert(!field.getObjectByName('Distant figures'))
}
const group=new T.Group(),scene=backgroundScene(7,group,ground,2,{id:'featured'})
const crowd=group.getObjectByName('Distant figures')
assert.equal(crowd.count,108)
const {leftPose,rightPose,posture,bearing,gesture}=crowd.geometry.attributes
const stamp=()=>[crowd.instanceMatrix,leftPose,rightPose,posture,bearing,gesture].map(a=>a.array.slice())
const start=stamp(),contacts=new Map()
let spacing=Infinity,peak=0,slide=0,climbing=0,strides=0
for(let frame=0;frame<=288;frame++){
  scene.animate(frame/24)
  const m=crowd.instanceMatrix.array
  for(let i=0;i<crowd.count;i++){
    const k=16*i,x=m[k+12],y=m[k+13],z=m[k+14],scale=m[k+5]
    for(let j=0;j<k;j+=16)spacing=Math.min(spacing,Math.hypot(m[j+12]-x,m[j+14]-z))
    let lowest=Infinity
    for(const [side,p] of [leftPose,rightPose].entries()){
      const a=p.getX(i),b=a+p.getY(i),f=-.405*Math.sin(a)-.395*Math.sin(b),s=side?.1:-.1
      const u=x+f*m[k+8]+s*m[k],v=z+f*m[k+10]+s*m[k+2]
      const lift=y+scale*(.8-.405*Math.cos(a)-.395*Math.cos(b))-ground(u,v)
      lowest=Math.min(lowest,lift)
      const key=2*i+side
      if(Math.abs(lift)<.00002){
        const prev=contacts.get(key)
        if(prev)slide=Math.max(slide,Math.hypot(u-prev.u,v-prev.v))
        contacts.set(key,{u,v})
      }else contacts.delete(key)
    }
    peak=Math.max(peak,Math.abs(lowest))
    if(frame===288){
      assert(x-start[0][k+12]>2.5)
      if(ground(x,z)>ground(start[0][k+12],start[0][k+14]))climbing++
    }
  }
  if(frame)scene.footsteps((frame-1)/24,()=>strides++)
}
console.log({climbing,strides,spacing,peak,slide})
assert(climbing===108 && strides>1200 && spacing>1.2 && peak<.00002 && slide<.0002)
scene.animate(0)
assert.deepEqual(stamp(),start)
