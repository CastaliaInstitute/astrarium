import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {groveTrees,brian} from '../parent-pwa/battles/brian.js'
import {trunkShape,trunkPoint,landscape,groundCover,coverLayer,groveFloor,groveCenter} from '../parent-pwa/battles/landscape.js'
import {project,sites} from '../parent-pwa/battles/terrain.js'
import {leister} from '../parent-pwa/battles/leister.js'
import {backgroundScene} from '../parent-pwa/battles/distance.js'
import * as T from '../parent-pwa/vendor/three.module.js'

const archive=readFileSync(new URL('../parent-pwa/battles/elevation.u16',import.meta.url))
const height=(x,z)=>{
  const col=Math.round((x/6847.2+.5)*768)
  const row=Math.round((z/8882.4+.5)*768)
  return archive.readUInt16LE(2*(row*769+col))*.1
}
// Check the actual mesh rings against the branch placement transform,
// including the angular wrap and all four crown forms.
for(let form=0;form<4;form++){
  const g=trunkShape(form)
  const {position,normal}=g.attributes
  const yaw=1.13+form
  const p=new T.Vector3(),center=new T.Vector3(),up=new T.Vector3(0,1,0)
  let bent=false
  for(let i=0;i<position.count;i+=13){
    const t=position.getY(i)
    const [x,z]=trunkPoint(t,form,yaw)
    center.set(0,0,0)
    for(let j=0;j<12;j++){
      center.add(p.fromBufferAttribute(position,i+j))
      assert(Math.abs(p.fromBufferAttribute(normal,i+j).length()-1)<1e-5)
    }
    center.multiplyScalar(1/12).applyAxisAngle(up,yaw)
    assert(center.distanceTo(p.set(x,t,z))<1e-5)
    assert(p.fromBufferAttribute(normal,i).distanceTo(center.fromBufferAttribute(normal,i+12))<1e-6)
    if(t>.25 && Math.hypot(x,z)>.3)bent=true
  }
  assert(bent)
}
function measure(site,day){
  const anchor=project(site.lat,site.lon)
  const elevation=(x,z)=>day===2?height(anchor.x-z,anchor.z+x):day===3?height(anchor.x+z,anchor.z-x):height(anchor.x+x,anchor.z+z)
  const hash=createHash('sha256')
  let sprays=0,lastBranch
  const joints=new Set()
  const trees=[],blades=[],crowns=new Set(),plants={fern:0,litter:0,culm:0}
  landscape(day,anchor,elevation,(kind,tint,x,y,z,w,h,d,rx,yaw)=>{
    if(kind.startsWith('bole')){
      assert(Math.abs(y-elevation(x,z)+.32)<.001)
      trees.push([x,z,w,y,h,Number(kind.at(-1)),yaw])
    }
    assert([x,y,z,w,h,d].every(Number.isFinite))
    if(kind.startsWith('branch')){
      crowns.add(kind)
      lastBranch=[kind.slice(-1),tint,x,y,z,w,h,d]
    }
    if(kind.startsWith('spray')){
      assert.deepEqual([kind.slice(-1),tint,x,y,z,w,h,d],lastBranch)
      sprays++
    }
    if(kind in plants){
      plants[kind]++
      assert(w>0 && h>0 && d>0)
      assert(Math.abs(y-elevation(x,z))<.021)
      if(day===2) assert(Math.abs(z)>=2.42)
      else if(day===4) assert(Math.abs(x-20.73-.044*z)>2.3)
      else assert(Math.abs(x+8+.27*Math.sin(z*.21))>1.4)
    }
    if(kind==='blade') blades.push([x,z])
    hash.update(JSON.stringify([kind,tint,x,y,z,w,h,d]))
  },(x,y,z,ex,ey,ez,w)=>{
    assert([x,y,z,ex,ey,ez,w].every(Number.isFinite) && w>0)
    assert(Math.hypot(ex-x,ey-y,ez-z)>.001)
    hash.update(JSON.stringify([x,y,z,ex,ey,ez,w]))
    if(Math.abs(y-elevation(x,z)+.32)<.001) trees.push([x,z,w])
    else if(!joints.has([x,y,z].join())){
      const [tx,tz,width,base,length,form,yaw]=trees.at(-1)
      const t=(y-base)/length
      assert(t>=0 && t<=1)
      const [dx,dz]=trunkPoint(t,form,yaw)
      assert(Math.hypot(x-tx-width*dx,z-tz-width*dz)<1e-6,'Branch or root detached from trunk')
    }
    joints.add([ex,ey,ez].join())
  })
  hash.update(coverLayer(day))
  const central=trees.filter(([x,z])=>Math.hypot(x,z)<50)
  const pixels=coverLayer(day)
  let wooded=0
  for(let i=0;i<pixels.length;i+=4) wooded+=Number(pixels[i]>128)
  const coverage=4*wooded/pixels.length
  assert(blades.length>2500)
  assert.equal(crowns.size,4)
  if(day===2) assert(plants.fern>500 && plants.litter>3000 && plants.culm===0)
  else assert(plants.fern===0 && plants.litter===0 && plants.culm>1000)
  if(day===2){
    assert(central.length>50)
    assert(coverage>.8)
    assert(blades.every(([,z])=>Math.abs(z)>=2.4))
  }else assert(coverage<.4)
  // Check the programmed camera's approach against nearby trunks.
  if(day!==4) for(let i=0;i<=120;i++){
    const t=i/120,low=T.MathUtils.smoothstep(t,.19,.56)-(day===3?0:T.MathUtils.smoothstep(t,.78,.94))
    const sweep=T.MathUtils.smoothstep(t,.48,.78)
    const radius=1450*Math.pow((21-9*sweep)/1450,low)
    const pitch=T.MathUtils.lerp(1.49,.31-.25*sweep,low)
    const yaw=low*(.62+.49*sweep+Number(day===3)*Math.PI/2)-Number(day===3)*Math.PI/2
    if(radius*Math.sin(pitch)>21) continue
    const reach=radius*Math.cos(pitch)
    for(const [x,z,w] of central){
      const along=Math.max(0,Math.min(reach,x*Math.sin(yaw)+z*Math.cos(yaw)))
      assert(Math.hypot(x-along*Math.sin(yaw),z-along*Math.cos(yaw))>w*.55+.5,'Trunk obscures tour at '+site.name)
    }
  }
  const field=new T.Group()
  const background=backgroundScene(day,field,elevation)
  if(day===3){
    const crowd=field.getObjectByName('Distant figures')
    assert(crowd.count>1000)
    const start=crowd.instanceMatrix.array.slice()
    background.animate(8)
    assert.notDeepEqual(crowd.instanceMatrix.array,start)
    background.animate(0)
    assert.deepEqual(crowd.instanceMatrix.array,start)
  }else assert(!field.getObjectByName('Distant figures'))
  if(day===4) assert(sprays>=72)
  return {sprays,hash:hash.digest('hex'),trees:central.length,grass:blades.length,plants}
}
for(const [i,site] of [...sites,leister].entries()){
  const stats=measure(site,i+1)
  assert.deepEqual(measure(site,i+1),stats)
  console.log(site.name,stats.trees,'near trees',stats.grass,'grass clumps',stats.plants,stats.sprays*460,'foliage detail triangles')
}

