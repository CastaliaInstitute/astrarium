import * as THREE from '../vendor/three.module.js';

// Local coordinates in the HuBMAP female organs model. The first stations
// follow sections of the segmented pancreas from tail to head. The final
// stations lead through the modeled hepatopancreatic sphincter to the duodenum.
const stations = [
  [.104,.273,-.093], [.098,.275,-.091], [.090,.275,-.090],
  [.082,.277,-.089], [.074,.277,-.087], [.066,.276,-.080],
  [.058,.272,-.072], [.050,.266,-.063], [.042,.267,-.056],
  [.034,.271,-.051], [.026,.273,-.047], [.018,.274,-.043],
  [.010,.276,-.041], [.002,.276,-.041], [-.006,.274,-.042],
  [-.014,.270,-.048], [-.022,.261,-.058], [-.030,.262,-.066],
  [-.038,.265,-.063], [-.044,.261,-.060], [-.045,.255,-.061],
  [-.04462,.24749,-.06216], [-.051,.246,-.064]
];
export const pancreasCourseLength = 320;
export const pancreasRoute = new THREE.CatmullRomCurve3(stations.map(coords=>new THREE.Vector3(...coords)));
pancreasRoute.arcLengthDivisions = 600;

export const pancreasStops = [
  {distance:0, label:'Tail · Boarding'},
  {distance:80, label:'Enzyme Cove'},
  {distance:161, label:'Bicarbonate Locks'},
  {distance:246, label:'Islet Harbor'},
  {distance:pancreasCourseLength, label:'Duodenum dock'}
];

export function pancreasProgress(distance) {
  return THREE.MathUtils.clamp(distance / pancreasCourseLength, 0, 1);
}

export function pancreasCoursePosition(distance, lane, target) {
  const progress = pancreasProgress(distance);
  pancreasRoute.getPointAt(progress, target);
  const tangent = pancreasRoute.getTangentAt(progress);
  const lateral = new THREE.Vector3().crossVectors(tangent,new THREE.Vector3(0,1,0)).normalize();
  return target.addScaledVector(lateral, lane * .00042);
}

// Use the anatomical curve for the channel bends. Distances are expanded for
// steering inside the illustrated cavern.
export function pancreaticChannel(distance) {
  const u=pancreasProgress(distance);
  const point=pancreasRoute.getPointAt(u);
  const start=stations[0][2], end=stations.at(-1)[2];
  return (point.z - THREE.MathUtils.lerp(start,end,u))*272;
}

export function createPancreasTrace() {
  const trace=new THREE.Group();
  trace.name='Pirates · Illustrated pancreatic duct';
  const tube=new THREE.Mesh(new THREE.TubeGeometry(pancreasRoute, 144, .00108, 8),
    new THREE.MeshBasicMaterial({color:0xffd389, transparent:true, opacity:.92, depthTest:false, depthWrite:false}));
  tube.renderOrder=30;
  trace.add(tube);
  const points=new THREE.SphereGeometry(.00182,16,10);
  const pins=new THREE.MeshBasicMaterial({ color:0xffefbb, depthTest:false, depthWrite:false });
  for (const stop of pancreasStops) {
    const pin=new THREE.Mesh(points,pins);
    pancreasRoute.getPointAt(pancreasProgress(stop.distance),pin.position);
    pin.renderOrder=32;
    trace.add(pin);
  }
  return trace;
}
