import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from '../parent-pwa/vendor/three.module.js'
import {backgroundScene} from '../parent-pwa/battles/distance.js'
import {wallEast,railJunctions,angle,roadOffset} from '../parent-pwa/battles/parcels.js'
import {project,width,depth} from '../parent-pwa/battles/survey.js'
import {moments} from '../parent-pwa/battles/chronology.js'

const origin=project(angle.lat,angle.lon)
const dem=readFileSync(new URL('../parent-pwa/battles/elevation.u16',import.meta.url))
function ground(x,z){
  const u=((origin.x+z)/width+.5)*768,v=((origin.z-x)/depth+.5)*768
  const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j
  const sample=k=>dem.readUInt16LE(2*(769*j+i+k))*.1
  return a+b<=1?sample(0)*(1-a-b)+sample(1)*a+sample(769)*b:
    sample(770)*(a+b-1)+sample(769)*(1-a)+sample(1)*(1-b)
}
const scene=(moment,day=3)=>{
  const group=new T.Group()
  const background=backgroundScene(3,group,ground,day,moment)
  return {background,line:group.getObjectByName('Union line')}
}
assert.equal(scene(null,2).line,undefined)
let end
for(const moment of moments['2-3']){
  const {background,line}=scene(moment)
  const {leftPose,rightPose,posture,bearing,gesture}=line.geometry.attributes
  const stamp=()=>[line.instanceMatrix,leftPose,rightPose,posture,bearing,gesture].map(a=>a.array.slice())
  const first=stamp()
  if(moment.id==='crossing')assert.deepEqual(first,end)
  const point=new T.Vector3(),matrix=new T.Matrix4(),color=new T.Color()
  let drift=0,clearance=Infinity,spacing=Infinity,vertical=0,bend=0
  const planted=[],locations=[]
  for(let i=0;i<line.count;i++){
    line.getMatrixAt(i,matrix)
    line.getColorAt(i,color)
    assert(color.b>color.r && matrix.elements[10]<0)
    const x=matrix.elements[12],z=matrix.elements[14]
    assert(Math.abs(x)>20 && x<133)
    assert(railJunctions.every(n=>Math.abs(n-x)>.8))
    clearance=Math.min(clearance,z-wallEast(x))
    for(const [a,b] of locations)spacing=Math.min(spacing,Math.hypot(x-a,z-b))
    locations.push([x,z])
  }
  for(let f=0;f<=144;f++){
    background.animate(f/12)
    for(let i=0;i<line.count;i++){
      line.getMatrixAt(i,matrix)
      bend=Math.max(bend,Math.abs(matrix.elements[13]-first[0][16*i+13]))
      for(const [j,pose] of [leftPose,rightPose].entries()){
        const hip=pose.getX(i),shin=hip+pose.getY(i)
        point.set(j?.1:-.1,.92-.405*Math.cos(hip)-.395*Math.cos(shin),
          -.405*Math.sin(hip)-.395*Math.sin(shin)).applyMatrix4(matrix)
        vertical=Math.max(vertical,Math.abs(point.y-ground(point.x,point.z)-.12*matrix.elements[5]))
        const k=2*i+j
        if(f===0)planted[k]=point.clone()
        else drift=Math.max(drift,point.distanceTo(planted[k]))
      }
    }
  }
  if(moment.advance)end=stamp()
  background.animate(0)
  assert.deepEqual(stamp(),first)
  console.log(moment.id,{count:line.count,drift,vertical,spacing,clearance,bend})
  assert(line.count>110 && spacing>.72 && clearance>.9)
  assert(drift<.0001 && vertical<.0001)
  assert(bend>(moment.id==='midday'?.065:.03))
}