const layers=Array.from({length:4},(_,i)=>coverLayer(i+1).slice())
measure(sites[0],1)
for(let i=0;i<4;i++)assert.deepEqual(coverLayer(i+1),layers[i])
assert.equal(groundCover.image.depth,8)

function measureGrove(){
  const slope=(x,z)=>170+.05*x-.08*z
  let count=0
  const hash=createHash('sha256')
  groveFloor((kind,tint,x,y,z,w,h,d,rx,yaw,pitch)=>{
    assert.equal(kind,'litter')
    assert(z<brian.z-3.4)
    assert(Math.abs(y-slope(x,z)-.006)<1e-6)
    assert(Math.abs(Math.tan(pitch)-(.05*Math.cos(yaw)+.08*Math.sin(yaw)))<1e-6)
    hash.update(JSON.stringify([tint,x,y,z,w,h,d,rx,yaw,pitch]))
    count++
  },slope)
  const layer=coverLayer(6),size=groundCover.image.width
  for(const {u,v} of groveTrees){
    const x=Math.round(((u-groveCenter.x)/140+.5)*size)
    const z=Math.round(((v-groveCenter.z)/140+.5)*size)
    const k=4*(z*size+x)
    assert(layer[k]>160 && layer[k+3]<130)
  }
  assert(count>5000)
  return {count,hash:hash.update(layer).digest('hex')}
}
const grove=measureGrove()
assert.deepEqual(measureGrove(),grove)
for(let i=0;i<4;i++)assert.deepEqual(coverLayer(i+1),layers[i])
console.log('Grove ground verified for',groveTrees.length,'trees and',grove.count,'leaves')

// Follow the regional centerline through both ends of the local farm road.
const {roadLines}=await import('../parent-pwa/battles/parcels.js')
const {surveyPoint}=await import('../parent-pwa/battles/survey.js')
const road=roadLines()[2].map(p=>surveyPoint(...p))
const farm=project(leister.lat,leister.lon)
for(let z=-240;z<=240;z++){
  const j=road.findIndex(p=>p.z>=farm.z+z)
  const a=road[j-1],b=road[j]
  const x=a.x+(b.x-a.x)*(farm.z+z-a.z)/(b.z-a.z)
  assert(Math.abs(x-farm.x-20.73-.044*z)<.001)
}

const {ridgeWindow,patch}=await import('../parent-pwa/battles/landscape.js')
const {wallEast}=await import('../parent-pwa/battles/parcels.js')
const [northStart,eastStart,width,depth]=ridgeWindow
const side=groundCover.image.width
function pasture(north,east){
  const i=Math.floor((north-northStart)*side/width),j=Math.floor((east-eastStart)*side/depth)
  const k=4*(j*side+i)
  const data=coverLayer(7)
  assert.equal(data[k],Math.round(255*patch(northStart+(i+.5)*width/side,eastStart+(j+.5)*depth/side)))
  return data[k+2]
}
for(const north of [-90,0,52,104,142]){
  assert(pasture(north,wallEast(north))<35)
  assert.equal(pasture(north,wallEast(north)-3),255)
}
assert(pasture(150,52)<35)
assert.equal(pasture(-8,-1),255)
console.log('Pasture registration, wall shade and gap passed')

