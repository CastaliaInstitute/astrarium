import * as T from './vendor/three.module.js'
import { islandMesh, latitude, longitude } from './models/landmarks/great-meteor.js'

export function insulaChart(mode='fae') {
  const mesh=islandMesh(true,mode)
  const phi=latitude*Math.PI/180, theta=longitude*Math.PI/180
  mesh.position.setFromSphericalCoords(1,Math.PI/2-phi,theta)
  const east=new T.Vector3(Math.cos(theta),0,-Math.sin(theta))
  const south=new T.Vector3().crossVectors(east,mesh.position)
  mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(east,mesh.position,south))
  mesh.scale.setScalar(1/6371000)
  return mesh
}
