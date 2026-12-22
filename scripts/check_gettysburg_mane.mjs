import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from '../parent-pwa/vendor/three.module.js'
import {horseMesh} from '../parent-pwa/battles/surfaces.js'
import {rigGeometry} from '../parent-pwa/battles/horse.js'
const original=globalThis.fetch
globalThis.fetch=async file=>new Response(await readFile(new URL('../parent-pwa/battles/'+file,import.meta.url)))
const source=await horseMesh()
globalThis.fetch=original
const horse=new T.Mesh(source,new T.MeshBasicMaterial({side:T.DoubleSide}))
const rig=rigGeometry(source.clone())
const {position,skinWeight,normal}=rig.attributes
assert(normal.array.every(Number.isFinite))
const start=source.attributes.position.count
const loose=start+(144+42)*78
assert.equal(position.count-loose,(64*2+80*4)*30)
for(let i=loose;i<position.count;i+=30){
  const a=new T.Vector3(),b=new T.Vector3()
  const width=k=>a.fromBufferAttribute(position,i+k).distanceTo(b.fromBufferAttribute(position,i+k+1))
  assert(width(27)<width(0)*.07)
  const root=new T.Vector3()
  for(let j=0;j<30;j++){
    const w=new T.Vector4().fromBufferAttribute(skinWeight,i+j)
    assert(Math.abs(w.x+w.y+w.z+w.w-1)<1e-6)
    if(j<3)root.add(a.fromBufferAttribute(position,i+j))
  }
  const lock=i-loose<128*30?Math.floor((i-loose)/60):64+Math.floor((i-loose-128*30)/120)
  assert(root.multiplyScalar(1/3).distanceTo(center(lock,0))<.00001)
}
assert(rig.morphTargetsRelative)
const waves=rig.morphAttributes.position
assert.equal(waves.length,2)
for(const wave of waves)assert(wave.array.subarray(0,3*start).every(v=>v===0))
for(let j=start;j<position.count;){
  const stride=j<loose?78:30,sides=j<loose?6:3
  for(const wave of waves){
    for(let i=j;i<j+sides;i++)assert.equal(new T.Vector3().fromBufferAttribute(wave,i).length(),0)
    for(let i=j;i<j+stride;i++)assert(new T.Vector3().fromBufferAttribute(wave,i).length()<.028)
  }
  assert(waves.some(wave=>new T.Vector3().fromBufferAttribute(wave,j+stride-1).length()>.001))
  j+=stride
}
function center(j,k){
  const v=new T.Vector3()
  for(let i=0;i<5;i++)v.add(new T.Vector3().fromBufferAttribute(position,start+j*78+k*6+i))
  return v.multiplyScalar(.2)
}
let left=0,right=0,exposed=0
for(let j=0;j<144+42;j++){
  for(let i=start+j*78;i<start+(j+1)*78;i++){
    const w=new T.Vector4().fromBufferAttribute(skinWeight,i)
    assert(Math.abs(w.x+w.y+w.z+w.w-1)<1e-6)
  }
  const tip=center(j,12)
  if(j<64){
    assert(tip.y>.08 && tip.y<.4)
    continue
  }
  const root=center(j,0)
  const crest=new T.Raycaster(new T.Vector3(root.x,3,root.z),new T.Vector3(0,-1,0)).intersectObject(horse)[0].point
  assert(crest.y>root.y && crest.y-root.y<.04)
  if(j>=144){
    const surface=new T.Raycaster(new T.Vector3(tip.x,3,tip.z),new T.Vector3(0,-1,0)).intersectObject(horse)[0].point
    assert(tip.y>surface.y && tip.y-surface.y<.043,'Forelock misses forehead '+j)
    for(let k=0;k<6;k++)assert(skinWeight.getW(start+j*78+k)<.01)
    continue
  }
  const side=Math.sign(tip.x)
  if(side<0)left++
  else right++
  const surface=new T.Raycaster(new T.Vector3(side,tip.y,tip.z),new T.Vector3(-side,0,0)).intersectObject(horse)[0]
  if(surface && side*(tip.x-surface.point.x)>0)exposed++
}
console.log({left,right,exposed})
assert(left>0 && right>0 && exposed>=72)

// Every shared edge of the refined body must still join two faces.
const edges=new Map(),index=source.index.array
for(let i=0;i<index.length;i+=3)for(let j=0;j<3;j++){
  const a=index[i+j],b=index[i+(j+1)%3]
  const key=Math.min(a,b)*position.count+Math.max(a,b)
  edges.set(key,(edges.get(key)??0)+1)
}
assert([...edges.values()].every(n=>n===2))
console.log('Closed horse surface',start,'vertices')
