import * as THREE from '/lcars/vendor/three.module.js';

// East and south in metres. Mapped perimeter, dome diameter and peripheral
// structures. Arcade spacing, profiles and surface decoration are illustrative.
export function gardenTomb(data,metres,sample){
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
  let mass,dx,dz,width;
  if(data.buildings){
    buildFort(data,g,metres,sample,{box,cyl,dome,kiosk,portal,add,ivory,sandstone,marble,black,shade});
  }else{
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
  mass=new THREE.ExtrudeGeometry(outline,{depth:top-y0,bevelEnabled:false}).rotateX(-Math.PI/2).translate(0,y0,0);
  [dx,dz,width]=data.dome;
  const r=width/2;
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
  }
  const arch=new THREE.Shape();
  arch.moveTo(-.5,0);arch.lineTo(.5,0);arch.lineTo(.5,.54);
  arch.bezierCurveTo(.5,.82,.16,.87,0,1);
  arch.bezierCurveTo(-.16,.87,-.5,.82,-.5,.54);arch.closePath();
  const lathe=rows=>new THREE.LatheGeometry(rows.map(([x,y])=>new THREE.Vector2(x,y)),80);
  const curves=points=>lathe(new THREE.SplineCurve(points.map(([x,y])=>new THREE.Vector2(x,y))).getPoints(44).map(v=>[v.x,v.y]));
  // Scalloped openings keep the colonnades transparent between piers.
  const bay=new THREE.Shape();
  bay.moveTo(-.5,1);bay.lineTo(-.5,.34);
  for(let j=0;j<9;j++){
    const l=Math.PI*(1-j/9),r=l-Math.PI/9,m=(l+r)/2;
    bay.quadraticCurveTo(.57*Math.cos(m),.34+.69*Math.sin(m),.5*Math.cos(r),.34+.6*Math.sin(r));
  }
  bay.lineTo(.5,1);bay.closePath();
  const shapes={
    spandrel:new THREE.ExtrudeGeometry(bay,{depth:1,bevelEnabled:false,curveSegments:4}).translate(0,0,-.5),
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
  if(mass)g.add(new THREE.Mesh(mass,material(wall)));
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
  if(data.buildings)return g;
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

// Mapped walls are segmented to follow the ground. Reconstructed court
// buildings retain level floors and extend down to meet the terrain.
function buildFort(data,g,metres,sample,parts){
  const {box,cyl,dome,kiosk,portal,add,ivory,sandstone,marble,black,shade}=parts;
  const delhi=data.site===231,agra=data.site===251,b=data.buildings;
  g.name=delhi?'Red Fort':agra?'Agra Fort':'Fatehpur Sikri';
  const ground=(x,z)=>sample(x/metres,z/metres)*metres;
  const red=0x95462d,ochre=0xc4764e,cream=0xf6ddaf;
  const pi=Math.PI;
  for(const path of Object.values(data.walls)){
    for(let j=1;j<path.length;j++){
      const [x,z]=path[j-1],[X,Z]=path[j];
      const length=Math.hypot(X-x,Z-z),a=Math.atan2(z-Z,X-x);
      const n=Math.ceil(length/16);
      for(let i=0;i<n;i++){
        const f=(i+.5)/n,u=x+(X-x)*f,v=z+(Z-z)*f;
        const y=ground(u,v),h=delhi?THREE.MathUtils.lerp(25,17,THREE.MathUtils.smoothstep(u,0,465)):18;
        box(u,y+(h-6)/2,v,length/n+.36,h+6,5,red,a);
        box(u,y+h-.79,v,length/n+.41,1.38,5.7,sandstone,a);
        box(u,y+h-2.5,v,length/n+.48,.52,5.5,ochre,a);
        const count=Math.max(1,Math.round(length/n/2.2));
        for(let k=0;k<count;k++){
          const t=(i+(k+.5)/count)/n;
          box(x+(X-x)*t,y+h+.57,z+(Z-z)*t,length/n/count*.71,1.17,4.95,sandstone,a);
        }
      }
    }
  }
  function hall([x,z],w,d,h,col,a=0){
    const y=ground(x,z);
    box(x,y-1,z,w+2,4,d+2,col,a);
    box(x,y+1.26,z,w+2.5,.52,d+2.5,marble,a);
    const nx=Math.round(w/5),nz=Math.round(d/5);
    for(let j=0;j<=nx;j++)for(let k=0;k<=nz;k++){
      const u=(j/nx-.5)*w,v=(k/nz-.5)*d;
      const xx=x+u*Math.cos(a)+v*Math.sin(a),zz=z-u*Math.sin(a)+v*Math.cos(a);
      box(xx,y+h*.51,zz,.74,h,.74,col,a);
      box(xx,y+h-1.73,zz,1.37,.74,1.37,cream,a);
      box(xx,y+1.79,zz,1.18,.62,1.18,col,a);
    }
    box(x,y+h-1,z,w+1.2,1.65,d+1.2,col,a);
    box(x,y+h,z,w+3,.41,d+3,cream,a);
    box(x,y+h+.7,z,w+1.5,1.12,d+1.5,col,a);
    box(x,y+h+1.31,z,w-1,.27,d-1,shade,a);
    const at=(u,v)=>[x+u*Math.cos(a)+v*Math.sin(a),z-u*Math.sin(a)+v*Math.cos(a)];
    for(const side of [-1,1]){
      for(let j=0;j<nz;j++){
        const [xx,zz]=at(side*w/2,((j+.5)/nz-.5)*d);
        add('spandrel',xx,y+1.52,zz,d/nz,h-2,.6,col,a+side*pi/2);
      }
      for(let j=0;j<nx;j++){
        const [xx,zz]=at(((j+.5)/nx-.5)*w,side*d/2);
        add('spandrel',xx,y+1.52,zz,w/nx,h-2,.6,col,a+(side<0?pi:0));
      }
      for(const offset of [-.36,0,.36]){
        const [xx,zz]=at(offset*w,side*d*.46);
        box(xx,y+h+1.64,zz,w*.23,.38,1.65,col,a);
      }
      const [xx,zz]=at(side*w*.46,0);
      box(xx,y+h+1.57,zz,.8,.41,d-1,col,a);
    }
  }
  function gate([x,z],a,h){
    const y=ground(x,z),col=red;
    box(x,y+h/2-2,z,43,h+4,18,col,a);
    for(const side of [1,-1]){
      const xx=x+Math.cos(a)*19*side,zz=z-Math.sin(a)*19*side;
      cyl(xx,y-4,zz,7.4,h+6,sandstone);
      for(const f of [.34,.68,1])cyl(xx,y+h*f,zz,7.94,.69,ochre);
      kiosk(xx,y+h+2,zz,4.87,8.6,red);
      for(let k=0;k<3;k++){
        const u=side*10;
        portal(x+Math.cos(a)*u+Math.sin(a)*9,z-Math.sin(a)*u+Math.cos(a)*9,a,y+k*h/3,5,h/3-.36,.86,sandstone);
      }
    }
    portal(x+Math.sin(a)*9,z+Math.cos(a)*9,a,y,15,h,2.1,sandstone,true);
    for(let j=-3;j<=3;j++)kiosk(x+Math.cos(a)*j*3.42,y+h,z-Math.sin(a)*j*3.42,1.53,4.9,ivory);
  }
  if(delhi){
    gate(b.gate,-pi/2,29);
    gate(b.delhi,0,26);
    const [x,z,w,d]=b.market,y=ground(x,z);
    for(const side of [-1,1]){
      box(x,y+3,z+side*9,w,15,11,red);
      box(x,y+11,z+side*9,w+.5,.8,12,ochre);
    }
    for(let j=-7;j<=7;j++)for(const side of [-1,1]){
      const xx=x+j*6.2;
      portal(xx,z+side*14.5,side===1?0:pi,y,5.6,8.4,.64,red);
      box(xx,y+11.58,z+side*9,5.8,.4,10,red);
    }
    box(x,y+11,z,w,2,9,sandstone);
    for(let i=-5;i<=5;i++)cyl(x+i*8,y+12,z,1.6,.6,cream);
    const [u,v]=b.drum,t=ground(u,v);
    box(u,t+6,v,16,20,31,red);
    for(let i=-2;i<=2;i++)portal(u-8,v+i*6,-pi/2,t,5.7,15,1,ochre);
    hall(b.hall,22,54,12,sandstone,-.04);
    for(const p of [b.private,b.rang,b.khas,b.mumtaz])hall(p,p[2]-2,p[3]-2,9,ivory);
  }else if(agra){
    gate(b.gate,-pi/2,23);
    hall(b.hall,38,60,11,ivory,.19);
    const [x,z]=b.palace;
    const y=ground(x,z),a=.09;
    const at=(u,v)=>[x+u*Math.cos(a)+v*Math.sin(a),z-u*Math.sin(a)+v*Math.cos(a)];
    for(let k=0;k<4;k++){
      const angle=a+k*pi/2;
      const w=k%2?86:80, depth=k%2?40:43;
      const X=x+Math.sin(angle)*(depth-9),Z=z+Math.cos(angle)*(depth-9);
      box(X,y+4,Z,w,17,18,sandstone,angle);
      box(X,y+12.6,Z,w+1,.54,19,cream,angle);
      box(X,y+13.14,Z,w-.4,.65,18,red,angle);
      for(let j=-6;j<=6;j++){
        const u=j*5.65;
        const outerX=X+Math.cos(angle)*u+Math.sin(angle)*9;
        const outerZ=Z-Math.sin(angle)*u+Math.cos(angle)*9;
        if(k!==3||Math.abs(j)>1){
          portal(outerX,outerZ,angle,y+3,4.75,7.3,.7,sandstone);
        }
        for(const sign of [-1,1]){
          box(X+Math.cos(angle)*u+Math.sin(angle)*8.6*sign,y+13.8,Z-Math.sin(angle)*u+Math.cos(angle)*8.6*sign,5.45,1.2,.52,ochre,angle);
        }
        const xx=X+Math.cos(angle)*u-Math.sin(angle)*9;
        const zz=Z-Math.sin(angle)*u-Math.cos(angle)*9;
        portal(xx,zz,angle+pi,y,5.43,10,.87,ochre);
      }
    }
    for(const i of [-1,1])for(const j of [-1,1]){
      const [X,Z]=at(36*i,39*j);kiosk(X,y+13.5,Z,3.65,7,sandstone);
    }
    const [px,pz]=at(-40,0);
    portal(px,pz,a-pi/2,y,17,18,2.6,red,true);
    const [tx,tz]=b.tower,grade=ground(tx,tz);
    cyl(tx,grade-5,tz,10,16,ivory);
    kiosk(tx,grade+11,tz,7,12,marble);
  }else{
    // Jama Masjid precinct. The open court keeps its ground imagery.
    const [x,z,w,d]=b.court;
    for(let k=0;k<4;k++){
      const a=k*pi/2,side=k%2?d:w,distance=(k%2?w:d)/2;
      const count=Math.round(side/5);
      for(let j=0;j<count;j++){
        const u=side*((j+.5)/count-.5);
        if(k===0&&Math.abs(u)<17)continue;
        const X=x+u*Math.cos(a)+(distance+5)*Math.sin(a),Z=z-u*Math.sin(a)+(distance+5)*Math.cos(a);
        box(X,2,Z,side/count+.05,15,10,sandstone,a);
        box(X,9.7,Z,side/count+.08,.6,11,cream,a);
        portal(X-5*Math.sin(a),Z-5*Math.cos(a),a+pi,0,side/count-.05,8.8,.8,red);
      }
    }
    for(const p of [b.north,b.main,b.south]){
      const [X,Z,W]=p;
      box(X,7,Z,21,21,25.4,sandstone);
      box(X,17.7,Z,22,.73,26,cream);
      cyl(X,18,Z,W*.48,3,red);
      dome(X,21,Z,W*.52,p===b.main?10:7,ivory,2);
      portal(X+10.6,Z,pi/2,0,p===b.main?16:12,p===b.main?22:16,1.8,sandstone,true);
    }
    const [tx,tz,tw,td]=b.tomb;
    box(tx,2,tz,tw,10,td,ivory);
    for(let j=-2;j<=2;j++){
      portal(tx+j*2.88,tz+td/2,0,.45,2.6,5.4,.42,ivory);
    }
    box(tx,7,tz,tw+3,.62,td+3,marble);
    dome(tx,7.3,tz,4.4,5.3,ivory,1.6);
    const h=40;
    box(0,h/2-2,-5,38,h+4,14,sandstone);
    portal(0,2,0,0,26,48,2.3,red,true);
    for(const s of [-1,1]){
      cyl(18*s,-3,0,3.2,44,red);
      kiosk(18*s,41,0,3.2,6,marble);
      for(let j=0;j<3;j++)portal(15.6*s,2,0,2+j*11,5.8,10,1.2,ochre);
    }
    for(let j=-6;j<=6;j++)kiosk(j*2.02,48,2,.93,3.3,ivory);
    for(let j=0;j<42;j++){
      box(0,-8.4+.1*j,32-j*.71,30,.2*(j+1),.74,ochre);
      box(0,-8.21+.2*j,32.31-j*.71,30,.064,.13,cream);
    }
  }
}
