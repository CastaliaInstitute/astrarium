import {decorate} from './chan-karst.js';
import * as T from '../../vendor/three.module.js';

// Hand-traced passage axes on the 1080 px wide AMCS sheet 1733.
// CE = (841,296). The 150 ft bar spans 48.5 px. Depths and sections
// are illustrative. Each route is a separate corridor, avoiding false joins.
const metres = 150 * .3048 / 48.5;
const west = [[841,286],[837,279],[828,277],[816,280],[804,275],[791,269],[778,268],[766,272],[751,268],[741,272],[735,283]];
const routes = {
  south: [...west,[740,306],[752,321],[770,322],[780,337],[783,355],[799,365],[819,381],[808,397],[799,416],[789,449],[779,469],[772,494],[755,507],[771,522],[752,529],[721,513]],
  north: [[841,286],[836,275],[839,258],[829,250],[810,246],[803,228],[793,204],[801,186],[784,172],[781,162],[755,156],[735,156],[724,146],[701,132],[682,137],[672,157],[648,159],[632,152],[610,168],[589,175],[570,168],[547,179],[519,176],[501,162],[495,139],[479,115],[473,87],[463,69],[446,94],[429,116],[398,120]],
  west: [...west,[741,309],[750,324],[735,340],[719,353],[700,348],[677,363],[651,373],[631,364],[618,393],[592,396],[566,410],[544,396],[515,371],[499,370],[486,392],[467,401],[449,396],[433,422],[415,423],[390,418],[365,409],[339,412],[316,394],[299,386],[270,388],[253,420],[248,446],[268,450],[291,427]]
};

