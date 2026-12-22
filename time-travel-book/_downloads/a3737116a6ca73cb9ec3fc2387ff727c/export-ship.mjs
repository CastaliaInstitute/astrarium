import * as T from '../../parent-pwa/vendor/three.module.js'
import { createNautilus } from '../../parent-pwa/models/aluminum-saucer.js'
import { saveMesh } from './mesh.mjs'

// The native renderer consumes an opaque exterior with baked vertex colours.
export function exportShip(dir, paint, { parked = false } = {}) {
  const fleet = createNautilus()
  fleet.setPaint(paint)
  fleet.setUnderway(true);
  fleet.updateLandingGear(false);
  fleet.updatePropellers(false,0);
  fleet.ship.traverse(mesh=>{
    if(!mesh.isMesh)return;
    const geometry=mesh.geometry;
    // Match subdivisions at shared pane boundaries. The cabin patches occupy
    // fractions of a sphere and do not need a full sphere's latitude count.
    if(mesh.parent?.name==='Canopy'&&geometry.type==='SphereGeometry'){
      const p=geometry.parameters;
      mesh.geometry=new T.SphereGeometry(p.radius,Math.ceil(p.phiLength*9),Math.ceil(p.thetaLength*9),
        p.phiStart,p.phiLength,p.thetaStart,p.thetaLength);
    }else if(geometry.type==='SphereGeometry'&&geometry.parameters.radius===.022&&mesh.isInstancedMesh){
      mesh.geometry=new T.IcosahedronGeometry(.022,0);
    }else if(geometry.type==='SphereGeometry'&&geometry.parameters.widthSegments===48){
      const params=geometry.parameters;
      mesh.geometry=new T.SphereGeometry(params.radius,18,12,params.phiStart,params.phiLength,params.thetaStart,params.thetaLength);
    }
  });
  saveMesh(fleet.ship,dir+'nautilus.mesh');
  if (parked) {
    fleet.updateLandingGear(true)
    saveMesh(fleet.ship, dir + 'parked.mesh')
  }
  return fleet
}
