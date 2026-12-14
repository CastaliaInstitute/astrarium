import * as THREE from '../../vendor/three.module.js';
import { barrel, beam, box, brass, darkTimber, hemp, iron, lantern, orb, part, skull, timber } from './pirate-props.js';

const sections = [
  [3.04,.54,.59], [2.48,1.02,.48], [1.51,1.15,.35], [.40,1.2,.29],
  [-.76,1.12,.34], [-1.78,.86,.44], [-2.63,.52,.63], [-3.43,.06,1.04]
];
const rows = 12;
const timberCloth = new THREE.MeshStandardMaterial({
  color: 0xcab698,roughness:.91,side:THREE.DoubleSide
});
timberCloth.onBeforeCompile = shader => {
  shader.vertexShader='varying vec2 sailUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nsailUV=uv;');
  shader.fragmentShader='varying vec2 sailUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float seam=abs(fract(sailUV.x*5.5)-.5);
    float weave=sin(sailUV.x*600.)*sin(sailUV.y*490.);
    float edges=smoothstep(.05,.21,min(min(sailUV.x,1.-sailUV.x),min(sailUV.y,1.-sailUV.y)));
    diffuseColor.rgb*=.82+.16*edges+.09*smoothstep(.017,.043,seam)+.029*weave;
  `);
};
const woodHull = new THREE.MeshStandardMaterial({ color: 0x82472a,roughness:.65,side:THREE.DoubleSide });
woodHull.onBeforeCompile = shader => {
  shader.vertexShader='varying vec2 strakeUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nstrakeUV=uv;');
  shader.fragmentShader='varying vec2 strakeUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float s = strakeUV.y * 11. + .025 * sin(strakeUV.x*70.);
    float seam = smoothstep(.06,.15,abs(fract(s)-.5));
    float grain = sin(strakeUV.y*460. + 4.*sin(strakeUV.x*13.)) * cos(strakeUV.x*8. + strakeUV.y*197.);
    diffuseColor.rgb *= (.64+.36*seam) * (.93+.12*grain+.06*sin(3.1*floor(s)));
  `);
};

function hullGeometry() {
  const vertices=[], uv=[], faces=[];
  for(const [index,[z,w,deck]] of sections.entries()){
    for(let j=0;j<=rows;j++){
      const a=j/rows*Math.PI;
      vertices.push(w*Math.cos(a),deck-(.56+Math.min(w,.8)*.55)*Math.sin(a),z);
      uv.push(index/(sections.length-1),j/rows);
      if(!index||!j)continue;
      const k=index*(rows+1)+j;
      faces.push(k-rows-2,k-rows-1,k-1,k-rows-1,k,k-1);
    }
  }
  // A closed transom gives the stern its characteristic broad profile.
  const stern=vertices.length/3;
  vertices.push(0,.56,sections[0][0]);
  uv.push(0,.5);
  for(let j=0;j<rows;j++)faces.push(j,j+1,stern);
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(faces);
  geo.computeVertexNormals();
  return geo;
}

function deckGeometry(){
  const positions=[],indices=[];
  for(const [i,[z,w,height]] of sections.entries()){
    positions.push(-w,height,z,w,height,z);
    if(i) indices.push(i*2-2,i*2-1,i*2,i*2-1,i*2+1,i*2);
  }
  const mesh=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
}

function sail(parent,z,y,w,h,phase){
  const geometry=new THREE.PlaneGeometry(1,1,20,16);
  const uv=geometry.attributes.uv;
  const positions=geometry.attributes.position;
  const mesh=part(parent,geometry,timberCloth,0,y,z);
  mesh.frustumCulled=false;
  return time=>{
    for(let i=0;i<positions.count;i++){
      const x=uv.getX(i)*2-1, v=uv.getY(i);
      const fullness=Math.sin(Math.PI*v*.94)*Math.cos(Math.PI*x*.46);
      const dx=x*w*(.90+.10*v);
      const dy=h*(v-.5)+.15*x*x*(1-v);
      const dz=-fullness*(.53+.13*Math.sin(2.8*time+phase+x*3))+.055*Math.sin(time*3+x*4+v*3)*v;
      positions.setXYZ(i,dx,dy,dz);
    }
    positions.needsUpdate=true;
    geometry.computeVertexNormals();
  };
}

export function createPirateVessel() {
  const ship=new THREE.Group();
  ship.name='Pirate sloop';
  const deck=timber.clone();
  deck.side=THREE.DoubleSide;
  part(ship,hullGeometry(),woodHull);
  part(ship,deckGeometry(),deck);
  for(const side of [-1,1]){
    for(let i=1;i<sections.length;i++){
      const [lastZ,lastW,lastY]=sections[i-1], [z,w,y]=sections[i];
      const from=[side*lastW,lastY+.03,lastZ], to=[side*w,y+.03,z];
      beam(ship,darkTimber,from,to,.103);
      beam(ship,brass,[from[0]*.98,from[1]-.21,from[2]],[to[0]*.98,to[1]-.21,to[2]],.027);
      if(i<6){
        const porthole=part(ship,new THREE.TorusGeometry(.12,.036,6,12),brass,side*w*.995,y-.16,z+.16);
        porthole.rotation.y=side*Math.PI/2;
        part(ship,orb,iron,side*w,y-.16,z+.16,.047,.105,.105);
      }
    }
    beam(ship,hemp,[0,4.65,.13],[side*1.06,.47,.78],.021);
    beam(ship,hemp,[0,4.65,.13],[side*.87,.49,-1.52],.021);
  }
  part(ship,box,darkTimber,0,.71,1.96,1.69,.58,1.12);
  part(ship,box,timber,0,1.03,1.96,1.80,.11,1.19);
  for(const x of [-.52,0,.52]){
    part(ship,box,brass,x,.80,2.54,.37,.35,.075);
    part(ship,box,iron,x,.80,2.581,.27,.24,.034);
    part(ship,box,brass,x,.80,2.602,.027,.26,.027);
  }
  lantern(ship,0,1.57,2.58,.65);
  barrel(ship,-.67,.40,-.58,.56);
  barrel(ship,.66,.37,.64,.52);
  beam(ship,timber,[0,.43,.13],[0,5.35,.13],.104);
  beam(ship,timber,[0,.52,-1.71],[0,3.35,-1.71],.078);
  beam(ship,darkTimber,[0,.75,-2.53],[0,1.2,-4.04],.069);
  const sails = [
    sail(ship,.09,3.25,1.58,1.78,0),
    sail(ship,.10,4.63,1.08,.94,1.9),
    sail(ship,-1.74,2.36,1.05,1.4,3.1)
  ];
  for(const [z,y,w] of [[.13,4.13,1.68],[.13,5.09,1.17],[-1.71,3.06,1.13]]) {
    beam(ship,darkTimber,[-w,y,z],[w,y,z],.071);
  }
  const flag=part(ship,new THREE.PlaneGeometry(1.06,.57),new THREE.MeshStandardMaterial({
    color:0x17161a,roughness:1,side:THREE.DoubleSide
  }),.53,5.24,.11);
  flag.rotation.y=.1;
  skull(ship,.54,5.26,.14,.23);
  sails.forEach(fill=>fill(0));
  return { ship, billow(time) { for(const fill of sails)fill(time); } };
}