export function buildChanHol() {
  const site = new T.Group();
  const rim = new T.Mesh(new T.RingGeometry(2.6,95,96,32),
    new T.MeshLambertMaterial({color:0x657949,side:T.DoubleSide}));
  rim.rotation.x=-Math.PI/2;
  const ground=rim.geometry.attributes.position;
  for(let i=0;i<ground.count;i++){
    const x=ground.getX(i), z=ground.getY(i), r=Math.hypot(x,z);
    ground.setZ(i,Math.min(1,(r-2.6)/6)*(.6*Math.sin(x)*Math.cos(z)-19*(r/95)**2));
  }
  rim.geometry.computeVertexNormals();
  let fitted;
  site.userData.fitRim=sample=>{
    if(fitted===sample)return;
    fitted=sample;
    // Ring is rotated -90 degrees about X. Match the sampled surrounding
    // terrain outside the small illustrative limestone lip.
    for(let i=0;i<ground.count;i++){
      const angle=i%97*2*Math.PI/96;
      const r=2.6+(18-2.6)*Math.floor(i/97)/32;
      const x=r*Math.cos(angle),y=r*Math.sin(angle);
      const h=sample(x,-y)*T.MathUtils.smoothstep(r,2.6,6);
      ground.setXYZ(i,x,y,h+.08-.2*T.MathUtils.smoothstep(r,15,18));
    }
    ground.needsUpdate=true;
    rim.geometry.computeVertexNormals();
    rim.geometry.computeBoundingSphere();
  };
  const pool=new T.Mesh(new T.CircleGeometry(2.65,64),
    new T.MeshBasicMaterial({color:0x29d6cd,transparent:true,opacity:.49,side:T.DoubleSide,depthWrite:false}));
  pool.rotation.x=-Math.PI/2;
  pool.position.y=-.3;
  site.add(rim,pool);
  const rock=new T.MeshLambertMaterial({color:0xb5a583});
  const stones=new T.InstancedMesh(new T.DodecahedronGeometry(1),rock,72);
  const stone=new T.Object3D();
  for(let i=0;i<72;i++){
    const a=i*2.4,r=3.1+(i%4)*.55;
    stone.position.set(r*Math.cos(a),0,r*Math.sin(a));
    stone.rotation.set(a,2*a,0);
    stone.scale.set(.55,.35+.22*Math.sin(a),.68);
    stone.updateMatrix();
    stones.setMatrixAt(i,stone.matrix);
  }
  site.add(stones);
  const wall=new T.ShaderMaterial({
    uniforms:{threshold:{value:-1}},
    side:T.DoubleSide,
    vertexShader:`#include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 p,n,v;
      void main(){
        p=position; n=normalMatrix*normal;
        #ifdef USE_INSTANCING
          p=(instanceMatrix*vec4(p,1.)).xyz;
          n=normalMatrix*mat3(instanceMatrix)*normal;
        #endif
        v=(modelViewMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*vec4(v,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`#include <logdepthbuf_pars_fragment>
      uniform float threshold;
      varying vec3 p,n,v;
      void main(){
        #include <logdepthbuf_fragment>
        float strata=p.y*5.+1.7*sin(p.x*.7)+sin(p.z*1.3)+.45*sin(4.*p.x+2.*p.z);
        float dream=smoothstep(0.,8.,threshold-p.x);
        float grain=.5+.21*sin(strata)+.12*sin(3.*strata)+.08*sin(dot(p,vec3(31.,17.,43.)));
        vec3 calcite=mix(vec3(.15,.19,.16),vec3(.84,.70,.47),grain);
        float lamp=.24+1.6*abs(dot(normalize(n),normalize(v)));
        vec3 haze=exp(-length(v)*vec3(.16,.074,.068));
        gl_FragColor=vec4(mix(vec3(.003,.043,.057),calcite*lamp,haze),1.);
        gl_FragColor.rgb+=dream*(vec3(.12,.016,.19)+vec3(.01,.23,.22)*pow(grain,4.));
        #include <colorspace_fragment>
      }`
  });
  let passage;
  site.userData.selectRoute = key => {
    const journey=key==='xibalba';
    const points=[new T.Vector3(),new T.Vector3(0,-3,-.4),new T.Vector3(.6,-6,-3),
      ...routes[journey?"north":key].map(([x,z],i)=>new T.Vector3((x-841)*metres,-8-1.6*Math.sin(i*.7),(z-296)*metres))];
    const last=points.length-1;
    // Compress the unsurveyed regional gap into a fictional passage.
    if(journey){
      for(let i=1;i<=17;i++)points.push(points[last].clone().add(
        new T.Vector3(-i*14,3*Math.sin(i*.86),-i*6+12*Math.sin(i*.9))));
    }
    wall.uniforms.threshold.value=journey?points[last].x:-1e4;
    const axis=new T.CatmullRomCurve3(points);
    axis.arcLengthDivisions=(points.length-1)*64;
    const lengths=axis.getLengths();
    const boundary=journey?lengths[last*64]:Infinity;
    const rooms=journey?[3,7,13,20,26,last+3,last+8,last+13,last+16].map(i=>lengths[i*64]):[];
    site.userData.journey=journey;
    const count=Math.ceil(axis.getLength()/.65), sides=36;
    const tube=new T.TubeGeometry(axis,count,1,sides,false);
    const pos=tube.attributes.position, centre=new T.Vector3(), offset=new T.Vector3();
    for(let i=0;i<=count;i++){
      axis.getPointAt(i/count,centre);
      const d=i*axis.getLength()/count, blend=Math.min(1,d/10);
      const chamber=rooms.reduce((size,mid)=>Math.max(size,Math.exp(-(((d-mid)/10)**2))),0);
      for(let j=0;j<=sides;j++){
        const k=i*(sides+1)+j, a=j*2*Math.PI/sides;
        offset.fromBufferAttribute(pos,k).sub(centre);
        const radius=2.6+blend*(chamber*(d>boundary?6:3.6)+.14*Math.sin(d*1.6+3*a)+.55*Math.sin(d*.24)+.24*Math.cos(5*a+d*.4)+.13*Math.sin(13*a-d));
        offset.y*=1-.38*blend;
        offset.multiplyScalar(radius*Math.min(1,(count-i)/4)).add(centre);
        if(i===0)offset.setY(0);
        pos.setXYZ(k,offset.x,offset.y,offset.z);
      }
    }
    tube.computeVertexNormals();
    if(passage){
      site.remove(passage);
      passage.traverse(part=>{
        part.geometry?.dispose();
        if(part.isInstancedMesh)part.dispose();
        if(part.material && part.material!==wall)part.material.dispose();
      });
    }
    passage=new T.Mesh(tube,wall);
    passage.add(decorate(tube,axis,boundary,wall));
    site.add(passage);
    const path=new T.CurvePath();
    path.add(new T.CatmullRomCurve3([new T.Vector3(0,5,7),new T.Vector3(0,3,1),points[0]]));
    path.add(axis);
    // Keep the camera short of the tapered end of the reconstruction.
    site.userData.path=path;
    site.userData.distance=path.getLength()-4;
    site.userData.crossing=(boundary+path.curves[0].getLength())/site.userData.distance;
  };
  site.userData.selectRoute('south');
  return site;
}
