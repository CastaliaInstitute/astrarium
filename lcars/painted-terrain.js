import * as THREE from './vendor/three.module.js';

const {clamp,lerp,smoothstep}=THREE.MathUtils;

// Traced in reference-image pixels. Each ridge lists the upper edge of the land
// or water at equal horizontal intervals. The aim point guides the approach.
// Buildings: left, right, foundation, eaves, apex, form, depth in image pixels.
export const studies={
  0:{size:[340,243],ridge:[18,15,10,15,14,17],aim:[129,91],buildings:[
    [73,155,109,45,34,'wall',48],[79,151,78,41,9,'pavilion',44],
    [94,136,55,24,4,'pavilion',32],[3,53,131,93,67,'gable',22],
    [8,38,226,210,197,'gable',20]]},
  1:{size:[340,181],ridge:[55,48,36,43,56,47,25,0,22,70],aim:[177,94]},
  2:{size:[301,340],ridge:[170,159,149,138,126,135,132,125,122],aim:[205,159],buildings:[
    [240,273,132,109,103,'hip',18],[242,247,126,106,101,'spire',5],
    [267,273,127,107,102,'spire',5],[201,210,138,117,98,'spire',8],
    [175,201,152,140,136,'hip',14],[225,251,150,133,125,'hip',16],
    [256,289,142,129,123,'gable',12],[250,282,177,165,157,'hip',13],
    [79,85,203,187,184,'wall',7],[132,139,199,180,177,'wall',7]]},
  3:{size:[340,282],ridge:[170,176,173,178,180,183,174,186,184],aim:[167,197],water:212,buildings:[
    [0,26,191,175,167,'gable',13],[27,48,190,177,170,'gable',12],
    [49,66,191,174,167,'gable',12],[70,77,180,166,155,'spire',7],
    [79,110,191,179,172,'hip',12],[113,134,192,178,171,'gable',14],
    [137,163,205,177,163,'hip',20],[147,152,166,155,144,'spire',6],
    [213,220,190,163,148,'spire',7],[232,258,198,174,161,'hip',17],
    [262,303,208,187,176,'wall',17],[275,285,207,177,157,'spire',10],
    [303,313,206,177,155,'spire',10],[315,334,195,182,177,'hip',11]]},
  4:{size:[340,197],ridge:[53,37,44,13,0,3,18,6,20,50,85],aim:[201,99],buildings:[
    [240,278,171,160,149,'pavilion',16],[211,232,173,164,156,'gable',10]]},
  5:{size:[340,234],ridge:[105,91,126,141,143,137,134,140],aim:[153,146],water:174,buildings:[
    [6,60,152,115,95,'hip',30],[9,39,158,136,115,'gable',19],
    [55,63,127,94,90,'wall',6]]},
  6:{size:[340,234],ridge:[193,183,170,156,136,108,77,49,74,116],aim:[245,97]},
  7:{size:[340,231],ridge:[105,119,137,138,134,131,122,124,134,128],aim:[211,165]},
  8:{size:[340,186],ridge:[56,47,42,61,47,35,28,37,37,24],aim:[196,104]},
  9:{size:[340,158],ridge:[55,61,65,67,68,68,64,58],aim:[181,90],water:68,falls:true},
  10:{size:[340,264],ridge:[115,107,109,104,105,102,111,109],aim:[179,135],water:121,buildings:[
    [72,77,117,77,73,'wall',5],[103,107,107,55,53,'wall',4],
    [125,128,105,59,56,'wall',3]]},
  11:{size:[340,271],ridge:[191,198,191,189,183,176,174,165,158,136,100],aim:[193,207],buildings:[
    [139,161,226,217,210,'gable',12],[163,179,231,219,211,'hip',12],
    [181,203,232,218,209,'gable',13],[190,197,228,207,169,'spire',8],
    [212,230,230,217,209,'gable',14],[232,254,233,221,212,'hip',14],
    [227,260,261,248,239,'gable',18],[261,278,253,239,231,'hip',10],
    [281,303,236,226,219,'gable',12]]},
  12:{size:[340,178],ridge:[66,65,67,69,71,73,70,67,61],aim:[187,94]},
  15:{size:[340,228],ridge:[87,72,37,21,34,148,164,147,171,148,93],aim:[211,150]},
  16:{size:[340,204],ridge:[53,39,33,47,31,39,27,39,42],aim:[205,128]},
  17:{size:[283,340],ridge:[151,163,175,183,186,184,176,168,160],aim:[146,224]},
  18:{size:[340,229],ridge:[95,90,69,76,55,29,20,18,22],aim:[151,146],water:126},
  19:{size:[340,231],ridge:[21,23,25,22,24,26,23,23,24],aim:[160,154]},
  20:{size:[340,254],ridge:[115,125,140,145,139,132,121,110,96],aim:[180,178],water:175},
   21:{size:[340,275],ridge:[38,30,20,22,42,40,32,20,15],aim:[118,158]},
  22:{size:[340,231],ridge:[99,94,90,92,96,88,93,91,85],aim:[184,148],water:157},
  23:{size:[238,340],ridge:[124,120,125,131,137,143,149],aim:[122,235],water:175},
  24:{size:[261,340],ridge:[0,0,8,18,10,0,0],aim:[161,161]},
  25:{size:[340,245],ridge:[20,35,86,108,54,92,114,104,88],aim:[174,153],water:157},
  26:{size:[340,227],ridge:[8,25,93,84,60,72,26,38,12],aim:[188,150],water:168},
  27:{size:[340,235],ridge:[8,33,14,55,44,75,93,54,24],aim:[177,147],water:153},
  28:{size:[340,194],ridge:[45,36,39,49,53,37,31,39,42],aim:[174,108]},
  29:{size:[235,340],ridge:[77,68,56,48,43,49,59,65,60],aim:[123,215]},
  30:{size:[237,340],ridge:[77,69,59,47,45,50,60,69,78],aim:[125,201]},
  31:{size:[340,229],ridge:[87,79,71,75,62,69,79,77,84],aim:[182,149]},
  32:{size:[340,127],ridge:[40,29,14,24,36,29,12,23,33],aim:[182,83],water:93},
  33:{size:[340,252],ridge:[8,5,7,3,6,4,5,7,9],aim:[180,156]}
};

