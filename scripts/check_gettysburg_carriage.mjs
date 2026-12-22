// Exercise both banks and a changing grade independently of the field DEM.
import assert from 'node:assert/strict'
import * as T from '../parent-pwa/vendor/three.module.js'
import {seatCarriage,carriageRadius} from '../parent-pwa/battles/draft.js'

let groundError=0,tipError=0,spacingError=0
const local=new T.Vector3(),world=new T.Vector3()
for(const slope of [-.14,0,.14]){
  const ground=(x,z)=>180+slope*x+.05*z+.042*Math.sin(1.7*z+x*.56)
  const rig={x:0,z:0,wheels:[-.77,.77].map(u=>({u,parts:new T.Matrix4()})),
    chassis:new T.Matrix4(),trailDrop:ground(0,2.1)+.083-ground(0,0)-carriageRadius}
  const sample=travel=>{
    rig.travel=travel
    seatCarriage(rig,ground,(part,matrix)=>part.copy(matrix))
    const spin=travel/carriageRadius
    for(const {u,parts} of rig.wheels){
      world.set(0,-carriageRadius*Math.cos(spin),carriageRadius*Math.sin(spin)).applyMatrix4(parts)
      groundError=Math.max(groundError,Math.abs(world.y-ground(world.x,world.z)))
      local.set(u,0,0).applyMatrix4(rig.chassis)
      spacingError=Math.max(spacingError,local.distanceTo(world.setFromMatrixPosition(parts)))
    }
    world.set(0,rig.trailDrop,2.1).applyMatrix4(rig.chassis)
    tipError=Math.max(tipError,Math.abs(world.y-.083-ground(world.x,world.z)))
    return [rig.chassis,...rig.wheels.map(w=>w.parts)].map(m=>m.toArray())
  }
  const start=sample(0)
  for(let i=1;i<=100;i++)sample(.91*i/100)
  assert.deepEqual(sample(0),start)
}
console.log({groundError,tipError,spacingError})
assert(groundError<.00001 && tipError<.0001 && spacingError<1e-9)
