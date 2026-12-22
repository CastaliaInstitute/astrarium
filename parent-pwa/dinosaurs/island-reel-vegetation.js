import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { reelGroundHeight } from './island-reel-walk.js';
import * as THREE from '../vendor/three.module.js';
import { ellipse, hash, lagoon, landscape, nearParkRoad, noise, riverDistance, smooth, terrainSize } from './island-geography.js';

const turn = Math.PI * 2;
const colors = new THREE.Color();

export function createCanopyShade(footprintScale) {
  const resolution=320;
  const data=new Uint8Array(resolution*resolution*2);
  const texture=new THREE.DataTexture(data,resolution,resolution,THREE.RGFormat);
  texture.magFilter=texture.minFilter=THREE.LinearFilter;
  texture.unpackAlignment=1;
  const atlas={value:texture};
  const worldSize={value:terrainSize*footprintScale};
  return {
    add(x,z,radius,top){
      const cells=resolution/terrainSize;
      const cx=(x+terrainSize*.5)*cells-.5, cz=(z+terrainSize*.5)*cells-.5;
      const reach=radius*cells;
      const height=Math.min(255,Math.round(top*255/160));
      for(let row=Math.max(0,Math.ceil(cz-reach));row<=Math.min(resolution-1,cz+reach);row++){
        for(let col=Math.max(0,Math.ceil(cx-reach));col<=Math.min(resolution-1,cx+reach);col++){
          const amount=1-smooth(Math.hypot(col-cx,row-cz)/reach,.20,1);
          if(amount<=0)continue;
          const slot=2*(row*resolution+col);
          data[slot]=Math.round(data[slot]+(255-data[slot])*amount*.69);
          data[slot+1]=Math.max(data[slot+1],height);
        }
      }
    },
    finish(){texture.needsUpdate=true;},
    apply(material){
      const prepare=material.onBeforeCompile.bind(material);
      const cacheKey=material.customProgramCacheKey();
      material.customProgramCacheKey=()=>cacheKey+':canopy-shade';
      material.onBeforeCompile=shader=>{
        prepare(shader);
        shader.uniforms.canopyAtlas=atlas;
        shader.uniforms.canopyWorldSize=worldSize;
        shader.vertexShader='varying vec3 canopyPoint;\n'+shader.vertexShader.replace(
          '#include <project_vertex>',`#include <project_vertex>
          vec4 canopyVertex=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            canopyVertex=instanceMatrix*canopyVertex;
          #endif
          canopyPoint=(modelMatrix*canopyVertex).xyz;
        `);
        shader.fragmentShader=`varying vec3 canopyPoint;
          uniform sampler2D canopyAtlas;
          uniform float canopyWorldSize;
        `+shader.fragmentShader.replace('#include <aomap_fragment>',`#include <aomap_fragment>
          vec2 crown=texture2D(canopyAtlas,canopyPoint.xz/canopyWorldSize+.5).rg;
          float below=1.-smoothstep(-1.,3.,canopyPoint.y-crown.g*160.);
          float canopyCover=crown.r*below;
          reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(.64,.71,.57),canopyCover);
          reflectedLight.indirectSpecular*=1.-canopyCover*.45;
        `);
      };
    },
  };
}

