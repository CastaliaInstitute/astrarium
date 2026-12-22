import * as T from '../vendor/three.module.js';
import {hash} from './island-geography.js';

const smooth=T.MathUtils.smoothstep;
export function jawOpening(t){
  const bite=smooth(t,.26,.39)*(1-smooth(t,.405,.46));
  const chew=smooth(t,.48,.56)*(1-smooth(t,.91,.99));
  return .19*bite+.11*chew*(.5+.5*Math.cos(2*Math.PI*(t-.55)*8));
}

// Muzzle positions measured along the rig's Browse clip in the grove's
// coordinate system. The branch bends toward the animal until it lets go.
const path=new T.CatmullRomCurve3([
  [11.4,10.8],[11.3,11.32],[11.1,12.1],[10.75,12.95],
  [10.3,13.6],[10,13.92],[10,13.89],[10.3,13.52],
  [10.75,12.86],[11,12],[11.3,11.27],[11.4,10.81]
].map(([y,z])=>new T.Vector3(.11,y,z)),true);

export function feedingBranch(){
  const twig=new T.Group();
  const colors=[0x4e7a22,0x739d28,0x95b941,0x94a522,0x628c25].map(color=>
    new T.MeshLambertMaterial({color,side:T.DoubleSide}));
  const blade=new T.BufferGeometry();
  blade.setAttribute('position',new T.Float32BufferAttribute([
    0,0,0, .06,.03,.23, .02,.1,.35, .06,.03,.23, 0,-.08,.65, .02,.1,.35,
    0,0,0, .02,.1,.35,-.12,0,.28, -.12,0,.28,.02,.1,.35,0,-.08,.65
  ],3));
  blade.computeVertexNormals();
  function leaves(count){
    const group=new T.Group();
    for(let i=0;i<count;i++){
      const leaf=new T.Mesh(blade,colors[i%colors.length]);
      leaf.rotation.set(hash(i,4)-.16,i*2.4,hash(i,14)-.45);
      leaf.scale.setScalar(.6+hash(i,75)*.72);
      group.add(leaf);
    }
    twig.add(group);
    return group;
  }
  const bark=new T.MeshLambertMaterial({color:0x70522b});
  const stem=new T.Mesh(new T.CylinderGeometry(.035,.083,1,6),bark);
  twig.add(stem);
  const anchor=new T.Vector3(-.1,11.05,15.15);
  const up=new T.Vector3(0,1,0),tip=new T.Vector3(),muzzle=new T.Vector3();
  const cluster=leaves(16),food=leaves(7);
  const falling=[leaves(1),leaves(1),leaves(1)];
  twig.userData.pose=t=>{
    path.getPoint(t,muzzle);
    const pull=smooth(t,.42,.57)*(1-smooth(t,.57,.625));
    const bounce=t<.6?0:Math.sin((t-.6)*62)*Math.exp(-23*(t-.6));
    tip.set(-.18,10.22-.23*pull+.29*bounce,14.12-.92*pull+.24*bounce);
    cluster.position.copy(tip);
    cluster.rotation.x=.38*pull-.36*bounce;
    stem.position.lerpVectors(anchor,tip,.5);
    stem.scale.y=anchor.distanceTo(tip);
    stem.quaternion.setFromUnitVectors(up,tip.clone().sub(anchor).normalize());
    food.position.copy(muzzle);
    food.position.y-=.03+jawOpening(t)*.5;
    food.rotation.set(.65+jawOpening(t)*3,1.5,-.6);
    food.scale.setScalar(smooth(t,.4,.46)*(1-smooth(t,.58,.94)));
    falling.forEach((leaf,i)=>{
      const u=T.MathUtils.clamp((t-.56-i*.022)*3,0,1);
      leaf.position.set(.3+Math.sin(u*8+i),10.1-u*u*10.6,13.5-1.5*u+Math.sin(u*9+i)*.5);
      leaf.rotation.set(u*12,i+u*6,u*10);
      leaf.scale.setScalar(.65*smooth(u,0,.09)*(1-smooth(u,.89,1)));
    });
  };
  return twig;
}
