import * as THREE from '/lcars/vendor/three.module.js';

// Heights and centres are local metres. Enclosure dimensions come from the
// gallery runs. Courses, roof profiles and the individual ornaments are inferred.
export function angkor(data,metres){
  const group=new THREE.Group();
  group.name='Angkor Wat';
  group.scale.setScalar(1/metres);
  group.userData.aerialCourt=true;
  group.userData.towers=data.towers;
  const boxes=[], spires=[],caps=[];
  let seed=668;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const stone=0xaa906d, edge=0xcfb891,roof=0x756451, dark=0x53483e;
  function block(x,y,z,w,h,d,c=stone,rot=0){
    boxes.push([x,y,z,w,h,d,c,rot]);
  }
  function plinth(x,z,w,d,base,top){
    block(x,(base+top)/2,z,w,top-base,d);
    for(const [dy,over,h,tint] of [[.21,.9,.36,edge],[.54,.4,.42,roof],[.86,.68,.23,edge],[1.2,.21,.35,stone]]){
      block(x,top-dy,z,w+over,h,d+over,tint);
    }
  }
  function steps(x,z,angle,w,base,top,run){
    const count=Math.ceil((top-base)/.31);
    for(let i=0;i<count;i++){
      const h=(i+1)*(top-base)/count,t=run*(1-(i+.5)/count);
      block(x+Math.sin(angle)*t,base+h/2,z+Math.cos(angle)*t,w,h,run/count+.015,i%2?stone:edge,angle);
    }
  }
  plinth(-13,-1,212,180,-3,4);
  plinth(-7,-1,123,104,4,10);
  for(let j=0;j<4;j++)plinth(0,0,71-2*j,71-2*j,10+3.25*j,13.25+3.25*j);
  for(let k=0;k<4;k++){
    const a=k*Math.PI/2;
    for(const t of [-25,0,25]){
      steps(32.5*Math.sin(a)+t*Math.cos(a),32.5*Math.cos(a)-t*Math.sin(a),a,4.3,10,23,8.5);
    }
  }
  steps(-69,-1,-Math.PI/2,8,4,10,9);
  plinth(-135,0,32,13,-2,3.7);
  plinth(-135,0,14,40,-2,3.7);
  steps(-151,0,-Math.PI/2,11,0,3.7,7);
  // Narrow square colonnades and corbelled roofs, including the cruciform halls.
  function gallery(x,z,w,d,y,top){
    const length=Math.max(w,d),width=Math.min(w,d),axis=w>d;
    const place=(u,v,l,b,h,r,c)=>block(x+(axis?u:v),h,z+(axis?v:u),axis?l:b,r,axis?b:l,c);
    const span=top-y;
    const n=Math.round(length/3.05);
    place(0,0,length,width,y+.21,.42,edge);
    place(0,0,length,width*.33,y+span*.32,span*.64,dark);
    for(let j=0;j<=n;j++)for(const s of [-1,1]){
      const u=(j/n-.5)*length,v=s*(width*.5-.41);
      place(u,v,.62,.62,y+span*.32,span*.64,stone);
      place(u,v,.95,.95,y+span*.58,.44,edge);
      place(u,v,.9,.9,y+.49,.46,roof);
    }
    for(let j=0;j<7;j++){
      place(0,0,length+.41,width*(1.12-j*.144),y+span*(.63+.055*j),span*.069,j===0?edge:roof);
    }
    place(0,0,length+.56,.38,top,.29,edge);
  }
  for(const [,x,z,w,d,h] of data.galleries)gallery(x,z,w,d,h>=29?23:h===17?10:4,h);
  for(const [,x,z,w,d] of data.libraries){
    const y=x<-60?4:10;
    plinth(x,z,w*.8,d*.65,y,y+1.5);
    gallery(x,z,w*.78,d*.53,y+1.5,y+8.6);
    gallery(x,z,w*.29,d*.91,y+1.5,y+8.1);
  }
  function sanctuary(x,z,h,base,r){
    const height=h-base;
    const shaft=height*.37;
    block(x,base+shaft/2,z,r*1.6,shaft,r*1.6,stone);
    for(let k=0;k<4;k++){
      const a=Math.PI*k/2;
      const wall=(u,v,y,w,t,d,c)=>block(x+u*Math.cos(a)+v*Math.sin(a),y,z-u*Math.sin(a)+v*Math.cos(a),w,t,d,c,a);
      wall(0,r*.85,base+shaft*.48,r*.95,shaft*.96,r*.46,stone);
      wall(0,r*1.084,base+shaft*.34,r*.45,shaft*.68,.12,dark);
      for(const s of [-1,1])wall(s*r*.315,r*1.10,base+shaft*.36,r*.115,shaft*.72,.5,edge);
      for(let j=0;j<6;j++)wall(0,r*1.08,base+shaft*(.75+j*.055),r*(.96-j*.147),shaft*.065,.96,edge);
    }
    // Stepped pediments around the principal doorways.
    for(let k=0;k<4;k++){
      const a=k*Math.PI/2;
      for(let i=0;i<9;i++){
        const radius=r*(.98-.027*i), width=r*(.91-.093*i);
        block(radius*Math.sin(a)+x,base+shaft*(1.04+i*.037),radius*Math.cos(a)+z,width,shaft*.044,.76,i%2?stone:edge,a);
      }
    }
    for(let i=0;i<6;i++){
      const t=i/6, y=base+shaft+(height-shaft)*t;
      const size=r*(1-.82*t**1.7);
      const rise=(height-shaft)/6;
      spires.push([x,y+rise*.5,z,size,rise,size,i%2?roof:stone,Math.PI/8]);
      for(let j=0;j<3;j++){
        const w=size*(1.65-j*.12);
        block(x,y+rise*(.07+j*.11),z,w,rise*.115,w,j===0?edge:roof);
      }
      for(let k=0;k<12;k++){
        const a=k*Math.PI/6,rad=size*.94;
        caps.push([x+rad*Math.cos(a),y+rise*.61,z+rad*Math.sin(a),size*.18,rise*.88,size*.18,stone,a]);
      }
    }
    caps.push([x,h-.5,z,r*.24,1,r*.24,edge,0]);
  }
  for(const [,x,z,,,h] of data.towers)sanctuary(x,z,h,23,h>50?9.3:6.4);
  for(const x of [-114,88])for(const z of [-86,85,0])sanctuary(x,z,z===0?18:15,4,5);
  for(const x of [-65,50])for(const z of [-49,46])sanctuary(x,z,21,10,4.5);

  // Tiled stone grain is applied in metres to avoid stretching one image
  // over an entire enclosure. Batch each shape into a single draw call.
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const g=canvas.getContext('2d');
  g.fillStyle='#756d60';g.fillRect(0,0,512,512);
  for(let j=0;j<12;j++){
    for(let i=-1;i<6;i++){
      const b=194+rand()*58;
      g.fillStyle='rgb('+b+','+b+','+(b*.96)+')';
      g.fillRect((i+j%2*.5)*512/6,j*512/12,84,41);
    }
  }
  for(let i=0;i<34000;i++){
    g.fillStyle=rand()<.65?'#4d45351f':'#f9f5df38';
    g.fillRect(rand()*512,rand()*512,rand()*9,rand()*6);
  }
  function batch(name,geo,items){
    const map=new THREE.CanvasTexture(canvas);
    map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=4;map.colorSpace=THREE.SRGBColorSpace;
    const mat=new THREE.MeshLambertMaterial({map});
    mat.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
        vec3 n=abs(normalize(mat3(instanceMatrix)*normal));
        vMapUv=(n.y>.75?p.xz:vec2(n.x>n.z?p.z:p.x,p.y))/5.;
      `);
    };
    const mesh=new THREE.InstancedMesh(geo,mat,items.length), obj=new THREE.Object3D();
    items.forEach(([x,y,z,w,h,d,tint,a],i)=>{
      obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.y=a;obj.updateMatrix();
      mesh.setMatrixAt(i,obj.matrix);
      mesh.setColorAt(i,new THREE.Color(tint).multiplyScalar(.72+rand()*.38));
    });
    mesh.name=name;group.add(mesh);
  }
  batch('Galleries and terraces',new THREE.BoxGeometry(),boxes);
  batch('Lotus towers',new THREE.CylinderGeometry(.73,1,1,12),spires);
  batch('Finials',new THREE.CylinderGeometry(.46,1,1,8),caps);
  // The original aerial mosaic also carries the grass and paths on the
  // raised outer court. Keep stair treads and the gallery roofs separate.
  const court=new THREE.PlaneGeometry(195,166).rotateX(-Math.PI/2).translate(-13,4.03,-1);
  const surface=new THREE.Mesh(court,new THREE.MeshLambertMaterial({color:0x89815f,map:group.children[0].material.map.clone()}));
  surface.material.map.needsUpdate=true;
  surface.name='Aerial courtyard';
  group.add(surface);
  // Feather contact shadows along the feet of galleries, towers and libraries.
  const contacts=[];
  for(const [,x,z,w,d,h] of data.galleries)contacts.push([x,z,w,d,h>=29?23:h===17?10:4]);
  for(const [,x,z,w,d] of data.libraries)contacts.push([x,z,w*.8,d*.65,x<-60?4:10]);
  for(const [,x,z] of data.towers)contacts.push([x,z,17,17,23]);
  contacts.push([-7,-1,123,104,4],[0,0,71,71,10],[-13,-1,212,180,0]);
  const shadow=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 local,extent;
      void main(){
        extent=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz))*.5;
        local=position.xz*extent*2.;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 local,extent;
      void main(){
        vec2 delta=abs(local)-extent+3.;
        float distanceToWall=length(max(delta,0.));
        gl_FragColor=vec4(.095,.065,.04,.47*(1.-smoothstep(0.,3.,distanceToWall)));
        #include <colorspace_fragment>
      }`
  });
  const feet=new THREE.InstancedMesh(new THREE.PlaneGeometry().rotateX(-Math.PI/2),shadow,contacts.length);
  contacts.forEach(([x,z,w,d,y],i)=>{
    feet.setMatrixAt(i,new THREE.Matrix4().makeScale(w+6,1,d+6).setPosition(x,y+.065,z));
  });
  group.add(feet);
  return group;
}