function geometryFromPoints(positions, colors) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  if (colors) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function crownTemplate(kind,interactive,distant=false) {
  const positions=[], shades=[];
  const form=kind%3;
  const spread=[1.04,.80,1.29][form], height=[.80,1.18,.70][form];
  const lean=new THREE.Vector2(Math.cos(kind*2.4),Math.sin(kind*2.4)).multiplyScalar(.17);
  const axis=new THREE.Vector3(), cross=new THREE.Vector3(), shoulder=new THREE.Vector3();
  const leafBase=new THREE.Vector3(), root=new THREE.Vector3(), branchEnd=new THREE.Vector3();
  const twig=new THREE.Vector3(), fork=new THREE.Vector3();
  const branchPoints=[];
  function triangle(a,b,c,tone){
    positions.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
    shades.push(tone,tone,tone,tone*.92,tone*.98,tone*.91,tone,tone,tone);
  }
  for(let branch=0;branch<14;branch++){
    const azimuth=branch*2.399963+kind*.73+(hash(branch,101+kind)-.5)*.93;
    const level=(branch+.24+.53*hash(branch,117+kind))/14;
    const asymmetry=1+.22*Math.cos(azimuth-kind*1.3)+.12*Math.cos(azimuth*3+kind);
    const radius=spread*Math.sin(level*Math.PI)**.62*asymmetry*(.64+.42*hash(branch,37+kind));
    root.set(lean.x*level,-.84+level*.81,lean.y*level);
    branchEnd.set(root.x+Math.cos(azimuth)*radius,height*(level*1.4-.34)
      +(hash(branch,125+kind)-.5)*.36,root.z+Math.sin(azimuth)*radius);
    branchPoints.push(root.clone(),branchEnd.clone());
    for(let cluster=0;cluster<4;cluster++){
      const index=branch*4+cluster;
      const anchor=.47+cluster*.16;
      const side=cluster%2===0?1:-1;
      fork.copy(root).lerp(branchEnd,anchor);
      const forkLength=(.18+.25*hash(index,141+kind))*Math.sqrt(spread);
      twig.copy(fork);
      twig.x+=Math.cos(azimuth+side*1.19)*forkLength;
      twig.z+=Math.sin(azimuth+side*1.19)*forkLength;
      twig.y+=.07+.17*hash(index,162+kind);
      if(cluster<3)branchPoints.push(fork.clone(),twig.clone());
      for(let leaflet=0;leaflet<(distant?3:interactive?6:11);leaflet++){
        const i=index*11+leaflet;
        const u=.35+.78*hash(i,kind+51);
        const phi=leaflet*2.399963+branch;
        const scatter=.042+.21*hash(i,99);
        const rise=(hash(i,344)-.46)*scatter*2.1;
        leafBase.copy(fork).lerp(twig,u);
        leafBase.x+=Math.cos(phi)*scatter;
        leafBase.y+=rise;
        leafBase.z+=Math.sin(phi)*scatter;
        const heading=phi*.76+azimuth*.24;
        axis.set(Math.cos(heading),.62*(hash(i,162)-.3),Math.sin(heading)).normalize();
        cross.set(-axis.z,.43*(2*hash(i,133)-1),axis.x).normalize();
        const length=(.109+.154*hash(i,81))*(distant?1.72:interactive?1.22:1);
        const width=length*(.19+.16*hash(i,46));
        shoulder.copy(leafBase).addScaledVector(axis,length*.32);
        const lowerLeft=shoulder.clone().addScaledVector(cross,width);
        const lowerRight=shoulder.clone().addScaledVector(cross,-width);
        const upper=leafBase.clone().addScaledVector(axis,length*.69);
        upper.y-=length*.024;
        const upperLeft=upper.clone().addScaledVector(cross,width*.75);
        const upperRight=upper.clone().addScaledVector(cross,-width*.78);
        const mid=shoulder.clone().lerp(upper,.5);
        mid.y+=length*.078;
        const tip=leafBase.clone().addScaledVector(axis,length);
        tip.y-=length*.12;
        const light=.52+.35*hash(i,238)+level*.18;
        if(distant){
          triangle(leafBase,lowerLeft,tip,light);
          triangle(leafBase,tip,lowerRight,light*.89);
          continue;
        }
        triangle(leafBase,lowerLeft,mid,light*.91);
        triangle(lowerLeft,upperLeft,mid,light);
        triangle(upperLeft,tip,mid,light*.96);
        triangle(leafBase,mid,lowerRight,light*.86);
        triangle(lowerRight,mid,upperRight,light*.91);
        triangle(mid,tip,upperRight,light*.95);
      }
    }
  }
  const branches=[];
  const transform=new THREE.Matrix4(), rotation=new THREE.Quaternion();
  const branchCylinder=new THREE.CylinderGeometry(.011,.032,1,5,1,true).toNonIndexed();
  const twigCylinder=new THREE.CylinderGeometry(.0025,.008,1,3,1,true).toNonIndexed();
  for(let i=0;i<branchPoints.length;i+=2){
    const from=branchPoints[i],to=branchPoints[i+1];
    axis.subVectors(to,from);
    const length=axis.length();
    rotation.setFromUnitVectors(THREE.Object3D.DEFAULT_UP,axis.normalize());
    transform.compose(shoulder.copy(from).lerp(to,.5),rotation,cross.set(1,length,1));
    const vertices=(i%8===0?branchCylinder:twigCylinder).attributes.position;
    for(let j=0;j<vertices.count;j++){
      leafBase.fromBufferAttribute(vertices,j).applyMatrix4(transform);
      branches.push(leafBase.x,leafBase.y,leafBase.z);
    }
  }
  branchCylinder.dispose();
  twigCylinder.dispose();
  return {foliage:geometryFromPoints(positions,shades),branches:geometryFromPoints(branches)};
}

