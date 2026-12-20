import {hullLengthScale} from '../nautilus-engine.js';
import * as T from '../vendor/three.module.js';

function enamel(color,metalness=.24){
  return new T.MeshStandardMaterial({color,metalness,roughness:.38});
}
const gold=enamel(0xffb735,.54), jade=enamel(0x00cab4), blue=enamel(0x006575);
const obsidian=enamel(0x17202b), vermilion=enamel(0xcf3922);
const cube=new T.BoxGeometry(), oval=new T.SphereGeometry(1,20,12);
function add(parent,geometry,material,x,y,z,a=1,b=1,c=1){
  const m=new T.Mesh(geometry,material);
  m.position.set(x,y,z);
  m.scale.set(a,b,c);
  parent.add(m);
  return m;
}

// A repeating stepped scroll, laid as individual turquoise and gold tesserae.
function mosaic(){
  const pattern=[
    '1111111111111111',
    '0000000000000000',
    '0222222200033300',
    '0200000200330330',
    '0202220203300033',
    '0200020200330330',
    '0220020220033300',
    '0022020022000000',
    '0002220002222220',
    '0000000000000000',
    '1111111111111111'
  ];
  const colors=[0x102b35,0xffb73d,0x20e6c6,0xffcf60];
  const w=256,h=88,data=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const tile=+pattern[Math.floor(y/8)][Math.floor(x/16)];
    const gain=x%16===0||y%8===0?.71:1;
    for(let c=0;c<3;c++) data[(y*w+x)*4+c]=((colors[tile]>>(16-8*c))&255)*gain;
    data[(y*w+x)*4+3]=255;
  }
  const tex=new T.DataTexture(data,w,h);
  tex.colorSpace=T.SRGBColorSpace;
  tex.wrapS=T.RepeatWrapping;
  tex.generateMipmaps=true;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return new T.MeshStandardMaterial({map:tex,roughness:.42,metalness:.2});
}
const frieze=mosaic();
export function dressCockpit(pivot){
  // Follow the original ellipsoid without changing the cockpit mesh or windows.
  const band=new T.Group();
  band.scale.x=hullLengthScale;
  pivot.add(band);
  const v=[],uv=[],idx=[];
  for(let row=0;row<=8;row++){
    const y=-.075+.215*row/8;
    const r=Math.sqrt(1-((y-.03)/.54)**2)+.007;
    for(let i=0;i<=160;i++){
      const a=2*Math.PI*i/160,k=v.length/3;
      v.push(.18+2.23*r*Math.cos(a),y,1.33*r*Math.sin(a));
      uv.push(i*24/160,row/8);
      if(i&&row)idx.push(k-162,k-1,k,k-162,k,k-161);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  add(band,geo,frieze,0,0,0);
  for(const side of [-1,1]){
    const ring=add(band,new T.TorusGeometry(.211,.025,8,32),gold,2.005,.269,side*.663,1.1,1,1);
    ring.rotation.set(0,-side*.38,.50);
    ring.rotateY(Math.PI/2);
    for(let j=0;j<3;j++){
      const scale=1-j*.13;
      const gem=add(band,cube,j===1?gold:jade,2.24-j*.044,.266+j*.061,side*(.12+j*.088),.062*scale,.062*scale,.062*scale);
      gem.rotation.x=.785;
    }
  }
}

export function sunDisk(parent,x,y,z,size,angle=0){
  const disk=new T.Group();
  parent.add(disk);
  disk.position.set(x,y,z);
  disk.rotation.y=angle;
  disk.scale.setScalar(size);
  add(disk,oval,obsidian,0,0,0,1,1,.18);
  for(const [radius,mat] of [[.94,gold],[.62,jade],[.43,gold]])
    add(disk,new T.TorusGeometry(radius,.072,6,32),mat,0,0,.145);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    add(disk,cube,i%2?gold:jade,.78*Math.cos(a),.78*Math.sin(a),.15,.18,.18,.08).rotation.z=a+.785;
  }
  add(disk,oval,jade,0,0,.19,.34,.34,.16);
}
export function plumage(hinge){
  const fan=new T.Group();
  hinge.add(fan);
  for(let j=0;j<7;j++){
    const shaft=new T.Group();
    fan.add(shaft);
    shaft.rotation.z=-.18+j*.115;
    const length=3.7-j*.24;
    add(shaft,oval,[jade,blue,gold,blue,jade,vermilion,gold][j],0,length*.51,0,.177,length*.51,.08);
    add(shaft,oval,gold,0,length*.46,.078,.022,length*.42,.014);
    add(shaft,oval,obsidian,0,length*.83,0,.112,length*.085,.088);
  }
  return fan;
}

export function buildSanctuaries(scene){
  // Stylized twin shrines, broad stairways, painted cornices and a low causeway.
  const colors=[0x776055,0xa08b72,0xbda585,0x493832,0xbe4327,0x127878,0xe9b257,0x251f24];
  const blocks=[];
  function temple(x,z,yaw,scale,style=0){
    const local=new T.Object3D();
    local.position.set(x,0,z);local.rotation.y=yaw;local.scale.setScalar(scale);
    local.updateMatrix();
    function block(x,y,z,w,h,d,color){
      const m=new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z);
      blocks.push([m.premultiply(local.matrix),color]);
    }
    block(0,.03,0,23,1.1,21,0);
    for(let i=0;i<7;i++){
      const w=18-i*1.78;
      block(0,1.14+i*1.1,0,w,1.13,w*.82,i%2);
      block(0,1.62+i*1.1,0,w+.14,.17,w*.82+.14,2);
    }
    for(const side of [-1,1]){
      for(let i=0;i<35;i++){
        const y=.72+i*.22,z=9.1-i*.19;
        block(side*1.28,y,z,2.24,.23,.46,2);
        for(const edge of [-1,1])block(side*1.28+edge*1.15,y+.13,z,.21,.45,.46,0);
      }
      if(style===2) continue;
      if(style===1 && side===1) continue;
      const cx=style===1 ? 0 : side*1.56;
      block(cx,9.42,0,style===1 ? 4.35 : 2.76,2.45,3.24,2);
      block(cx,9.14,1.66,1.16,1.85,.12,7);
      block(cx,10.55,0,style===1 ? 4.68 : 3.05,.47,3.5,side<0?4:5);
      block(cx,10.91,0,style===1 ? 4.95 : 3.25,.27,3.6,3);
      for(let j=-2;j<=2;j++)block(cx+j*.6,11.36,0,.37,.72,.62,2);
      for(const edge of [-1,1])block(cx+edge*.97,9.36,1.65,.21,2.07,.16,side<0?4:5);
    }
    if(style===2){
      for(let j=0;j<4;j++)block(0,8.5+j*.44,0,5.4-j*.96,.46,4.7-j*.81,1);
    }
    for(const side of [-1,1]){
      for(let i=0;i<3;i++){
        const px=side*(3.8+i*2.1);
        block(px,2,8.75,.12,3.6,.12,3);
        block(px,3.26,8.76,.81,1.25,.15,side>0?5:4);
        block(px,3.27,8.86,.32,.32,.08,6);
        block(px,2.68,8.85,.82,.11,.08,6);
      }
    }
    for(let i=-4;i<=4;i++)block(i*2.25,.81,9.8,.66,1.16,.66,3);
  }
  temple(-24,9,1.85,.92);
  temple(11,39,Math.PI,.84,1);
  temple(49,43,-2.55,.72,2);
  temple(91,-51,-1.25,1.18);
  temple(106,26,-1.94,.88,1);
  const mesh=new T.InstancedMesh(cube,enamel(0xffffff,0),blocks.length);
  blocks.forEach(([matrix,c],i)=>{
    mesh.setMatrixAt(i,matrix);
    mesh.setColorAt(i,new T.Color(colors[c]));
  });
  scene.add(mesh);
}

