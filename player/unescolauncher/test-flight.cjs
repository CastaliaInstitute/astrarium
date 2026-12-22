// Exercise the projector's prefetch and first-visible path without WebView.
const assert = require('node:assert/strict');
global.window=global;
let uploads=0, drops=0, reads=0, packet, gen=1;
global.TourTiles={
  generation:()=>gen,
  tile:(id,data,index,photo)=>{uploads++;assert.equal(photo,'AQ==');return true},
  drop:()=>drops++,
  flight:p=>packet=p
};
global.NautilusGL={camera(){}};
global.FileReader=class {
  readAsDataURL(){reads++;this.result='data:image/jpeg;base64,AQ==';queueMicrotask(()=>this.onload())}
};
require('./src/main/assets/hy-flight.js');
const listeners=[];
const mesh={isMesh:true,material:{map:{image:{_source:{}}}},geometry:{
  attributes:{position:{count:0}},index:{array:new Uint16Array()},
  addEventListener:(event,f)=>listeners.push(f)
}};
const THREE={
  Matrix4:class {multiplyMatrices(){return {elements:Array(16).fill(1)}}},
  Frustum:class {setFromProjectionMatrix(){return this} intersectsObject(){return true}}
};
const draw=()=>hyFlight(THREE,{setClearColor(){},clear(){}},
 {updateMatrixWorld(){},getObjectByName:()=>({visible:true})},
 {visible:true,traverseVisible:f=>f(mesh)},null,{elements:Array(16).fill(1)});
(async()=>{
  hyPrepareTile(mesh);
  hyPrepareTile(mesh);
  assert.equal(draw(),false);
  await Promise.resolve();
  assert.equal(draw(),true);
  assert.equal(packet.length,49);
  assert.equal(uploads,1);
  assert.equal(reads,1);
  gen++;
  hyPrepareTile(mesh);
  listeners.forEach(f=>f());
  await Promise.resolve();
  assert.equal(uploads,1);
  assert.equal(drops,1);
  let ends=0;
  TourTiles.end=()=>ends++;
  hyFlight.reset(true);
  assert.equal(ends,0);
  assert.equal(hyFlight.active,false);
  hyFlight.reset();
  assert.equal(ends,1);
})();

// Wall and roof patterns use a 128px source and must cover all of the
// native 256px repeating tile. An unfilled quadrant produces a black grid.
function checkBuilding(){
  const photo={width:128,height:128};
  global.document={createElement:()=>({
    getContext:()=>({drawImage:(...args)=>assert.deepEqual(args,[photo,0,0,256,256])}),
    toDataURL:()=>'data:image/jpeg;base64,AQ=='
  })};
  const attr={count:3,getX:()=>0,getY:()=>1,getZ:()=>0};
  const block={material:{map:{image:photo}},geometry:{
    attributes:{position:attr,color:attr,normal:attr,uv:attr},addEventListener(){}
  }};
  let calls=0;
  TourTiles.block=(id,data,indices)=>{
    calls++;
    assert.equal(Buffer.from(data,'base64').length,3*32);
    assert.equal(Buffer.from(indices,'base64').length,6);
    return true;
  };
  const id=hyBlock(block,gen);
  assert.ok(id>0);
  assert.equal(hyBlock(block,gen),id);
  assert.equal(calls,1);
  const terrace={material:{map:{image:photo},color:{r:1,g:.25,b:.0625}},
    geometry:{attributes:{position:attr,normal:attr,uv:attr},addEventListener(){}}};
  TourTiles.block=(_id,data)=>{
    const b=Buffer.from(data,'base64');
    assert.ok(Math.abs(b.readFloatLE(24)*2-b.readFloatLE(20))<1e-6);
    assert.ok(Math.abs(b.readFloatLE(28)*4-b.readFloatLE(20))<1e-6);
    return true;
  };
  assert.ok(hyBlock(terrace,gen)>0);
  const queue=[];
  global.requestAnimationFrame=fn=>queue.push(fn);
  const rooms={...terrace,geometry:{...terrace.geometry,attributes:{
    ...terrace.geometry.attributes,position:{...attr,count:9000}
  }}};
  let committed=0;
  TourTiles.block=(_id,data,indices)=>{
    assert.equal(Buffer.from(data,'base64').length,9000*32);
    assert.equal(Buffer.from(indices,'base64').length,9000*2);
    committed++;
    return true;
  };
  assert.equal(hyBlock(rooms,gen,true),0);
  queue.shift()();
  assert.equal(hyBlock(rooms,gen,true),0);
  assert.equal(committed,0);
  queue.shift()();
  assert.ok(hyBlock(rooms,gen,true)>0);
  assert.equal(committed,1);
}
queueMicrotask(()=>queueMicrotask(checkBuilding));

