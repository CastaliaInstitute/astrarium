// Injected into createFlight only in the projector build. Picking uses local
// bounds of the whole animation cycle, transformed by the live world pose.
const nativeCycles=window.NautilusGL?.submit ? __CYCLES__ : null;
const actorData=[];
function addNative(avatar,cycle){
  // Prepare nearby animals before the frustum test first admits them.
  if(window.NautilusGL.prefetch){
    window.NautilusGL.prefetch(cycle.id);
    if(cycle.branch)window.NautilusGL.prefetch(cycle.branch);
  }
  const frame=new T.Group();
  frame.name=avatar.model.taxon;
  frame.visible=false;
  const geometry=new T.BoxGeometry(...cycle.dimensions);
  geometry.translate(...cycle.center);
  const body=new T.Mesh(geometry,new T.MeshBasicMaterial({visible:false}));
  body.scale.setScalar(avatar.size);
  frame.add(body);
  const actor={frame,body,visibility:{value:1},cycle,neck:[],headingCorrection:0,
    steer:(t,target)=>steerResident(avatar,t,target),mixer:{
      setTime(t){actor.time=t;},stopAllAction(){}
    }};
  active.set(avatar,actor);
}
function nativeActors(){
  if(!nativeCycles)return null;
  actorData.length=0;
  for(const [avatar,actor] of active){
    const {frame,body,visibility,cycle}=actor;
    if(!cycle||!frame.visible||!body.visible||!visibility.value)continue;
    frame.updateMatrixWorld(true);
    const p=frame.position,q=frame.quaternion;
    actorData.push(cycle.id,actor.time,p.x,p.y,p.z,avatar.size,q.x,q.y,q.z,q.w,visibility.value);
    if(cycle.branch&&actorData.length<64*11)
      actorData.push(cycle.branch,actor.time,p.x,p.y,p.z,avatar.size,q.x,q.y,q.z,q.w,visibility.value);
    if(actorData.length>=64*11)break;
  }
  return actorData;
}
