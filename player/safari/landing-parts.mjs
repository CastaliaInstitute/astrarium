import * as T from '../../parent-pwa/vendor/three.module.js';
import {buildFrontGate} from '../../parent-pwa/dinosaurs/island-reel-park.js';
import {islandFootprintScale} from '../../parent-pwa/dinosaurs/island-continuous-flight.js';
import {saveMesh} from '../nautilusgl/mesh.mjs';

// Raised lettering for the untextured native mesh shader.
function sign(root){
  const geometry=new T.BoxGeometry();
  const paint=new Map();
  function block(x,y,z,w,h,d,color){
    if(!paint.has(color))paint.set(color,new T.MeshBasicMaterial({color}));
    const mesh=new T.Mesh(geometry,paint.get(color));
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,d);
    root.add(mesh);
  }
  block(0,10.05,.74,10,2.6,.2,0xc09556);
  block(0,10.05,.86,9.8,2.4,.08,0x281c14);
  const strokes={
    S:[15,16,16,14,1,1,30], A:[14,17,17,31,17,17,17], U:[17,17,17,17,17,17,14],
    R:[30,17,17,30,20,18,17], I:[31,4,4,4,4,4,31], N:[17,25,25,21,19,19,17],
    F:[31,16,16,30,16,16,16]
  };
  for(const [word,y,color] of [['SAURIAN',10.61,0xffdf86],['SAFARI',9.49,0xff914a]]){
    for(let i=0;i<word.length;i++){
      const x=(i-(word.length-1)/2)*1.19;
      strokes[word[i]].forEach((bits,row)=>{
        for(let col=0;col<5;col++)if(bits&(16>>col))
          block(x+(col-2)*.176,y+(3-row)*.131,.94,.177,.132,.09,color);
      });
    }
  }
}

// Export parts in their own coordinate systems. Runtime matrices come from
// the same hinged doors and landing gear as the interactive web scene.
export function landingParts(fleet,dir){
  const scene=new T.Scene();
  buildFrontGate(scene,islandFootprintScale,m=>m,sign);
  const root=scene.getObjectByName('Saurian Safari front gate');
  function local(node,file){
    const part=node.clone();
    part.position.set(0,0,0);
    part.quaternion.identity();
    part.scale.setScalar(1);
    part.visible=true;
    saveMesh(part,dir+file+'.mesh');
  }
  for(const side of ['Left','Right']){
    const door=root.getObjectByName(side+' gate leaf');
    local(door,side.toLowerCase());
    door.removeFromParent();
  }
  saveMesh(scene,dir+'gate.mesh');
  const [piston,carrier]=fleet.ship.getObjectByName('Nose gear').children;
  local(piston,'piston');
  local(carrier,'wheels');
}
