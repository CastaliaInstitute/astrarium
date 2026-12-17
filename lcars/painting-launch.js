import * as THREE from './vendor/three.module.js';
import {flight,hullLengthScale,wheelClearance} from './nautilus-engine.js';
import {loadLandingTerrain,monumentDriveway} from './saucer-terrain.js?v=438';

const {lerp,smoothstep,clamp}=THREE.MathUtils;
const V=(...p)=>new THREE.Vector3(...p);
const up=V(0,1,0);
const ease=(from,to,t)=>smoothstep(t,from,to);

// Borrow the live hull (including its selected paint), never clone the vehicle.
export function createPaintingLaunch({renderer,camera,vehicle}) {
  const {ship,boarding,updateLandingGear,setCockpitHull,setUnderway}=vehicle;
  const driveway=new THREE.Scene();
  driveway.background=new THREE.Color(0x9fcbe6);
  driveway.fog=new THREE.FogExp2(0xbad9ee,.0022);
  const lights=new THREE.Group();
  const key=new THREE.DirectionalLight(0xffefd5,3.4);
  key.position.set(-8,14,6);
  const rim=new THREE.DirectionalLight(0xa3dfff,2.3);
  rim.position.set(4,5,-9);
  lights.add(key,rim,new THREE.HemisphereLight(0xfffaff,0x908178,2.1));
  const groundShadow=document.createElement('canvas');
  groundShadow.width=groundShadow.height=96;
  const ctx=groundShadow.getContext('2d');
  const falloff=ctx.createRadialGradient(48,48,0,48,48,48);
  falloff.addColorStop(0,'rgba(16,12,24,.85)');
  falloff.addColorStop(.6,'rgba(16,12,24,.51)');
  falloff.addColorStop(1,'rgba(16,12,24,0)');
  ctx.fillStyle=falloff;
  ctx.fillRect(0,0,96,96);
  const shade=new THREE.Mesh(new THREE.PlaneGeometry(1,1,40,24).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,map:new THREE.CanvasTexture(groundShadow)}));
  function fitShadow(){
    const {position,uv}=shade.geometry.attributes;
    for(let i=0;i<position.count;i++){
      const x=15.5+(uv.getX(i)-.55)*34*flight.size,z=(.5-uv.getY(i))*20*flight.size;
      position.setXYZ(i,x,terrain.ground(x,z)+.08,z);
    }
    position.needsUpdate=true;
    shade.geometry.computeBoundingSphere();
  }
  driveway.add(shade);
  // A short radial tunnel bridges the two world scales. It never clears the scene below.
  const warp=new THREE.Scene(), ortho=new THREE.OrthographicCamera(-1,1,1,-1,0,2);
  const tunnel=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    transparent:true,depthTest:false,depthWrite:false,
    uniforms:{phase:{value:0},aspect:{value:1}},
    vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}',
    fragmentShader:`
      varying vec2 p;
      uniform float phase,aspect;
      float hash(float n){return fract(sin(n*53.47)*43758.54);}
      void main(){
        vec2 v=p*vec2(aspect,1.);
        float r=length(v);
        float angle=(atan(v.y,v.x)/6.2831853+.5)*230.;
        float seed=hash(floor(angle));
        float pulse=fract(seed+phase*(1.1+seed)-log(r+.06)*.32);
        float rays=pow(max(0.,1.-abs(fract(angle)-.5)*2.),5.)*pow(pulse,4.)*smoothstep(.08,.55,r);
        float curtain=smoothstep(.0,.85,phase);
        vec3 col=mix(vec3(.025,.08,.21),vec3(.17,.76,.94),rays);
        col+=vec3(.5,.76,1.)*rays;
        col=mix(col,vec3(.94,.97,1.),curtain);
        float alpha=smoothstep(.0,.66,phase)*(1.-smoothstep(.86,1.,phase));
        gl_FragColor=vec4(col,clamp(alpha+rays*alpha*1.7,0.,1.));
      }`
  }));
  warp.add(tunnel);
  let terrain,request,loading,original,airborne;
  function preload() {
    if(loading)return loading;
    const token=request=new AbortController();
    loading=loadLandingTerrain(monumentDriveway,token.signal,monumentDriveway.terrain,true)
      .then(result=>{
        if(token.signal.aborted){result.dispose();return;}
        terrain=result;
        fitShadow();
        driveway.add(result.group);
      }).catch(error=>{
        if(!token.signal.aborted){loading=null;console.warn('Driveway unavailable',error);}
      });
    return loading;
  }
  function attach(scene,flying){
    if(!original) {
      original={parent:ship.parent,position:ship.position.clone(),rotation:ship.quaternion.clone(),
        scale:ship.scale.clone(),visible:ship.visible,children:[]};
      ship.traverse(o=>original.children.push([o,o.visible]));
      setCockpitHull(false);
    }
    if(ship.parent!==scene)scene.add(ship,lights);
    ship.visible=true;
    if(airborne!==flying) {
      airborne=flying;
      setUnderway(flying);
      boarding.setDeployed(false);
      boarding.update(Infinity);
      if(!flying)updateLandingGear(true,Infinity);
    }
  }
  function restore(){
    if(!original)return;
    lights.removeFromParent();
    ship.removeFromParent();
    original.parent?.add(ship);
    ship.position.copy(original.position);
    ship.quaternion.copy(original.rotation);
    ship.scale.copy(original.scale);
    vehicle.restoreFlight();
    for(const [obj,visible] of original.children)obj.visible=visible;
    ship.updateMatrixWorld(true);
    original=null;
    airborne=undefined;
  }
  function close(){
    restore();
    request?.abort();
    terrain?.group.removeFromParent();
    terrain?.dispose();
    terrain=loading=request=null;
  }
  function zoom(seconds){
    if(!terrain)return false;
    const zoom=ease(0,4.1,seconds), lift=ease(3.7,5.65,seconds);
    const rush=ease(5.3,6.6,seconds);
    const x=15.5,z=0;
    const ground=terrain.ground(x,z);
    attach(driveway,seconds>3.75);
    flight.applyScale(ship);
    const size=flight.size;
    const heading=82*Math.PI/180;
    ship.position.set(x+18*rush,ground+wheelClearance*flight.metres+lift*12+rush*9,z-3*rush);
    ship.rotation.set(0,Math.PI/2-heading,0);
    ship.rotateZ(.12*lift+.17*rush);
    ship.updateMatrixWorld(true);
    const contact=(wx,wz)=>{
      const p=ship.localToWorld(V(wx,-wheelClearance,wz));
      return -wheelClearance+clamp((terrain.ground(p.x,p.z)-p.y)/flight.metres,-.19,.15);
    };
    // Evaluate gear extension from launch time so scrubbing and pauses agree.
    updateLandingGear(true,Infinity,contact);
    if(airborne)updateLandingGear(false,seconds-3.75,contact);
    shade.material.opacity=1-lift;
    camera.near=.07;
    camera.far=2600;
    // Keep the entire wingspan in frame even on tall phone displays.
    const halfAngle=lerp(53,42,zoom)*Math.PI/360;
    camera.fov=2*Math.atan(Math.tan(halfAngle)/Math.min(1,camera.aspect*.91))*180/Math.PI+rush*24;
    camera.updateProjectionMatrix();
    const distance=lerp(94,39*size,zoom);
    const angle=lerp(.75,.17,zoom)-lift*.16;
    camera.position.set(x-Math.cos(angle)*distance,
      ground+lerp(81,7.7*size,zoom)+lift*18,z-Math.sin(angle)*distance);
    camera.lookAt(ship.position.x-3*size,ship.position.y+size,ship.position.z+3.5*size*zoom*(1-lift));
    renderer.render(driveway,camera);
    return true;
  }
  function transition(seconds){
    if(seconds<=5.3||seconds>=6.85)return;
    tunnel.material.uniforms.phase.value=(seconds-5.3)/1.55;
    tunnel.material.uniforms.aspect.value=camera.aspect;
    const clear=renderer.autoClear;
    renderer.autoClear=false;
    try {renderer.render(warp,ortho);} finally {renderer.autoClear=clear;}
  }
  const point=V(),heading=V(),side=V(),above=V(),basis=new THREE.Matrix4();
  function fly(scene,t,reach,manual=false,overflight=false,constrain) {
    if(t<=0&&!manual){restore();return;}
    attach(scene,true);
    updateLandingGear(false,Infinity);
    camera.updateMatrixWorld(true);
    const enter=manual?1:ease(0,.15,t);
    const drift=manual?0:Math.sin(t*2*Math.PI);
    const leave=manual?0:ease(.82,1,t);
    const half=1/camera.projectionMatrix.elements[5];
    const narrow=Math.min(1,camera.aspect);
    const range=reach*(manual ? .24 : lerp(.12,.41,enter)+.11*drift+(overflight ? .78 : .34)*leave);
    // Follow a banked course ahead of the moving camera in world space.
    // Start below the frame, then recede toward the far side of the landmark.
    const u=manual?0:-.25*drift+.18*leave;
    const v=manual?-.44:lerp(-1.55,-.36,enter)+.11*Math.sin(t*11)+.71*leave;
    point.set((u+camera.projectionMatrix.elements[8])*camera.aspect*half*range,
      (v+camera.projectionMatrix.elements[9])*half*range,-range);
    ship.position.copy(point.applyMatrix4(camera.matrixWorld));
    const scale=reach*half*narrow*(manual ? .025 : .037)*Math.sqrt(flight.size);
    if(constrain) constrain(ship.position,scale*3.8+.09);
    ship.scale.set(hullLengthScale,1,1).multiplyScalar(scale);
    const turn=overflight ? ease(.42,.63,t)*(1-ease(.76,.93,t)) : 0;
    heading.set(manual?0:lerp(-.48*Math.sin(t*7+.4),1.9,turn),.24*(1-enter)+.05+.21*leave,-1)
      .normalize().applyQuaternion(camera.quaternion);
    side.crossVectors(heading,up).normalize();
    above.crossVectors(side,heading).normalize();
    ship.quaternion.setFromRotationMatrix(basis.makeBasis(heading,above,side));
    ship.rotateX(-drift*.24);
  }
  return {preload,zoom,transition,fly,restore,close,get ready(){return !!terrain;}};
}