const {hyAtlasAxis}=global;
const samples=Array.from({length:129},(_,i)=>i/128);
const axis=hyAtlasAxis(samples,.52,.58);
assert.equal(axis.src.length,4);
assert.ok(axis.uv(.58)-axis.uv(.52)>.5);
for(let i=0;i<128;i++){
  const x=samples[i],y=samples[i+1];
  assert.ok(axis.uv(y)>axis.uv(x));
  assert.ok(Math.abs(axis.uv((x+y)/2)-(axis.uv(x)+axis.uv(y))/2)<1e-7);
}
assert.equal(hyAtlasAxis(samples,NaN,NaN).uv(.47),.47);

// Decoding an old site's photo must never replace the next site's terrain.
setImmediate(()=>{
  const jobs=[],uploads=[];
  global.document={createElement:()=>({
    getContext:()=>({drawImage(){}}),toBlob:cb=>jobs.push(cb)
  })};
  global.FileReader=class {
    readAsDataURL(blob){this.result='data:image/jpeg;base64,'+blob;this.onload()}
  };
  TourTiles.survey=(v,i,jpeg)=>{uploads.push(jpeg);return true};
  const p={getX:i=>i%129/128,getY:i=>1-Math.floor(i/129)/128,getZ:()=>0};
  const ground={visible:true,children:[],material:{map:{uuid:'map',image:{width:256,height:256}}},
    geometry:{uuid:'a',parameters:{widthSegments:128},attributes:{position:p,uv:p}}};
  const warm=()=>hyLocal(null,null,{getObjectByName:()=>null},null,
    {ground,hyLayers:()=>[]},null,'terrain',true,true);
  warm();warm();
  ground.geometry.uuid='b';warm();
  assert.equal(jobs.length,2);
  jobs[1]('second');jobs[0]('first');
  warm();
  assert.deepEqual(uploads,['second']);
  assert.equal(jobs.length,2);
  const queue=[],rows=[],ranges=[];
  global.requestAnimationFrame=fn=>queue.push(fn);
  global.document.createElement=()=>({
    getContext:()=>({drawImage:(image,x,y,w,h,dx,dy,dw,dh)=>ranges.push([y,h,dy,dh])}),
    toDataURL:()=>'data:image/jpeg;base64,AQ=='
  });
  TourTiles.strip=(generation,token,y)=>{rows.push(y);return true};
  let complete=0;
  TourTiles.finishSurvey=()=>{complete++;return true};
  ground.geometry.uuid='c';
  assert.equal(warm(),'pending');queue.shift()();
  ground.geometry.uuid='d';
  warm();
  while(queue.length)queue.shift()();
  assert.equal(warm(),true);
  assert.equal(complete,1);
  assert.deepEqual(rows,[0,...Array.from({length:16},(_,i)=>i*128)]);
  assert.deepEqual(ranges.slice(1),Array.from({length:16},(_,i)=>[i*16,16,0,128]));
});

(async()=>{
  global.crypto ??= require('node:crypto').webcrypto;
  const origin={latitude:10,longitude:20,bearing:90};
  const inputs=[new Blob(['dem']),new Blob(['rgb']),null];
  const key=await hyHomeKey(origin,inputs);
  assert.match(key,/^[a-f0-9]{64}$/);
  assert.equal(await hyHomeKey({...origin},inputs),key);
  for(const field of Object.keys(origin)){
    assert.notEqual(await hyHomeKey({...origin,[field]:origin[field]+1},inputs),key);
  }
  assert.notEqual(await hyHomeKey(origin,[inputs[0],new Blob(['bgr']),null]),key);
  assert.equal(await hyHomeKey(origin,null),'');
})().catch(error=>{console.error(error);process.exitCode=1});