function palmTrunk() {
  const positions = [];
  const point = (u, a) => {
    const r = .063*(1-.48*u)*(.94+.06*Math.cos(u*64));
    return [u*u*.24+r*Math.cos(a),u,r*Math.sin(a)];
  };
  for(let row=0;row<13;row++){
    for(let side=0;side<7;side++){
      const a=side/7*turn, b=(side+1)/7*turn;
      const u=row/13, v=(row+1)/13;
      positions.push(...point(u,a),...point(v,b),...point(u,b),...point(u,a),...point(v,a),...point(v,b));
    }
  }
  return geometryFromPoints(positions);
}

function palmFronds(seed) {
  const points=[], tint=[];
  const triangle = (a,b,c,shade) => {
    points.push(...a,...b,...c);
    tint.push(shade,shade,shade,shade,shade,shade,shade,shade,shade);
  };
  for(let leaf=0;leaf<10;leaf++){
    const angle = leaf*2.399 + seed*.7;
    const cosine = Math.cos(angle), sine = Math.sin(angle);
    const length = .38 + hash(leaf,seed+9)*.22;
    const arch = .20 + hash(leaf,seed+12)*.19;
    const place = (u, feather=0, trail=0) => [
      .24+cosine*(u*length+trail)-sine*feather,
      1+arch*Math.sin(u*Math.PI*.93)-.34*u*u,
      sine*(u*length+trail)+cosine*feather,
    ];
    for(let i=0;i<10;i++){
      const u=.13+.081*i;
      const spread=(.145*(Math.sin(Math.PI*u)**.68))*(1-.25*u);
      for(const sign of [-1,1]){
        const a=place(u), b=place(u+.043), tip=place(u+.071,spread*sign,.033);
        tip[1] -= .042 + .032*u;
        const fold=place(u+.055,spread*sign*.64,.011);
        fold[1]-=.011;
        const tone=.7+.27*hash(i,leaf+seed);
        triangle(a,b,fold,tone);
        triangle(b,tip,fold,tone*.84);
      }
    }
  }
  return geometryFromPoints(points,tint);
}

export function transmitLeafLight(material, transmission, rain) {
  const prepare=material.onBeforeCompile.bind(material);
  const cacheKey=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>cacheKey+':leaf-transmission:'+transmission+':'+Boolean(rain);
  material.onBeforeCompile=shader=>{
    prepare(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_pars_fragment>',`
      #include <lights_physical_pars_fragment>
      void RE_Direct_Leaf(IncidentLight light, vec3 point, vec3 normal, vec3 eye,
          vec3 clearcoatNormal, PhysicalMaterial leaf, inout ReflectedLight reflected) {
        RE_Direct_Physical(light,point,normal,eye,clearcoatNormal,leaf,reflected);
        float back=max(0.,-dot(normal,light.direction));
        float forward=pow(max(0.,dot(eye,-light.direction)),3.);
        float transmitted=back*(.38+.62*forward)*${transmission.toFixed(3)};
        vec3 pigment=sqrt(max(leaf.diffuseContribution,vec3(0.)))*vec3(.44,.62,.27);
        reflected.directDiffuse+=light.color*transmitted*BRDF_Lambert(pigment);
      }
      #undef RE_Direct
      #define RE_Direct RE_Direct_Leaf
    `);
    if(rain){
      shader.uniforms.leafWetness=rain;
      shader.fragmentShader='uniform float leafWetness;\n'+shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        float wet=leafWetness*(gl_FrontFacing?1.:.55);
        roughnessFactor=mix(roughnessFactor,min(roughnessFactor,.35),wet);
        diffuseColor.rgb*=mix(1.,.81,wet);
      `);
    }
  };
  return material;
}