// Articulated feathered serpent. Each link follows the preceding tangent,
// so a travelling wave changes curvature without stretching the spine.
export function featheredSerpent(head){
  const serpent=new T.Group();
  serpent.name='Quetzalcoatl';
  head.add(serpent);
  const segments=[],wings=[];
  const crown=new T.Group();
  serpent.add(crown);
  const ring=new T.TorusGeometry(1,.068,6,28);
  for(let i=0;i<32;i++){
    const link=new T.Group();
    serpent.add(link);
    const r=.98*Math.pow(1-i/34,.65);
    add(link,oval,i%3===0?jade:blue,0,0,0,.82,r,r);
    if(i%3===0)add(link,ring,gold,.18,0,0,r,r,r).rotation.y=Math.PI/2;
    for(const side of [-1,1]){
      const feather=add(link,oval,i%5===0?gold:jade,
        -.46*r,.78*r,side*.62*r,1.27*r,.17*r,.32*r);
      feather.rotation.set(side*.32,side*.54,-.43);
      add(link,oval,jade,-.44*r,.1*r,side*.94*r,1.06*r,.21*r,.29*r).rotation.y=side*.38;
    }
    if(i===31)for(let j=-3;j<=3;j++){
      const plume=add(link,oval,[gold,jade,vermilion,blue][Math.abs(j)],-1.38,j*.29,0,1.72,.19,.13);
      plume.rotation.z=-j*.21;
    }
    segments.push(link);
  }
  for(const side of [-1,1]){
    const wing=new T.Group();
    segments[3].add(wing);
    for(let j=0;j<13;j++){
      const quill=new T.Group();
      wing.add(quill);
      quill.rotation.y=-side*(.07+j*.087);
      const length=7.4-j*.23;
      const color=j===0?gold:j===12?vermilion:j%2?blue:jade;
      add(quill,oval,color,0,0,side*length*.5,.46,.15,length*.52);
      add(quill,oval,gold,0,.146,side*length*.43,.034,.025,length*.4);
      add(quill,oval,obsidian,0,0,side*length*.84,.29,.125,length*.081);
    }
    wings.push({wing,side});
    // Crown, jaw and fangs frame the original lamps, leaving the glazing open.
    for(let j=0;j<6;j++){
      const plume=add(crown,oval,[gold,jade,blue,vermilion,jade,blue][j],
        -1.45+j*.12,1.22-j*.17,side*(.89+j*.23),1.64,.19,.31);
      plume.rotation.set(side*.4,side*(.26+j*.13),-.82+j*.095);
    }
    add(crown,new T.ConeGeometry(.13,.59,10),enamel(0xffedbc),2.25,-.5,side*.59).rotation.z=Math.PI;
    sunDisk(crown,.07,-.03,side*1.34,.44,side>0?0:Math.PI);
  }
  add(crown,oval,vermilion,1.35,-.82,0,1.35,.17,.76);
  add(crown,oval,gold,1.4,-.94,0,1.26,.082,.73);
  const tangent=new T.Vector3(),axis=new T.Vector3(1,0,0),point=new T.Vector3();
  return (amount,t)=>{
    serpent.visible=amount>0;
    if(!amount)return;
    const turn=T.MathUtils.smootherstep(t,1.7,3.55);
    const spread=T.MathUtils.smootherstep(t,3.05,4.85);
    const wave=T.MathUtils.smootherstep(t,2.4,4.8);
    crown.scale.setScalar(T.MathUtils.smootherstep(t,2.25,3.8));
    point.set(-1.5*turn,-.68+.38*turn,0);
    const beat=(t-4)*2.65;
    for(const [i,link] of segments.entries()){
      // Extend each plate out of its predecessor instead of scaling the entire tail.
      const reveal=T.MathUtils.smoothstep(amount*37-i,0,5);
      link.visible=reveal>0;
      if(!link.visible)continue;
      link.scale.setScalar(reveal);
      const angle=beat*.72-i*.34;
      tangent.set(turn,1-turn+.39*wave*Math.cos(angle),.65*wave*Math.sin(angle+.65)).normalize();
      link.position.copy(point);
      link.quaternion.setFromUnitVectors(axis,tangent);
      point.addScaledVector(tangent,-.62*reveal);
    }
    for(const {wing,side} of wings){
      wing.visible=spread>0;
      wing.scale.setScalar(spread);
      wing.rotation.y=-side*(1-spread)*1.16;
      wing.rotation.x=-side*(.23+.35*Math.sin(beat))*spread;
    }
  };
}
