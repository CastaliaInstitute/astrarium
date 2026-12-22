import assert from 'node:assert/strict'
import * as T from '../parent-pwa/vendor/three.module.js'

// Skip rasterization in Node. The browser comparison exercises the real canvas.
const ctx=new Proxy({},{get:()=>()=>{}})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const {crowns,leaves,sprays}=await import('../parent-pwa/battles/foliage.js')
delete globalThis.document
function compile(material){
  const shader={uniforms:{},vertexShader:'#include <project_vertex>'}
  material.onBeforeCompile(shader)
  return shader
}
const canopy=compile(leaves),detail=compile(sprays)
assert.equal(canopy.vertexShader,detail.vertexShader)
assert.equal(canopy.uniforms.wind,detail.uniforms.wind)
let total=0
for(let i=0;i<4;i++){
  const sheet=crowns['branch'+i],spray=crowns['spray'+i]
  const point=spray.attributes.position
  assert.equal(point.count,575)
  for(const attr of Object.values(spray.attributes)) assert(attr.array.every(Number.isFinite))
  const triangles=[]
  for(let j=0;j<sheet.index.count;j+=3){
    triangles.push(new T.Triangle(...[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(sheet.attributes.position,sheet.index.getX(j+k)))))
  }
  for(let j=0;j<point.count;j+=5){
    const root=new T.Vector3().fromBufferAttribute(point,j)
    assert(triangles.some(t=>t.closestPointToPoint(root,new T.Vector3()).distanceTo(root)<1e-6))
    const tip=new T.Vector3().fromBufferAttribute(point,j+4)
    assert(tip.distanceTo(root)>.013 && tip.distanceTo(root)<.039)
    total++
  }
}
console.log(total,'folded leaves attached to canopy triangles with shared wind')

const {blade,meadow}=await import('../parent-pwa/battles/foliage.js')
const {bladeRoot,position}=blade.attributes
assert.equal(bladeRoot.count,position.count)
for(let i=0;i<position.count;i++){
  const k=i-i%5
  for(const axis of ['X','Z']){
    const target=(position['get'+axis](k)+position['get'+axis](k+1))*.5
    const actual=axis==='X'?bladeRoot.getX(i):bladeRoot.getY(i)
    assert(Math.abs(actual-target)<1e-6)
  }
}
const {ridgePasture}=await import('../parent-pwa/battles/crops.js')
const layer=ridgePasture({x:0,z:0},()=>0,blade,meadow)
layer.update({position:new T.Vector3(-44,1.6,0)},1,stamp=>stamp(-44,0,1))
const program=compile(layer.group.children.find(c=>c.visible).material)
assert(program.vertexShader.includes('freeWind=1.-weight'))
assert(program.uniforms.tracks.value.image.data.some(v=>v===255))
console.log('Blade roots and pressure shader binding passed')

// Compare the bend and color at each tip independently of the tuft's
// radial arrangement. A single repeated leaf has a constant reach.
const lean=[],tone=[],twist=[]
for(let i=0;i<position.count;i+=5){
  const base=new T.Vector3().fromBufferAttribute(position,i)
  const edge=k=>new T.Vector3().fromBufferAttribute(position,k+1)
    .sub(new T.Vector3().fromBufferAttribute(position,k))
  const tip=new T.Vector3().fromBufferAttribute(position,i+4)
  assert(tip.y>position.getY(i+2))
  lean.push(Math.hypot(tip.x-bladeRoot.getX(i),tip.z-bladeRoot.getY(i)))
  tone.push(blade.attributes.color.getX(i+4))
  twist.push(edge(i).angleTo(edge(i+2)))
  assert.equal(base.y,0)
}
const spread=values=>Math.max(...values)-Math.min(...values)
console.log(spread(lean),spread(tone),spread(twist))
assert(spread(lean)>.18 && spread(tone)>.36 && spread(twist)>.35)
assert.equal(blade.index.count,33*3)
console.log('Grass length, tip color and twist vary across 11 blades in 33 triangles')
