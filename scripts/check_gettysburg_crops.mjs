import assert from 'node:assert/strict'
import * as T from '../parent-pwa/vendor/three.module.js'
import {farmCrops,plantTile,rowPhase} from '../parent-pwa/battles/crops.js'
import {cultivatedLots} from '../parent-pwa/battles/parcels.js'

const lots=cultivatedLots()
for(const lot of lots){
  const x=lot.poly.reduce((s,v)=>s+v[0],0)/lot.poly.length
  const z=lot.poly.reduce((s,v)=>s+v[1],0)/lot.poly.length
  let count=0
  plantTile(Math.floor(x/6),Math.floor(z/6),(a,b,h)=>{
    assert(Math.sin(rowPhase(a,b,lot.gold))>.23)
    assert(a< -8 && Math.hypot(a+28,b)>=61)
    assert(h>.48 && h<1.2)
    count++
  })
  if(x< -95 || z>65)assert(count>0)
}

const anchor={x:675.9,z:617.55}
const height=(x,z)=>127+.01*x+.04*z
const model=new T.BoxGeometry(),material=new T.MeshLambertMaterial()
const crops=farmCrops(anchor,height,model,model,material)
function move(x,z,h=1.7,amount=1){
  const a=anchor.x+x,b=anchor.z+z
  crops.update({position:new T.Vector3(a,height(a,b)+h,b)},amount)
  return crops.group.children.map(layer=>{
    assert(layer.children.length<=81)
    const rows=[]
    if(layer.visible)for(const batch of layer.children){
      if(!batch.visible)continue
      const m=batch.instanceMatrix.array
      for(let i=0;i<batch.count*16;i+=16){
        const u=m[i+12],v=m[i+14]
        assert(Math.abs(m[i+13]+.016-height(anchor.x+u,anchor.z+v))<.0001)
        rows.push([u,v,m[i+5]])
      }
    }
    return rows.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  })
}
const first=move(-118,40)
assert(first.every(layer=>layer.length>1000))
for(let i=0;i<12;i++) move(-120-i*13,40+i*9)
assert.deepEqual(move(-118,40,1.7,0),[[],[]])
assert.deepEqual(move(-118,40,100),[[],[]])
assert.deepEqual(move(-118,40),first)
console.log('Parcel alignment, root heights, bounded allocation, return and era checks passed',first.map(a=>a.length))

const {ridgePasture}=await import('../parent-pwa/battles/crops.js')
const {pathDistance}=await import('../parent-pwa/battles/landscape.js')
const pasture=ridgePasture(anchor,height,model,material)
function visit(east,south,altitude=1.6,amount=1){
  const x=anchor.x+east,z=anchor.z+south
  pasture.update({position:new T.Vector3(x,height(x,z)+altitude,z)},amount)
  const plants=[]
  assert(pasture.group.children.length<=81)
  if(pasture.group.visible)for(const mesh of pasture.group.children){
    if(!mesh.visible) continue
    const m=mesh.instanceMatrix.array
    for(let k=0;k<mesh.count*16;k+=16){
      const a=m[k+12],b=m[k+14]
      assert(Math.abs(m[k+13]+.016-height(anchor.x+a,anchor.z+b))<.00002)
      assert(pathDistance(3,-b,a)>.0899 && Math.abs(a+1)>.3899)
      plants.push([a,b,m[k+5],m[k]])
    }
  }
  return plants.sort((a,b)=>a[0]-b[0])
}
const initialGrass=visit(-44,0)
assert(initialGrass.length>5000)
assert.equal(visit(-44,0,15).length,0)
assert.equal(visit(-44,0,1.6,0).length,0)
assert.equal(visit(200,200).length,0)
visit(-75,42)
assert.deepEqual(visit(-44,0),initialGrass)
console.log('Pasture clumps around the camera',initialGrass.length)

const {ridgeMeadow}=await import('../parent-pwa/battles/crops.js')
const {wallEast}=await import('../parent-pwa/battles/parcels.js')
const meadow=ridgeMeadow(anchor,height,model,material)
function bendVisit(east,north,amount=1){
  const x=anchor.x+east,z=anchor.z-north
  meadow.update({position:new T.Vector3(x,height(x,z)+1.68,z)},amount)
  return meadow.group.children.map(layer=>{
    assert(layer.children.length<=81)
    const roots=[]
    if(layer.visible)for(const tile of layer.children.filter(t=>t.visible)){
      const m=tile.instanceMatrix.array
      for(let i=0;i<tile.count*16;i+=16){
        const a=m[i+12],b=-m[i+14],wall=wallEast(b)
        assert(wall===null || Math.abs(a-wall)>.3899)
        assert(a< -4 || Math.abs(b-150)>.3899)
        assert(Math.abs(m[i+13]+.016-height(anchor.x+a,anchor.z-b))<.00002)
        const r=Math.hypot(a-east,b-north)
        if(layer===meadow.group.children[0]?r<8:r>11 && r<35)roots.push([a,b,m[i+5]])
      }
    }
    return roots.sort((a,b)=>a[0]-b[0])
  })
}
const corner=bendVisit(39,150)
assert(corner[0].length>1500 && corner[1].length>800)
for(let i=0;i<12;i++)bendVisit(70-i*13,150-i*4)
assert.deepEqual(bendVisit(39,150,0),[[],[]])
assert.deepEqual(bendVisit(39,150),corner)
console.log('Grass clear of wall and repeatable after long walk',corner.map(a=>a.length))

// Walk the southernmost files from Emmitsburg Road to the wall.
// A total over the camera footprint can hide a bare strip under one file.
const {roadOffset}=await import('../parent-pwa/battles/parcels.js')
for(const east of [-198,-172,-138,-109,-89,-78]){
  const [near,outer]=bendVisit(east,2)
  for(const north of [-3,1,5]){
    const roots=near.filter(([e,n])=>Math.abs(e-east)<2 && Math.abs(n-north)<2)
    assert(roots.length>100,`Bare approach at ${north} north, ${east} east (${roots.length})`)
  }
  assert(outer.some(([e,n])=>e>east+12 && n<0))
  assert([...near,...outer].every(([e,n])=>roadOffset(n,e)>7))
}
console.log('Southern ranks have continuous pasture clear of Emmitsburg Road')
