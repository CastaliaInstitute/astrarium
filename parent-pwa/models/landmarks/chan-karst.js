import * as T from '../../vendor/three.module.js';

// Visual studies: CINDAQ 2025 report pp. 22–24 (collapse slabs and
// calcite fringes), UCSD Hoyo Negro digital documentation (stepped walls).
// These are generated forms, never a claim of scanned Chan Hol geometry.
export function decorate(tube, axis, boundary, material){
  const group=new T.Group();
  const {tubularSegments:n,radialSegments:m}=tube.parameters;
  const pos=tube.attributes.position;
  const length=axis.getLength();
  const at=(i,j)=>new T.Vector3().fromBufferAttribute(pos,i*(m+1)+(j+m)%m);
  const spikes=[],slabs=[],lights=[];
  const obj=new T.Object3D();
  let seed=1733;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  function add(list,p,x,y,z,tilt=0){
    obj.position.copy(p);
    obj.rotation.set(tilt,rand()*Math.PI,tilt*.6+(list===spikes && y<3?Math.PI:0));
    obj.scale.set(x,y,z);
    obj.updateMatrix();
    list.push(obj.matrix.clone());
  }
  for(let i=20;i<n-9;i+=3){
    const d=i/n*length, c=axis.getPointAt(i/n);
    let top=0,bottom=0;
    for(let j=1;j<m;j++){
      if(at(i,j).y>at(i,top).y)top=j;
      if(at(i,j).y<at(i,bottom).y)bottom=j;
    }
    const radius=at(i,top).distanceTo(c);
    const sign=rand()<.5?-1:1;
    for(let j=0;j<5;j++){
      const a=at(i,top+sign*(2+Math.floor(rand()*5)));
      const h=Math.min((.22+rand()**2*1.7)*radius/2, a.distanceTo(c)-1.05);
      if(h<.1)continue;
      a.y-=h*.36;
      a.x+=rand()*.34-.17;
      a.z+=rand()*.34-.17;
      add(spikes,a,.12+h*.13,h,.11+h*.13,rand()*.22-.11);
    }
    const b=at(i,bottom+sign*(3+Math.floor(rand()*4)));
    const size=Math.min(.38+rand()*.85,b.distanceTo(c)-1.05);
    if(size>.15)add(slabs,b,size,size*.46,size*.86,rand()-.5);
    if(radius>3 && i%4===0){
      const p=at(i,top-5*sign);
      const floor=at(i,bottom+5*sign);
      const h=p.y-floor.y;
      if(h>2 && Math.hypot(p.x-c.x,p.z-c.z)>2){
        p.y-=h*.5;
        add(spikes,p,.68,h*1.14,.64);
      }
    }
    if(d>=boundary){
      for(let j=0;j<7;j++){
        const p=at(i,Math.floor(rand()*m)).lerp(c,.12+rand()*.24);
        add(lights,p,.055,.09,.055);
      }
    }
  }
  // Stepped luminous thresholds belong exclusively to the Fae crossing.
  // Orient each one perpendicular to the local path through its chamber.
  if(Number.isFinite(boundary)){
    const trim=[], masonry=[];
    for(const index of [3,8,13,16]){
      const t=(axis.points.length-1-17+index)/(axis.points.length-1);
      const centre=axis.getPoint(t);
      const tangent=axis.getTangent(t);
      const frame=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),tangent);
      function block(list,x,y,z,w,h,d){
        obj.position.set(x,y,z).applyQuaternion(frame).add(centre);
        obj.quaternion.copy(frame);
        obj.scale.set(w,h,d);
        obj.updateMatrix();
        list.push(obj.matrix.clone());
      }
      for(const side of [-1,1]){
        for(let i=0;i<14;i++){
          const x=side*(3.4-.47*Math.max(0,i-9));
          const y=i*.72-5.9;
          block(masonry,x,y,0,1.24,.69,1.5);
          block(trim,x-side*.625,y,0,.035,.55,.12);
        }
      }
      block(masonry,0,4,0,3.9,.72,1.5);
      block(trim,0,3.63,0,3.3,.04,.12);
    }
    instances('Xibalba thresholds',new T.BoxGeometry(),masonry,material);
    instances('Jade inlay',new T.BoxGeometry(),trim,new T.MeshBasicMaterial({color:0x75ffe1}));
  }
  function instances(name,geometry,list,mat){
    if(!list.length){geometry.dispose();return;}
    const mesh=new T.InstancedMesh(geometry,mat,list.length);
    mesh.name=name;
    list.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
    group.add(mesh);
  }
  instances('Fluted calcite',new T.CylinderGeometry(.08,1,1,9,3),spikes,material);
  instances('Collapse slabs',new T.DodecahedronGeometry(1),slabs,material);
  instances('Xibalba fireflies',new T.OctahedronGeometry(1),lights,new T.MeshBasicMaterial({color:0x91ffdf}));
  return group;
}