// Follow the surrounding ranks for the entire extended road sequence.
{
  const field=new T.Group()
  // Include nearby reports so the sightline and crouch overlap a flinch.
  const shots=[[98,141.76],[127,79.3],[153,41.7],[154,45.6]].map(([time,x])=>{
    const z=wallEast(x)-.5
    return {time,point:new T.Vector3(x,ground(x,z)+1.4,z)}
  })
  const bg=backgroundScene(3,field,ground,3,moments['2-3'].find(m=>m.id==='fences'),null,shots)
  const mesh=field.getObjectByName('Distant figures')
  assert.equal(mesh.count,432)
  const defenders=field.getObjectByName('Union line')
  const ranks=defenders.geometry.attributes
  const stance=()=>[defenders.instanceMatrix,ranks.bearing,ranks.posture,ranks.leftPose,ranks.rightPose].map(a=>a.array.slice())
  const start=stance(),anchors=[],turns=new Float32Array(defenders.count)
  let slide=0,turnStep=0,duck=0,late
  const matrices=mesh.instanceMatrix.array,initial=matrices.slice()
  const shadows=field.getObjectByName('Marching foot shadows')
  const {leftPose,rightPose}=mesh.geometry.attributes
  const matrix=new T.Matrix4(),foot=new T.Vector3()
  let ankleError=0,lowered=0
  let closest=Infinity,fence=Infinity,wall=Infinity,vertical=0,near,travel=Infinity
  for(let frame=0;frame<=640;frame++){
    bg.animate(frame/4)
    if(frame===588)late=stance()
    for(let i=0;i<defenders.count;i++){
      defenders.getMatrixAt(i,matrix)
      const turn=ranks.bearing.getX(i)+ranks.posture.getX(i)
      if(frame>80)turnStep=Math.max(turnStep,Math.abs(turn-turns[i]))
      turns[i]=turn
      if(frame===640 && start[0][16*i+13]-matrix.elements[13]>.055)duck++
      for(const [side,pose] of [ranks.leftPose,ranks.rightPose].entries()){
        const hip=pose.getX(i),shin=hip+pose.getY(i)
        foot.set(side?.1:-.1,.92-.405*Math.cos(hip)-.395*Math.cos(shin),
          -.405*Math.sin(hip)-.395*Math.sin(shin)).applyMatrix4(matrix)
        if(!frame)anchors.push(foot.clone())
        else slide=Math.max(slide,foot.distanceTo(anchors[2*i+side]))
      }
    }
    const cells=new Map()
    for(let i=12;i<matrices.length;i+=16){
      const x=matrices[i],y=matrices[i+1],z=matrices[i+2]
      const drop=ground(x,z)-y
      if(drop>.08){
        if(frame===640)lowered++
        const id=(i-12)/16
        mesh.getMatrixAt(id,matrix)
        for(const [side,pose] of [leftPose,rightPose].entries()){
          const hip=pose.getX(id),shin=hip+pose.getY(id)
          foot.set(side?.1:-.1,.92-.405*Math.cos(hip)-.395*Math.cos(shin),
            -.405*Math.sin(hip)-.395*Math.sin(shin)).applyMatrix4(matrix)
          const k=(id*2+side)*16+12,m=shadows.instanceMatrix.array
          ankleError=Math.max(ankleError,Math.hypot(foot.x-m[k],foot.z-m[k+2],
            foot.y-.12*matrix.elements[5]-ground(foot.x,foot.z)))
        }
      }else vertical=Math.max(vertical,Math.abs(drop))
      wall=Math.min(wall,wallEast(x)-z)
      fence=Math.min(fence,roadOffset(x,z)-4.9)
      if(frame===640)travel=Math.min(travel,z-initial[i+2])
      const key=Math.floor(x)*1024+Math.floor(z)
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
        const list=cells.get(key+a*1024+b)
        if(list)for(const k of list){
          const d=Math.hypot(matrices[k]-x,matrices[k+2]-z)
          if(d<closest){closest=d;near=[frame/4,(i-12)/16,(k-12)/16,x,z]}
        }
      }
      if(!cells.has(key))cells.set(key,[])
      cells.get(key).push(i)
    }
  }
  console.log({closest,near,fence,wall,vertical,travel,ankleError,lowered})
  assert(ankleError<.0001 && lowered>250)
  assert(closest>.7 && fence>2 && wall>7 && vertical<.08 && travel>90)
  bg.animate(0)
  assert.deepEqual(matrices,initial)
  assert.deepEqual(stance(),start)
  bg.animate(147)
  assert.deepEqual(stance(),late)
  console.log('Defenders over full approach',{slide,turnStep,duck})
  assert(slide<.0001 && turnStep<.12 && duck>20)
  assert(turns.some(angle=>Math.abs(angle)>.32))
}
