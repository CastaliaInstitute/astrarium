import * as THREE from '/lcars/vendor/three.module.js';

// East and south in metres. Mapped perimeter, dome diameter and peripheral
// structures. Arcade spacing, profiles and surface decoration are illustrative.
export function gardenTomb(data,metres){
  const taj=data.site===252,g=new THREE.Group();
  g.name=taj?'Taj Mahal':'Humayun’s Tomb';
  g.userData.ownMaterials=true;
  g.scale.setScalar(1/metres);
  const ivory=0xfffaec,sandstone=0xaa5035,shade=0x64544b,black=0x302829,
    brass=0x946c3a,marble=0xefe4ce,wall=taj?ivory:sandstone,cap=taj?marble:ivory;
  const y0=taj?6.7:7,top=taj?30:20;
  const TAU=Math.PI*2, groups=new Map(),obj=new THREE.Object3D();
  function add(type,x,y,z,w,h,d,c,a=0){
    if(!groups.has(type))groups.set(type,[]);
    groups.get(type).push([x,y,z,w,h,d,c,a]);
  }
  const box=(...v)=>add('stone',...v);
  const cyl=(x,y,z,r,h,col)=>add('drum',x,y+h/2,z,r,h,r,col);
  function dome(x,y,z,r,h,colour,point){
    add(taj?'onion':'bulb',x,y,z,r,h,r,colour);
    for(const k of [0,.042])cyl(x,y+k*h,z,r*(taj?.88:.98),h*.025,cap);
    cyl(x,y+h*.94,z,r*.17,h*.06,brass);
    cyl(x,y+h,z,r*.029,point,brass);
    for(const f of [.14,.45,.7])add('bead',x,y+h+point*f,z,r*.066,point*.094,r*.066,brass);
  }
  function kiosk(x,y,z,r,h,c){
    cyl(x,y,z,r*1.12,.075*h,c);
    for(let i=0;i<8;i++){
      const a=i*TAU/8;
      cyl(x+r*.84*Math.cos(a),y,z+r*.84*Math.sin(a),r*.092,h*.54,c);
    }
    cyl(x,y+h*.51,z,r*1.21,h*.048,cap);
    cyl(x,y+h*.558,z,r,h*.056,c);
    dome(x,y+h*.614,z,r,h*.386,taj?ivory:c,h*.18);
  }
  // Local +z is out of the facade. The recess, frame, intrados and inner
  // screen have distinct depth so they read from oblique angles as well.
  function portal(x,z,a,y,w,h,depth,colour,main=false){
    const place=(kind,u,v,j,W,H,D,c)=>add(kind,x+Math.cos(a)*u+Math.sin(a)*j,y+v,z-Math.sin(a)*u+Math.cos(a)*j,W,H,D,c,a);
    const border=main?.067:.055;
    place('stone',0,h*.5,depth*.44,w,h,depth*.9,colour);
    place('arch',0,.012*h,depth*.91,w*.81,h*.905,1,main?shade:0x78675b);
    place('arch',0,.014*h,depth*.92,w*.71,h*.82,1,main?0x917c67:black);
    for(const s of [-1,1]){
      place('stone',s*w*.455,h*.5,depth,w*border,h,depth*.27,cap);
      place('stone',s*w*.41,h*.46,depth*1.14,w*.016,h*.92,.055,main?black:marble);
    }
    place('stone',0,h*.976,depth,w*1.02,h*.05,depth*.42,cap);
    place('stone',0,h*.92,depth*1.14,w*.83,h*.016,.055,main?black:marble);
    if(!main && h>6){
      place('arch',0,0,depth*.946,w*.45,h*.61,1,shade);
      place('arch',0,0,depth*.963,w*.34,h*.54,1,0x3f342b);
      for(let k=-2;k<=2;k++)place('stone',k*w*.054,h*.19,depth*.99,.06,h*.37,.06,marble);
      for(let k=1;k<=5;k++)place('stone',0,h*k*.064,depth,.31*w,.065,.07,marble);
    }
    if(main){
      place('arch',0,0,depth*.94,w*.42,h*.52,1,ivory);
      place('arch',0,0,depth*.96,w*.355,h*.475,1,black);
      if(taj)for(let i=-5;i<=5;i++)place('stone',i*w*.029,h*.16,depth*.98,.096,h*.32,.1,marble);
      if(taj)for(let i=1;i<9;i++)place('stone',0,h*i*.035,depth,.32*w,.1,.1,marble);
      for(const s of [-1,1]){
        const dx=s*w*.473;
        cyl(x+Math.cos(a)*dx+Math.sin(a)*depth,y+h,z-Math.sin(a)*dx+Math.cos(a)*depth,w*.022,h*.13,cap);
      }
    }
  }
  const foundation=taj?48:47;
  box(0,(y0-4)/2,0,foundation*2,y0+4,foundation*2,wall);
  box(0,y0-.27,0,foundation*2+1,.58,foundation*2+1,cap);
  for(let i=0;i<4;i++){
    const a=i*TAU/4,s=Math.sin(a),c=Math.cos(a);
    const side=(u,v)=>[u*c+v*s,-u*s+v*c];
    if(!taj){
      for(let j=-8;j<=8;j++){
        const [x,z]=side(j*5.27,foundation);
        portal(x,z,a,.34,4.75,5.82,.37,sandstone);
      }
      for(let j=0;j<27;j++){
        const [x,z]=side(0,foundation+(27-j)*.33);
        box(x,.12*j,z,5.5,.24*(j+1),.35,marble,a);
      }
    }
    const depth=taj?28.7:23;
    const [x,z]=side(0,depth);
    portal(x,z,a,y0,taj?18.6:15.3,top-y0+(taj?2.25:3.3),taj?3.1:4.7,wall,true);
    for(const sign of [-1,1]){
      for(let row=0;row<2;row++){
        const [px,pz]=side(sign*(taj?15.3:16.3),taj?28.65:25.85);
        const h=(top-y0)/2;
        portal(px,pz,a,y0+row*h,taj?10.3:9.6,h-.38,1.05,wall);
      }
    }
    const [cx,cz]=side(taj?25:23.6,taj?25:23.6);
    for(let row=0;row<2;row++)portal(cx,cz,a+TAU/8,y0+row*(top-y0)/2,taj?8.7:4.7,(top-y0)/2-.6,.85,wall);
  }
  const outline=new THREE.Shape(data.body.map(([x,z])=>new THREE.Vector2(x,-z)));
  const mass=new THREE.ExtrudeGeometry(outline,{depth:top-y0,bevelEnabled:false}).rotateX(-Math.PI/2).translate(0,y0,0);
  const [dx,dz,width]=data.dome,r=width/2;
  cyl(dx,top,dz,r*.9,taj?9:6,taj?marble:sandstone);
  for(let i=0;i<3;i++)cyl(dx,top+i*.55,dz,r*(1-.033*i),.32,cap);
  dome(dx,taj?39:26,dz,r,taj?23:16.5,ivory,taj?6:3);
  if(taj){
    for(const [x,z,w] of data.corners){
      const radius=w*.54;
      cyl(x,0,z,radius*1.33,y0,marble);
      add('minaret',x,y0+17,z,radius,34,radius,ivory);
      for(let j=1;j<=3;j++){
        const y=y0+11*j;
        cyl(x,y-.37,z,radius*(1.29-.09*j),.32,shade);
        cyl(x,y,z,radius*(1.34-.09*j),.67,marble);
        cyl(x,y+.7,z,radius*(1.38-.09*j),.19,ivory);
      }
      kiosk(x,y0+34,z,radius*.82,6.5,ivory);
    }
    for(const a of [-1,1])for(const b of [-1,1])kiosk(16.2*a,top,16.2*b,5.9,13,ivory);
    for(const [x,z,w,d] of data.other){
      box(x,5,z,w,18,d,sandstone);
      box(x,14,z,w+1,.72,d+1,marble);
      const side=x<0?1:-1;
      for(let j=-2;j<=2;j++)portal(x+side*w/2,z+j*10,side*TAU/4,0,j===0?12:8.5,j===0?19:12,1.8,sandstone,j===0);
      for(let j=-1;j<=1;j++)dome(x,14.4,z+j*17,j?6.7:8,j?8:11,ivory,2);
      for(const a of [-1,1])for(const b of [-1,1])kiosk(x+a*(w/2-1),14,z+b*(d/2-1),2,6,sandstone);
    }
  }else{
    for(const [x,z,w] of data.corners)kiosk(x,top,z,w*.55,7.9,sandstone);
    for(const [x,z,w] of data.other)kiosk(x,top,z,w*.59,5.5,ivory);
  }
  const arch=new THREE.Shape();
  arch.moveTo(-.5,0);arch.lineTo(.5,0);arch.lineTo(.5,.54);
  arch.bezierCurveTo(.5,.82,.16,.87,0,1);
  arch.bezierCurveTo(-.16,.87,-.5,.82,-.5,.54);arch.closePath();
  const lathe=rows=>new THREE.LatheGeometry(rows.map(([x,y])=>new THREE.Vector2(x,y)),80);
  const curves=points=>lathe(new THREE.SplineCurve(points.map(([x,y])=>new THREE.Vector2(x,y))).getPoints(44).map(v=>[v.x,v.y]));
  const shapes={
    stone:new THREE.BoxGeometry(),arch:new THREE.ShapeGeometry(arch,14),
    drum:new THREE.CylinderGeometry(1,1,1,48),bead:new THREE.SphereGeometry(1,12,8),
    minaret:new THREE.CylinderGeometry(.68,1,1,40),
    onion:curves([[.84,0],[.98,.21],[1,.38],[.91,.59],[.66,.77],[.29,.91],[.09,.988],[0,1]]),
    bulb:curves([[.95,0],[1,.2],[.94,.45],[.73,.7],[.4,.88],[.1,.99],[0,1]])
  };
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');
  let seed=data.site;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  ctx.fillStyle='#cabda9';ctx.fillRect(0,0,512,512);
  for(let y=0;y<8;y++)for(let x=-1;x<4;x++){
    const shade=Math.floor(231+24*rand());
    ctx.fillStyle='rgb('+shade+','+shade+','+shade+')';
    ctx.fillRect(x*128+(y%2)*64,64*y,127,63);
  }
  for(let j=0;j<15000;j++){
    ctx.fillStyle=rand()<.5?'#98867818':'#ffffff44';
    ctx.fillRect(512*rand(),512*rand(),rand()*12,rand()*3);
  }
  function material(c=0xffffff){
    const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
    map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=4;
    return new THREE.MeshLambertMaterial({map,color:c,side:THREE.DoubleSide});
  }
  g.add(new THREE.Mesh(mass,material(wall)));
  for(const [name,items] of groups){
    const mat=material();
    mat.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
        vec3 n=abs(normalize(mat3(instanceMatrix)*normal));
        vMapUv=(n.y>.75?p.xz:vec2(n.x>n.z?p.z:p.x,p.y))/7.;
      `);
    };
    const mesh=new THREE.InstancedMesh(shapes[name],mat,items.length);
    mesh.name=name;
    items.forEach(([x,y,z,w,h,d,c,a],i)=>{
      obj.position.set(x,y,z);obj.rotation.y=a;obj.scale.set(w,h,d);
      obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);
      mesh.setColorAt(i,new THREE.Color(c).multiplyScalar(.89+rand()*.11));
    });
    g.add(mesh);
  }
  for(const key in shapes)if(!groups.has(key))shapes[key].dispose();
  if(!taj && data.lattice){
    // Nina Garman's CC0 rendering of the central mihrab jali.
    const tex=new THREE.Texture(data.lattice);
    tex.colorSpace=THREE.SRGBColorSpace;tex.needsUpdate=true;
    const screen=new THREE.Mesh(new THREE.PlaneGeometry(4.95,7.7),
      new THREE.MeshLambertMaterial({map:tex,alphaTest:.4}));
    screen.position.set(0,y0+3.86,27.65);
    screen.name='Mihrab jali';
    g.add(screen);
  }
  // Local contact shading keeps small pavilions grounded even on devices
  // without a shadow map. These planes follow the flat model terraces.
  const areas=[[0,y0+.05,0,taj?56:51,taj?56:51],[dx,top+.02,dz,width*.79,width*.79]];
  for(const [x,z,w] of data.corners)areas.push([x,taj?y0+.05:top+.02,z,w,w]);
  if(taj)for(const [x,z,w,d] of data.other)areas.push([x,.07,z,w,d]);
  const contact=new THREE.ShaderMaterial({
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
        vec2 delta=abs(local)-extent+4.;
        gl_FragColor=vec4(.055,.037,.022,.49*(1.-smoothstep(0.,4.,length(max(delta,0.)))));
        #include <colorspace_fragment>
      }`
  });
  const shadows=new THREE.InstancedMesh(new THREE.PlaneGeometry().rotateX(-Math.PI/2),contact,areas.length);
  areas.forEach(([x,y,z,w,d],i)=>shadows.setMatrixAt(i,new THREE.Matrix4().makeScale(w+8,1,d+8).setPosition(x,y,z)));
  g.add(shadows);
  return g;
}
