import * as T from '../vendor/three.module.js';
import {reelGroundHeight} from './island-reel-walk.js';
import {hash} from './island-geography.js';

// Interpretive adult scale, not a measurement of a particular fossil.
// Length: NHM dinosaur directory. Upright height: USGS, "How big were dinosaurs?"
export const browseSite={x:-658,z:-4,length:22,height:12};
export function groveView(scale){
  const {x,z}=browseSite,y=reelGroundHeight(x/scale,z/scale);
  return {watch:true,position:new T.Vector3(x+21,y+1.9,z+3),
    eye:new T.Vector3(x+21,y+1.9,z+3),target:new T.Vector3(x,y+5.9,z+2),
    heading:Math.PI,bank:0,gear:0,gateOpen:false};
}
export function feedingTree(scale){
  const {x,z}=browseSite;
  const root=new T.Group();
  root.position.set(x,reelGroundHeight(x/scale,z/scale),z);
  const bark=new T.MeshLambertMaterial({color:0x644831});
  const up=new T.Vector3(0,1,0);
  function limb(a,b,r){
    const dir=b.clone().sub(a);
    const mesh=new T.Mesh(new T.CylinderGeometry(r*.55,r,dir.length(),8),bark);
    mesh.position.lerpVectors(a,b,.5);
    mesh.quaternion.setFromUnitVectors(up,dir.normalize());
    root.add(mesh);
  }
  const fork=new T.Vector3(-.35,8,16.6);
  limb(new T.Vector3(-.7,-3,16.9),fork,.74);
  const leaf=new T.IcosahedronGeometry(1,0);
  const greens=[0x416e29,0x699332,0x83a738,0x35632d,0x567d23].map(color=>new T.MeshLambertMaterial({color}));
  for(let i=0;i<11;i++){
    const end=i===0?new T.Vector3(-.15,10.85,13.9):
      new T.Vector3(Math.cos(i*2.4)*2,12.4+2*hash(i,52),16.3+Math.sin(i*2.4)*2.7);
    limb(fork,end,i===0?.21:.29);
    for(let j=0;j<17;j++){
      const k=i*17+j;
      const mesh=new T.Mesh(leaf,greens[k%greens.length]);
      mesh.position.copy(end).add(new T.Vector3(hash(k,33)-.5,hash(k,36)-.4,hash(k,88)-.5).multiplyScalar(i?2:1.2));
      mesh.rotation.set(.2*hash(k,18),k*2.4,hash(k,37)-.5);
      mesh.scale.set(.76,.29,1.1).multiplyScalar(i?1.25:.63);
      root.add(mesh);
    }
  }
  cycads(root,scale);
  return root;
}

// Low cycads leave a clear view of the feet from the viewing spot.
function cycads(root,scale){
  const blade=new T.BufferGeometry();
  const points=[];
  for(let i=0;i<10;i++){
    const p=t=>[0,1.65*t-1.32*t*t,1.5*t];
    const t=i/10,a=p(t),b=p(t+.1),wide=.23*Math.sin(Math.PI*(t+.07));
    for(const side of [-1,1])points.push(...a,...b,side*wide,a[1]-.05,a[2]+.28);
  }
  blade.setAttribute('position',new T.Float32BufferAttribute(points,3));
  blade.computeVertexNormals();
  const paints=[0x234f24,0x446d25,0x607f29,0x2f5f33].map(color=>new T.MeshLambertMaterial({color,side:T.DoubleSide}));
  const patches=paints.map(mat=>new T.InstancedMesh(blade,mat,152));
  for(const patch of patches)patch.count=0;
  const frond=new T.Object3D();
  for(let i=0;i<55;i++){
    const x=hash(i,219)*29-16,z=(i%2?1:-1)*(8+hash(i,143)*12);
    const y=reelGroundHeight((browseSite.x+x)/scale,(browseSite.z+z)/scale)-root.position.y;
    for(let k=0;k<11;k++){
      const patch=patches[(i+k)%4];
      frond.position.set(x,y-.05,z);
      frond.rotation.set(-.12-k*.05,i+k*2.4,0,'YXZ');
      frond.scale.setScalar(.58+hash(i,63)*.87);
      frond.updateMatrix();
      patch.setMatrixAt(patch.count++,frond.matrix);
    }
  }
  root.add(...patches);
}