// Grass across the western face must stay anchored as the battle changes.
const {summitGrowth,slopeCenter}=await import('../parent-pwa/battles/landscape.js')
const {outcrops,westernSlope}=await import('../parent-pwa/battles/summit.js')
const three=await import('../parent-pwa/vendor/three.module.js')
for(const [x,z] of outcrops){
  const i=Math.floor(((x-slopeCenter)/140+.5)*side),j=Math.floor((z/140+.5)*side)
  assert(coverLayer(8)[4*(j*side+i)+3]<70 && summitGrowth(x,z)<.08)
}
function slope(day){
  const hash=createHash('sha256')
  const height=(x,z)=>190+.37*x-.18*z
  const v=new three.Vector3()
  const q=new three.Quaternion()
  let clumps=0,downhill=0,largest=0,stems=0,tufts=0,herbs=0,far=0
  westernSlope((kind,color,x,y,z,w,h,d,rx,ry,rz,order)=>{
    if(kind==='culm')stems++
    const fan=kind==='woodGrass' || kind==='woodHerb'
    if(kind!=='blade' && !fan)return
    hash.update(JSON.stringify([kind,x,y,z,w,h,d,color,rx,ry,rz]))
    if(fan){
      assert(summitGrowth(x,z)>=.24)
      const col=Math.floor(((x-slopeCenter)/140+.5)*side),row=Math.floor((z/140+.5)*side)
      assert(coverLayer(8)[4*(row*side+col)+2]>40,'Missing hillside root shade')
      if(kind==='woodGrass')tufts++
      else herbs++
      if(x< -55)far++
    }else{
      clumps++
      if(x< -30)downhill++
    }
    q.setFromEuler(new three.Euler(rx,ry,rz,order))
    for(const [a,b] of [[.5,0],[0,.5],[-.3,-.4]]){
      v.set(a*w,0,b*d).applyQuaternion(q)
      largest=Math.max(largest,Math.abs(y+v.y+(fan?.012:.018)-height(x+v.x,z+v.z)))
    }
  },height,()=>{},day,{id:'featured'},()=>{},summitGrowth)
  console.log('Summit',day,{clumps,downhill,stems,largest,tufts,herbs,far})
  assert(tufts>3000 && herbs>20 && far>500)
  assert(clumps>5000 && downhill>500 && stems>40 && largest<1e-9)
  return hash.digest('hex')
}
assert.equal(slope(2),slope(3))

// Wall stones and outcrops must be closed, with no inverted facets.
const {fieldstone}=await import('../parent-pwa/battles/surfaces.js')
for(const outcrop of [false,true])for(let i=0;i<5;i++){
  const rock=fieldstone(i,outcrop),edges=new Map()
  if(!outcrop){
    assert(rock.attributes.position.count<120)
    assert(rock.index.count===540)
    assert(rock.attributes.normal.array.every(Number.isFinite))
  }
  const triangle=new three.Triangle(),normal=new three.Vector3()
  for(let j=0;j<rock.index.count;j+=3){
    const ids=rock.index.array.subarray(j,j+3)
    triangle.setFromAttributeAndIndices(rock.attributes.position,...ids)
    assert(triangle.getNormal(normal).dot(triangle.a)>0)
    ids.forEach((a,k)=>{
      const b=ids[(k+1)%3],key=Math.min(a,b)+':'+Math.max(a,b)
      edges.set(key,(edges.get(key)||0)+1)
    })
  }
  assert([...edges.values()].every(n=>n===2))
}

// At the seam with the central trace, reject double-planted trees.
const {woodlandSites}=await import('../parent-pwa/battles/landscape.js')
const {southernEdges,woodEdges,orchardEdges}=await import('../parent-pwa/battles/parcels.js')
const {square}=await import('../parent-pwa/battles/town.js')
const {summit}=await import('../parent-pwa/battles/summit.js')
const stops=[...sites,leister,square,brian,summit].map(s=>project(s.lat,s.lon))
const valleyStart=woodEdges().length+orchardEdges.length
const bins=new Map(),counts=southernEdges.map(()=>0)
let spacing=Infinity
for(const tree of woodlandSites(stops,height)){
  const {x,z,block}=tree,i=Math.floor(x/4),j=Math.floor(z/4)
  if(block>=valleyStart){
    counts[block-valleyStart]++
    for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++)
      for(const t of bins.get(u+','+v)??[])spacing=Math.min(spacing,Math.hypot(x-t.x,z-t.z))
  }
  const id=i+','+j
  if(!bins.has(id))bins.set(id,[])
  bins.get(id).push(tree)
}
console.log('Southern tree counts and minimum spacing',counts,spacing)
assert(counts.every(n=>n>0) && spacing>=2)