function animatedLeaves(material, clock, strength, isPalm=false, rain) {
  const prepare = material.onBeforeCompile.bind(material);
  const cacheKey = material.customProgramCacheKey();
  material.customProgramCacheKey = () => cacheKey + ':wind:' + strength + ':' + isPalm;
  material.onBeforeCompile = shader => {
    prepare(shader);
    shader.uniforms.windTime=clock;
    shader.uniforms.forestRain=rain??{value:0};
    shader.vertexShader = 'uniform float windTime, forestRain;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
        vec2 root = instanceMatrix[3].xz;
        float gust = sin(windTime*.93+dot(root,vec2(.037,.047))) * .62
                   + sin(windTime*1.71+dot(root,vec2(.094,-.063))) * .38;
        float compliance = ${isPalm ? 'smoothstep(.86,1.31,transformed.y)' : 'smoothstep(-.75,1.25,transformed.y)'};
        float stormGust=forestRain*(.52+.48*sin(windTime*2.25+dot(root,vec2(.065,.038))));
        transformed.x += (gust*(1.+2.1*stormGust)-stormGust*.87) * ${strength.toFixed(3)} * compliance;
        transformed.z += sin(windTime*1.30+root.x*.077)*${(strength*.54).toFixed(3)}*compliance*(1.+stormGust);
      `);
  };
  return material;
}

export function buildReelForest(scene, addSurfaceDetail, extraGaps = [], interactive = false, rain, canopyShade) {
  const clock = { value: 0 };
  const count=1500;
  const crownMaterial=transmitLeafLight(animatedLeaves(addSurfaceDetail(new THREE.MeshStandardMaterial({
    color:0xffffff, vertexColors:true, side:THREE.DoubleSide, roughness:.76,
  }),2.2,.46),clock,.075,false,rain),.54,rain);
  const templateCount=6, capacity=count*3/templateCount;
  const templates=Array.from({length:templateCount},(_,kind)=>crownTemplate(kind,interactive));
  const crowns=templates.map(template=>new THREE.InstancedMesh(template.foliage,crownMaterial,capacity));
  const bark=addSurfaceDetail(new THREE.MeshStandardMaterial({color:0x514739,roughness:.96}),3,.72);
  const branches=templates.map(template=>new THREE.InstancedMesh(template.branches,bark,capacity));
  const trunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.075,.13,1,6),
    addSurfaceDetail(new THREE.MeshStandardMaterial({color:0x594638,roughness:.98}),2.9,1.0),count*3);
  const gaps=[[-264,-13,123,79],[166,93,86,99],[-312,52,40,23],[-221,-54,25,22],[-64,53,33,24],[-219,215,26,13],[147,84,56,13], ...extraGaps];
  const indices=new Array(templateCount).fill(0);
  const transform=new THREE.Object3D();
  let total=0;
  for(let i=0;i<19500 && total<count*3;i++){
    const x=-455+hash(i,13)*905, z=-470+hash(i,26)*984;
    const y=landscape(x,z);
    const wetness=noise(x*.019+32,z*.019);
    if(y<8.8 || y>107 || riverDistance(x,z)<17 || ellipse(x,z,lagoon.x,lagoon.z,121,91)<1
      || gaps.some(gap=>ellipse(x,z,...gap)<1) || wetness<.18 || nearParkRoad(x,z,6.5)) continue;
    const kind=Math.floor(hash(i,719)*templateCount), index=indices[kind];
    if(index>=capacity) continue;
    const bulk=1.8+hash(i,41)**1.40*5.15;
    const tall=1.0+hash(i,17)*.58;
    canopyShade?.add(x,z,bulk*1.45,y+bulk*1.65*tall);
    transform.position.set(x,y+bulk*.99*tall,z);
    transform.rotation.set((hash(i,72)-.5)*.24,hash(i,7)*turn,(hash(i,81)-.5)*.26);
    transform.scale.set(bulk,bulk*tall,bulk*(.82+hash(i,2)*.29));
    transform.updateMatrix();
    crowns[kind].setMatrixAt(index,transform.matrix);
    branches[kind].setMatrixAt(index,transform.matrix);
    colors.setHSL(.196+.081*hash(i,35),.39+.20*hash(i,14),.139+.134*hash(i,82));
    crowns[kind].setColorAt(index,colors);
    indices[kind]++;
    transform.position.set(x,y+bulk*.57*tall,z);
    transform.scale.set(bulk*.62,bulk*1.38*tall,bulk*.62);
    transform.updateMatrix();
    trunks.setMatrixAt(total++,transform.matrix);
  }
  crowns.forEach((crown,index)=>{
    crown.count=indices[index];crown.castShadow=true;crown.receiveShadow=true;
    branches[index].count=indices[index];branches[index].receiveShadow=true;
  });
  trunks.count=total;
  trunks.castShadow=true;
  trunks.receiveShadow=true;
  const forestMeshes=[...branches,...crowns,trunks];
  const distantGroves=[];
  const groveCenter=new THREE.Vector3();
  if(interactive){
    // Give each grove its own bounds so the renderer can omit trees outside
    // the camera and shadow frusta on both passes.
    const matrix=new THREE.Matrix4();
    const tint=new THREE.Color();
    const distantCrowns=templates.map((_,kind)=>crownTemplate(kind,true,true).foliage);
    for(const source of forestMeshes){
      const distant=distantCrowns[crowns.indexOf(source)];
      const groves=new Map();
      for(let i=0;i<source.count;i++){
        source.getMatrixAt(i,matrix);
        const groupSize=distant?72:148;
        const key=Math.floor(matrix.elements[12]/groupSize)+','+Math.floor(matrix.elements[14]/groupSize);
        if(!groves.has(key))groves.set(key,[]);
        groves.get(key).push(i);
      }
      for(const instances of groves.values()){
        const grove=new THREE.InstancedMesh(source.geometry,source.material,instances.length);
        instances.forEach((index,slot)=>{
          source.getMatrixAt(index,matrix);
          grove.setMatrixAt(slot,matrix);
          if(source.instanceColor){
            source.getColorAt(index,tint);
            grove.setColorAt(slot,tint);
          }
        });
        grove.castShadow=source.castShadow;
        grove.receiveShadow=source.receiveShadow;
        grove.computeBoundingSphere();
        if(distant){
          grove.boundingSphere.radius+=3;
          distantGroves.push({grove,near:source.geometry,distant});
        }
        scene.add(grove);
      }
      source.dispose();
    }
  }else scene.add(...forestMeshes);

  const palmCount=180;
  const palmTrees=new THREE.InstancedMesh(palmTrunk(),
    addSurfaceDetail(new THREE.MeshStandardMaterial({color:0x84634a,roughness:.89}),2.4,.84),palmCount);
  const frondMaterial = transmitLeafLight(animatedLeaves(new THREE.MeshStandardMaterial({
    vertexColors:true, color:0xffffff, side:THREE.DoubleSide, roughness:.80,
  }),clock,.047,true,rain),.74,rain);
  const palmCrowns=[new THREE.InstancedMesh(palmFronds(6),frondMaterial,palmCount),
    new THREE.InstancedMesh(palmFronds(17),frondMaterial,palmCount)];
  const palmIndices=[0,0];
  let palms=0;
  for(let i=0;i<2200 && palms<palmCount;i++){
    const angle=hash(i,84)*turn;
    const ring=1.2+hash(i,173)*.29;
    const rightBank=i%3===0;
    const x=rightBank ? 108+hash(i,3)*148 : lagoon.x+Math.cos(angle)*lagoon.rx*ring;
    const z=rightBank ? -100+hash(i,5)*305 : lagoon.z+Math.sin(angle)*lagoon.rz*ring;
    const y=landscape(x,z);
    const stream=riverDistance(x,z);
    if(y<13.6 || y>29 || stream<15 || (rightBank && stream>24) || gaps.some(gap=>ellipse(x,z,...gap)<.63)||nearParkRoad(x,z,4.8)) continue;
    const variant=i%2;
    const height=5.2+hash(i,148)*6.4;
    canopyShade?.add(x,z,height*.65,y+height*1.25);
    transform.position.set(x,y-.16,z);
    transform.rotation.set(0,hash(i,148)*turn,0);
    transform.scale.set(height*.81,height,height*.81);
    transform.updateMatrix();
    palmTrees.setMatrixAt(palms++,transform.matrix);
    const leaf=palmCrowns[variant], index=palmIndices[variant]++;
    leaf.setMatrixAt(index,transform.matrix);
    colors.setHSL(.211+.046*hash(i,26),.49+.19*hash(i,53),.13+.12*hash(i,48));
    leaf.setColorAt(index,colors);
  }
  palmTrees.count=palms;
  palmCrowns.forEach((crown,index)=>{
    crown.count=palmIndices[index];crown.castShadow=true;crown.receiveShadow=true;
  });
  scene.add(palmTrees,...palmCrowns);
  canopyShade?.finish();
  return (time,camera)=>{
    clock.value=time;
    if(!camera)return;
    const scale=scene.matrixWorld.getMaxScaleOnAxis();
    for(const {grove,near,distant} of distantGroves){
      const {center,radius}=grove.boundingSphere;
      const distance=camera.position.distanceTo(groveCenter.copy(center).applyMatrix4(scene.matrixWorld))-radius*scale;
      const threshold=grove.geometry===near?145:125;
      grove.geometry=distance>threshold?distant:near;
    }
  };
}


export async function buildReelUndergrowth(scene,clock,rain) {
  const loader=new GLTFLoader();
  const plants=await Promise.all(['anthurium_botany_01','calathea_orbifolia_01'].map(name=>
    loader.loadAsync(new URL('./reel-materials/'+name+'/'+name+'.gltf',import.meta.url).href)));
  const variants=[];
  const instanceLimit=80;
  const materials=new Set();
  for(const {scene:source} of plants){
    source.traverse(node=>{
      if(!node.isMesh)return;
      const material=node.material;
      if(!materials.has(material)){
        animatedLeaves(material,clock,.037,false,rain);
        transmitLeafLight(material,.66,rain);
        materials.add(material);
      }
      const box=new THREE.Box3().setFromBufferAttribute(node.geometry.attributes.position);
      const mesh=new THREE.InstancedMesh(node.geometry,material,instanceLimit);
      mesh.count=0;
      mesh.castShadow=true;
      mesh.receiveShadow=true;
      const center=box.getCenter(new THREE.Vector3());
      center.y=box.min.y;
      variants.push({mesh,center,height:box.max.y-box.min.y});
    });
  }
  const placement=new THREE.Object3D(),offset=new THREE.Vector3();
  const accepted=[];
  for(let i=0;i<5200&&accepted.length<590;i++){
    const transect=i%3;
    const x=transect===0?-346+hash(i,13)*263:transect===1?-90+hash(i,28)*301:78+hash(i,59)*139;
    const z=transect===0?-95+hash(i,83)*196:transect===1?-203+hash(i,47)*208:7+hash(i,112)*171;
    const y=reelGroundHeight(x,z);
    if(y<14||y>53||riverDistance(x,z)<14||nearParkRoad(x,z,4.6)||
      ellipse(x,z,lagoon.x,lagoon.z,lagoon.rx*1.15,lagoon.rz*1.16)<1||
      noise(x*.062,z*.063)<.53||accepted.some(([xx,zz])=>(x-xx)**2+(z-zz)**2<1.2**2))continue;
    const {mesh,center,height}=variants[Math.floor(hash(i,134)*variants.length)];
    if(mesh.count>=instanceLimit)continue;
    accepted.push([x,z]);
    const tall=(.42+1.28*hash(i,18)**1.32)/height;
    placement.rotation.set(0,hash(i,66)*Math.PI*2,0);
    placement.scale.setScalar(tall);
    offset.copy(center).multiplyScalar(tall).applyQuaternion(placement.quaternion);
    placement.position.set(x,y-.055,z).sub(offset);
    placement.updateMatrix();
    mesh.setMatrixAt(mesh.count++,placement.matrix);
  }
  scene.add(...variants.filter(({mesh})=>mesh.count>0).map(({mesh})=>mesh));
}