// Tree bases, canopy widths and heights in the same image coordinates.
// Only the study model needs these proxies. The color view retains the painted foliage.
const groves={
  0:[[47,127,24,67],[124,228,43,104],[260,147,30,102],[306,130,25,82]],
  1:[[89,140,12,30],[120,156,17,42],[186,130,14,30],[275,150,20,48]],
  3:[[201,193,18,24],[226,190,9,21]],
  4:[[91,158,15,24],[128,150,12,20],[213,178,15,25],[296,166,22,38]],
  5:[[82,157,37,102],[122,159,57,122],[155,160,39,102],[210,163,28,79],[226,159,13,53]],
  7:[[103,164,26,38],[131,167,20,36],[152,178,18,27],[171,204,24,40],[195,212,21,27]],
  8:[[22,162,35,90],[80,153,32,68],[250,144,24,84],[288,149,37,102],[321,146,33,119]],
  11:[[65,257,30,229],[86,260,23,162],[103,255,21,100],[121,252,18,68]],
  12:[[204,89,28,86],[181,80,9,24],[263,79,17,53],[304,74,14,35]]
};

export function makeLandscape(art,height,id) {
  const study=studies[id];
  const [w,h]=study.size, ratio=art.width/art.height;
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x080a11);
  const texture=new THREE.Texture(art);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.needsUpdate=true;
  const sample=document.createElement('canvas');
  sample.width=sample.height=256;
  const ctx=sample.getContext('2d');
  ctx.filter='blur(3px)';
  ctx.drawImage(height,-3,-3,262,262);
  const depth=ctx.getImageData(0,0,256,256).data;
  const project=(x,y,d)=>[(2*x/w-1)*ratio*d,(1-2*y/h)*d,-d];
  function ridge(x) {
    const s=clamp(x/w,0,.999999)*(study.ridge.length-1), i=Math.floor(s);
    return lerp(study.ridge[i],study.ridge[i+1],s-i);
  }
  // Bilinear sampling avoids terraces from the quantized depth texture.
  function relief(x,y) {
    const u=clamp(x/w*255,0,254.999), v=clamp(y/h*255,0,254.999);
    const a=Math.floor(u), b=Math.floor(v), i=4*(b*256+a);
    return lerp(lerp(depth[i],depth[i+4],u-a),
      lerp(depth[i+1024],depth[i+1028],u-a),v-b)/255;
  }
  const crestDepth=u=>10+1.65*Math.sin(Math.PI*u);
  function range(x,y) {
    if(study.falls && y>=ridge(x) && y<=study.water)
      return lerp(10,crestDepth(x/w),smoothstep(y,ridge(x),study.water));
    const edge=ridge(x);
    if(y<=edge) return 10;
    const f=(y-edge)/(h-edge);
    const value=relief(x,y);
    const terrain=lerp(10/(1+2.55*f),9.4-6.7*value,.42);
    let d=lerp(10,terrain,smoothstep(f,0,.22));
    if(study.water && y>study.water) {
      const t=(y-study.water)/(h-study.water);
      const surface=study.falls ? 8.1-1.1*t-4*smoothstep(t,.26,.95) : 6.6/(1+1.32*t);
      d=lerp(d,surface,smoothstep(t,0,.16));
    }
    return d;
  }
  const parts=[];
  // The watercolor's river and cataract occupy a small, diagonal channel.
  // Keep the original pigment everywhere outside this feathered UV mask.
  const waterTime={value:0}, waterMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const waterEpoch=performance.now();
  function animateHolyCross(material) {
    if(id!==29) return;
    material.customProgramCacheKey=()=> 'holy-cross-water-v1';
    material.onBeforeCompile=shader=>{
      shader.uniforms.waterTime=waterTime;
      shader.fragmentShader='uniform float waterTime;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 p=vMapUv;
        vec2 q=vec2(p.x,1.-p.y);
        float fall=smoothstep(.635,.88,q.y);
        float mid=mix(.525,.86,fall);
        float width=mix(.036,.15,fall);
        float cataract=(1.-smoothstep(width*.70,width,abs(q.x-mid)))
          *smoothstep(.625,.65,q.y)*(1.-smoothstep(.86,.925,q.y));
        float river=(1.-smoothstep(.11,.16,abs(q.x-.49)))
          *smoothstep(.598,.614,q.y)*(1.-smoothstep(.635,.655,q.y));
        float wet=max(cataract,river);
        float t=waterTime;
        float a=sin(85.*q.y-27.*t+13.*sin(47.*(q.x-mid)));
        float b=sin(151.*q.y-39.*t+24.*sin(77.*(q.x-mid)));
        float r=sin(175.*q.y+12.*q.x-9.*t);
        float motion=step(.0001,t);
        vec2 offset=vec2(.0018*a,.0032*(.7*a+.3*b));
        offset=mix(offset,vec2(.001,.0018)*r,river);
        vec4 pigment=texture2D(map,p+wet*motion*offset);
        pigment.rgb*=1.+wet*motion*.045*mix(.7*a+.3*b,r,river);
        diffuseColor*=pigment;
      `);
    };
  }
  function updateHolyCrossWater(){
    if(id===29) waterTime.value=waterMotion.matches?0:(performance.now()-waterEpoch)*.001;
  }
  const details=[],indices=[];
  // Facade relief is batched so windows and cornices cost a single draw call.
  function panel(points) {
    const start=details.length;
    details.push(...points);
    for(let i=2;i<points.length;i++) indices.push(start,start+i-1,start+i);
  }
  function add(name,geometry,color,shade=1) {
    const painted=new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide,toneMapped:false});
    animateHolyCross(painted);
    painted.color.setScalar(shade);
    const clay=new THREE.MeshStandardMaterial({color,flatShading:true,roughness:1,side:THREE.DoubleSide,toneMapped:false});
    const pos=geometry.attributes.position;
    const flat=pos.clone();
    for(let i=0;i<pos.count;i++) {
      const k=-5/pos.getZ(i);
      flat.setXYZ(i,pos.getX(i)*k,pos.getY(i)*k,-5);
    }
    geometry.morphAttributes.position=[flat];
    const mesh=new THREE.Mesh(geometry,painted);
    if(id===29) mesh.onBeforeRender=updateHolyCrossWater;
    mesh.name=name;
    mesh.userData={painted,clay};
    scene.add(mesh);
    parts.push(mesh);
    return mesh;
  }
  // Terrain and sky share a projection seam at the traced skyline.
  function strip(name,top,bottom,rows,color) {
    const cols=192;
    const geo=new THREE.PlaneGeometry(2,2,cols,rows);
    const {position,uv}=geo.attributes;
    for(let i=0;i<position.count;i++){
      const x=w*(i%(cols+1))/cols;
      const y=lerp(top(x),bottom(x),Math.floor(i/(cols+1))/rows);
      position.setXYZ(i,...project(x,y,range(x,y)));
      uv.setXY(i,x/w,1-y/h);
    }
    geo.computeVertexNormals();
    return add(name,geo,color);
  }
  const sky=strip('Sky',()=>0,ridge,8,0x263746);
  const shore=x=>study.water ?? h;
  strip('Relief',ridge,shore,112,0x8eaa92);
  if(study.falls){
    // Church's viewpoint looks across the gorge. Trace the far crest and
    // the diagonal near bank separately so the camera can fly over the drop.
    // Heights are in scene units, reconstructed from the painted perspective.
    const lip=study.water, depthAtLip=10, crest=(1-2*lip/h)*depthAtLip;
    const bottom=crest-5.2, near=x=>h*(.86-.39*Math.pow(x/w,1.52));
    const time={value:0}, motion=matchMedia('(prefers-reduced-motion: reduce)');
    const epoch=performance.now();
    function surface(name,rows,point,shade){
      const cols=144,g=new THREE.PlaneGeometry(1,1,cols,rows);
      const {position,uv}=g.attributes,flowUV=uv.clone();
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
        const u=i/cols,v=j/rows,k=j*(cols+1)+i;
        const [x,y,z,s,t]=point(u,v);
        position.setXYZ(k,x,y,z);
        uv.setXY(k,s,1-t);
        flowUV.setXY(k,u,v);
      }
      g.setAttribute('flowUV',flowUV);
      g.computeVertexNormals();
      const m=add(name,g,0x487682);
      m.onBeforeRender=()=>{time.value=motion.matches?0:(performance.now()-epoch)*.001};
      m.material.customProgramCacheKey=()=>name;
      m.material.onBeforeCompile=shader=>{
        shader.uniforms.seconds=time;
        shader.vertexShader='attribute vec2 flowUV; varying vec2 stream;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nstream=flowUV;');
        shader.fragmentShader='uniform float seconds; varying vec2 stream;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
          vec2 p=vMapUv;
          float u=stream.x,v=stream.y;
          float moving=step(.0001,seconds);
          ${shade}
        `);
      };
    }
    surface('Horseshoe curtain',72,(u,v)=>{
      const d=crestDepth(u)-.68*v-.14*Math.sqrt(v);
      const y=lerp(crest*crestDepth(u)/depthAtLip,bottom,v);
      return [(2*u-1)*ratio*d,y,-d,u,lerp(lip/h,.72,v)];
    },`
      float edge=smoothstep(.015,.08,u)*(1.-smoothstep(.8,.92,u));
      float lane=sin(647.*u)+.73*sin(913.*u)+.43*sin(2467.*u);
      float phase=49.*sqrt(v+.02)-seconds*6.7+lane*2.1;

      float streak=.56*sin(phase)+.32*sin(1.71*phase+u*63.)+.25*sin(lane*2.);
      p.y+=edge*moving*.0035*streak;
      vec3 paint=texture2D(map,p).rgb;
      float mist=smoothstep(.52,.98,v+.085*sin(47.*u+seconds*.9)+.042*sin(118.*u-seconds*1.1));
      paint*=1.+moving*edge*.19*streak;
      diffuseColor.rgb*=mix(paint,vec3(.88,.84,.70),mist*.8*edge);
    `);
    surface('Plunge pool',18,(u,v)=>{
      const d=11.8-11.7*v;
      return [(2*u-1)*ratio*12,bottom,-d,u,.72+.26*v];
    },`
      float ripples=sin(267.*v+sin(u*317.+seconds)+seconds*3.)*.5+sin(u*723.+v*85.-seconds*2.)*.25;
      float plume=.52+.17*sin(62.*u+seconds*.46)+.13*sin(141.*u+v*11.-seconds*.77);
      p.y+=moving*.012*ripples;
      vec3 pool=texture2D(map,p).rgb*vec3(.43,.68,.73)+vec3(.025,.095,.10);
      pool+=.065*ripples;
      diffuseColor.rgb*=mix(pool,vec3(.86,.82,.70),1.-smoothstep(.07,.18+plume*.35,v));
    `);
    // Rapids approach the near rim from the lower right. The rolled edge
    // descends into the basin instead of ending in an open mesh boundary.
    function rim(u){
      return 1.72+7.7*Math.pow(u,3.4);
    }
    const top=u=>(1-2*near(u*w)/h)*rim(u);
    surface('Upper rapids',48,(u,v)=>{
      const d=lerp(rim(u),.63,v);
      const y=top(u)+.15*v+.04*Math.sin(u*66+v*17)*Math.sin(v*Math.PI);
      const x=(2*u-1)*ratio*rim(u);
      return [x,y,-d,.5+.5*x/(ratio*d),.5-.5*y/d];
    },`
      p=1.-abs(mod(p,2.)-1.);
      float wave=sin(58.*v+seconds*3.8+sin(u*35.))+.35*sin(109.*v+seconds*6.+u*53.);
      float wet=smoothstep(.01,.10,v)*(1.-smoothstep(.77,1.,v));
      p+=moving*wet*vec2(.005,-.006)*wave;
      diffuseColor.rgb*=texture2D(map,p).rgb*(1.+moving*.095*wave*wet);
    `);
    surface('Near spillway',28,(u,v)=>{
      const d=rim(u)+.4*Math.sqrt(v);
      return [(2*u-1)*ratio*rim(u),lerp(top(u),bottom,v),-d,u,lerp(near(u*w)/h,.65,v)];
    },`
      p.y+=moving*.005*sin(24.*sqrt(v+.01)-seconds*5.+u*87.);
      diffuseColor.rgb*=mix(texture2D(map,p).rgb,vec3(.72,.82,.77),.36);
    `);
  }else if(study.water){
    const water=strip('Water',shore,()=>h,48,0x477e9b);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const time={value:0},epoch=performance.now();
    water.onBeforeRender=()=>{time.value=reduced.matches?0:(performance.now()-epoch)*.001};
    water.material.onBeforeCompile=shader=>{
      shader.uniforms.flow=time;
      shader.fragmentShader='uniform float flow;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 p=vMapUv;
        float edge=smoothstep(.0,.025,min(min(p.x,1.-p.x),min(p.y,${(1-study.water/h).toFixed(6)}-p.y)));
        float wave=dot(p,vec2(43.,137.));
        p+=edge*(sin(wave-flow*2.)-sin(wave))*vec2(0.003,0.0008);
        diffuseColor*=texture2D(map,p);
      `);
    };
  }

  // Closed solids. Project front faces onto the painting, carry the facade
  // palette around unseen side walls, and build a separate roof volume.
  function solid(name,vertices,faces,color,shade) {
    const geo=new THREE.BufferGeometry(), coords=[],uv=[];
    for(const [x,y,d] of vertices){
      coords.push(...project(x,y,d));
      uv.push(x/w,1-y/h);
    }
    geo.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    geo.setIndex(typeof faces[0]==='number' ? faces : faces.flatMap(([a,b,c,d])=>d===undefined?[a,b,c]:[a,b,c,a,c,d]));
    geo.computeVertexNormals();
    add(name,geo,color,shade);
  }
  const boxFaces=[[0,1,2,3],[4,7,6,5],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]];
  for(const [l,r,base,eave,peak,kind,span] of study.buildings||[]) {
    const mid=(l+r)/2;
    const d=range(mid,base)*.94;
    const back=d+span*2*d/h;
    const width=r-l, rise=base-eave;
    // Constant world X and Y along the depth of a building.
    const point=(x,y,z)=>[w/2+(x-w/2)*d/z,h/2+(y-h/2)*d/z,z];
    const ring=(a,b,y)=>[point(a,y,d),point(b,y,d),point(b,y,back),point(a,y,back)];
    const floor=base+Math.min(6,(base-eave)*.3);
    solid('Masonry',[...ring(l,r,floor),...ring(l,r,eave)],boxFaces,0xe6bb83,.99);
    if (width>5 && rise>5) {
      const front=d-.012;
      const opening=(cx,y,rx,ht)=>{
        const arch=[[cx-rx,y,front]];
        for(let j=0;j<=8;j++) {
          const a=j*Math.PI/8;
          arch.push([cx-rx*Math.cos(a),y-ht+rx-rx*Math.sin(a),front]);
        }
        arch.push([cx+rx,y,front]);
        panel(arch);
      };
      const bays=kind==='spire'?1:Math.max(2,Math.min(7,Math.round(width/7)));
      const rows=rise>20?2:1;
      const bay=width/bays;
      const gate=(id===3 && l===137)||(id===0 && l===73);
      for(let row=0;row<rows;row++) for(let col=0;col<bays;col++){
        if(gate && row>0 && Math.abs(col+.5-bays/2)<1.35)continue;
        opening(l+(col+.5)*bay,eave+rise*(row+.67)/rows,
          Math.min(bay*.19,rise*.095),Math.min(rise*.36/rows,bay*.76));
      }
      if(gate || (width>=12 && kind!=='wall')) opening(mid,base,width*(gate?.13:.062),rise*(gate?.46:.28));
      const trim=Math.min(1.2,rise*.08);
      panel([[l,eave,front],[r,eave,front],[r,eave+trim,front],[l,eave+trim,front]]);
      if(kind==='pavilion')for(let j=0;j<=bays;j++) {
        const x=l+bay*j;
        panel([[x-.7,eave,front],[x+.7,eave,front],[x+.7,base,front],[x-.7,base,front]]);
      }
    }
    const overhang=(r-l)*(kind==='pavilion'?.16:.04);
    const roof=ring(l-overhang,r+overhang,eave);
    if(kind==='spire'){
      roof.push(point(mid,peak,(d+back)/2));
      solid('Spire',roof,[[0,1,2,3],[0,4,1],[1,4,2],[2,4,3],[3,4,0]],0x914c39,.94);
    } else {
      const inset=(r-l)*(kind==='gable'?.46:kind==='wall'?0:.22);
      const z=kind==='gable'?d:(d+back)/2;
      roof.push(point(l+inset,peak,z),point(r-inset,peak,kind==='gable'?back:z));
      const faces=kind==='gable'?[[0,1,2,3],[0,4,1],[1,4,5,2],[2,5,3],[3,5,4,0]]:
        [[0,1,2,3],[0,4,5,1],[1,5,2],[2,5,4,3],[3,4,0]];
      solid('Roof',roof,faces,0xb36647,.96);
    }
  }
  if(details.length) solid('Arched openings and trim',details,indices,0x453c37,.85);


  if(id===7) {
    // The painted river follows the old bend before the 1840 cutoff.
    const line=new THREE.CatmullRomCurve3([
      [148,151,1],[183,151,1.3],[230,152,1.7],[266,159,2.5],
      [270,165,3],[255,171,3],[220,176,4],[207,185,5],[227,196,6],
      [265,205,7],[304,223,10],[313,231,11]
    ].map(v=>new THREE.Vector3(...v)));
    const ribbon=[],faces=[];
    for(let i=0;i<=180;i++) {
      const p=line.getPoint(i/180), dir=line.getTangent(i/180);
      const across=24;
      for(let j=0;j<=across;j++) {
        const side=2*j/across-1;
        const x=p.x+side*dir.y*p.z, y=Math.min(h,p.y-side*dir.x*p.z);
        ribbon.push([x,y,range(x,y)-.074]);
        if(i && j) {
          const last=ribbon.length-1;
          faces.push([last-across-2,last-across-1,last,last-1]);
        }
      }

    }
    solid('Connecticut River',ribbon,faces,0x4b899f,1);
  }
  const crowns=[],bark=[],leaves=[],trunks=[];
  for (const [x,y,width,tall] of groves[id]||[]) {
    const d=range(x,y), radius=d*width/h, height=2*d*tall/h;
    const [cx,cy]=project(x,y,d);
    function band(points,faces,fractions) {
      const start=points.length;
      for(const [level,scale] of fractions) {
        for(let j=0;j<8;j++) {
          const angle=j*Math.PI/4+level*.46;
          const z=d+Math.sin(angle)*radius*scale;
          const px=cx+Math.cos(angle)*radius*scale;
          points.push([(1+px/(ratio*z))*w/2,(1-(cy+level*height)/z)*h/2,z]);
        }
      }
      for(let i=start;i<points.length-8;i++) {
        const next=(i-start)%8===7?i-7:i+1;
        faces.push([i,next,next+8,i+8]);
      }
    }
    band(bark,trunks,[[-.035,.085],[.61,.045]]);
    band(crowns,leaves,id===11?[[.01,.6],[.23,1],[.76,.36],[1,.01]]:
      [[.28,.05],[.43,.78],[.63,1],[.87,.63],[1,.01]]);
  }
  if(crowns.length) {
    solid('Canopies',crowns,leaves,0x426e57,1);
    solid('Trunks',bark,trunks,0x795d47,1);
    for(const mesh of parts.slice(-2)) {
      mesh.userData.studyOnly=true;
      mesh.visible=false;
    }
  }
  const original=new THREE.Mesh(new THREE.PlaneGeometry(10*ratio,10),
    new THREE.MeshBasicMaterial({map:texture,toneMapped:false,transparent:true,depthTest:false}));
  animateHolyCross(original.material);
  if(id===29) original.onBeforeRender=updateHolyCrossWater;
  original.position.z=-5;
  original.renderOrder=20;
  scene.add(original);
  const sun=new THREE.DirectionalLight(0xffefd3,2.3);
  sun.position.set(-5,9,4);
  scene.add(sun,new THREE.HemisphereLight(0xe8efff,0x786755,1.45));
  function expand(amount) {
    for (const m of parts) m.morphTargetInfluences[0]=1-amount;
  }
  function model(enabled) {
    for(const m of parts) {
      m.material=enabled?m.userData.clay:m.userData.painted;
      if(m.userData.studyOnly) m.visible=enabled;
    }
    sky.visible=!enabled;
    scene.background.set(enabled?0x192533:0x080a11);
  }
  function dispose() {
    for(const m of parts) {
      m.geometry.dispose();
      m.userData.clay.dispose();
      m.userData.painted.dispose();
    }
    original.geometry.dispose();
    original.material.dispose();
    texture.dispose();
  }
  const [ax,ay]=study.aim;
  // Broader views for large gatehouses, tighter views for distant villages.
  const framing=({0:2.2,2:1.35,3:1.35,5:1.55,7:1.6,11:1.25})[id]??1.25;
  return {scene,original,falls:study.falls,ratio,framing,model,expand,dispose,aim:[2*ax/w-1,1-2*ay/h],center:new THREE.Vector3(...project(ax,ay,range(ax,ay)))};
}
