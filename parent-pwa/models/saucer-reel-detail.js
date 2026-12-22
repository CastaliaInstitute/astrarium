import * as THREE from '../vendor/three.module.js';

const rotorSpeed=72;

function rotorExposure(rotor,side) {
  for(const pivot of rotor.children){
    if(pivot.isGroup)pivot.visible=false;
  }
  const uniforms=THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{
    bladeAngle:{value:0},shutterArc:{value:rotorSpeed/48},
    bladeTone:{value:new THREE.Color('#877e70')},
  }]);
  const blurredRotor=new THREE.Mesh(new THREE.PlaneGeometry(.554,.554),new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,side:THREE.DoubleSide,fog:true,
    vertexShader:`
      varying vec2 rotorUV;
      #include <fog_pars_vertex>
      void main() {
        rotorUV=uv*2.-1.;
        vec4 mvPosition=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader:`
      #include <common>
      #include <fog_pars_fragment>
      varying vec2 rotorUV;
      uniform vec3 bladeTone;
      uniform float bladeAngle,shutterArc;
      void main(){
        float radius=length(rotorUV);
        float ring=smoothstep(.25,.39,radius)*(1.-smoothstep(.86,.985,radius));
        float pitch=.25*(radius-.44);
        float angle=atan(rotorUV.y,rotorUV.x)-bladeAngle+pitch;
        float sector=PI2/3.;
        float mark=abs(mod(angle+sector*.5,sector)-sector*.5);
        float edge=.09+fwidth(mark)*.35;
        float blur=1.-smoothstep(shutterArc*.5-edge,shutterArc*.5+edge,mark);
        float reflected=.85+.18*sin(angle+radius*1.6);
        gl_FragColor=vec4(bladeTone*reflected,ring*(.08+min(.75,.38/max(.51,shutterArc))*blur));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  }));
  blurredRotor.rotation.y=Math.PI*.5;
  blurredRotor.position.x=-.023;
  blurredRotor.name='Propeller shutter exposure';
  blurredRotor.userData.exposureSurface=true;
  rotor.parent.add(blurredRotor);
  return (time,shutterSeconds)=>{
    const angle=side*rotorSpeed*time;
    rotor.rotation.x=angle;
    uniforms.bladeAngle.value=-angle;
    uniforms.shutterArc.value=rotorSpeed*shutterSeconds;
  };
}

export function fitSaucerReelDetail(ship,{canopyCenter,canopyRadii,windows,propellers}) {
  const rubber=new THREE.MeshStandardMaterial({name:'Canopy seals',color:0x272923,roughness:.82});
  const hardware=new THREE.MeshStandardMaterial({name:'Stainless fasteners',color:0x999389,metalness:.74,roughness:.32});
  const casing=new THREE.MeshStandardMaterial({name:'Weathered access hardware',color:0x625546,metalness:.63,roughness:.43});
  const panel=new THREE.Group();
  panel.name='Flight hardware and glazing seals';
  ship.add(panel);
  const sealGeometry=(points,radius,closed=false)=>
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points,closed),Math.max(18,points.length*2),radius,6,closed);
  function seal(points,radius,material,closed=false){
    const mesh=new THREE.Mesh(sealGeometry(points,radius,closed),material);
    panel.add(mesh);
    return mesh;
  }
  const [cx,cy]=canopyCenter;
  const [rx,ry,rz]=canopyRadii;
  function glassPoint(phi,theta,lift=1.006) {
    return new THREE.Vector3(cx-rx*lift*Math.cos(phi)*Math.sin(theta),
      cy+ry*lift*Math.cos(theta),rz*lift*Math.sin(phi)*Math.sin(theta));
  }
  for(const pane of windows){
    const glass=[...Array(44)].map((_,i)=>{
      const u=(i%11)/11;
      if(i<11)return glassPoint(THREE.MathUtils.lerp(pane.from,pane.to,u),pane.top);
      if(i<22)return glassPoint(pane.to,THREE.MathUtils.lerp(pane.top,pane.bottom,u));
      if(i<33)return glassPoint(THREE.MathUtils.lerp(pane.to,pane.from,u),pane.bottom);
      return glassPoint(pane.from,THREE.MathUtils.lerp(pane.bottom,pane.top,u));
    });
    seal(glass,.020,rubber,true);
    seal(glass.map(point=>point.clone().add(new THREE.Vector3(0,.006,0))),.009,casing,true);
  }

  const transform=new THREE.Matrix4();

  for(const sign of [-1,1]){
    const pod=ship.getObjectByName(sign<0?'Port engine':'Starboard engine');
    if(!pod)continue;
    const cuff=[];
    for(let i=0;i<44;i++){
      const angle=i/44*Math.PI*2;
      cuff.push(new THREE.Vector3(-.39,.313*Math.cos(angle),.319*Math.sin(angle)));
    }
    const collar=new THREE.Mesh(sealGeometry(cuff,.022,true),casing);
    pod.add(collar);
    const boltRow=new THREE.InstancedMesh(new THREE.SphereGeometry(.024,8,6),hardware,14);
    for(let i=0;i<14;i++){
      const angle=i/14*Math.PI*2;
      transform.makeTranslation(-.413,.317*Math.cos(angle),.323*Math.sin(angle));
      boltRow.setMatrixAt(i,transform);
    }
    pod.add(boltRow);
  }

  const exposures=propellers.map(({rotor,side})=>rotorExposure(rotor,side));
  return (time,shutterSeconds=1/48)=>{for(const expose of exposures)expose(time,shutterSeconds);};
}
