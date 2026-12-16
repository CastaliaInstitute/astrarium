import * as THREE from './vendor/three.module.js';

// A moving 4x4 window of native 256px imagery. Tile indices wrap in the
// texture, not on the ground, so retained tiles never need to be copied.
const zoom=18,count=2**zoom,side=4,px=256;
const metres=2*Math.PI*6371000/count;
const wrap=(x,n)=>((x%n)+n)%n;
const root='https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/';
export function createRoadImagery(compact) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=side*px;
  const ctx=canvas.getContext('2d');
  const map=new THREE.CanvasTexture(canvas);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.flipY=false;
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=compact?4:8;
  const centre={value:new THREE.Vector4()},frame={value:new THREE.Vector4()},strength={value:0};
  const cells=new Map();
  let dirty=false,lastUpload=-Infinity,lastScan=-Infinity,pending=0;
  function apply(material) {
    const before=material.onBeforeCompile,key=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>key+'-road-imagery';
    material.onBeforeCompile=function(shader,renderer){
      before.call(this,shader,renderer);
      Object.assign(shader.uniforms,{roadPhotos:{value:map},roadCentre:centre,roadFrame:frame,roadStrength:strength});
      shader.vertexShader='varying vec2 roadXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nroadXZ=(modelMatrix*vec4(position,1.)).xz;');
      shader.fragmentShader=`varying vec2 roadXZ;
        uniform vec4 roadCentre,roadFrame;
        uniform float roadStrength;
        uniform sampler2D roadPhotos;
      `+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        vec2 delta=roadXZ-roadCentre.xy;
        vec2 cell=roadCentre.zw+mat2(roadFrame.x,-roadFrame.y,roadFrame.y,roadFrame.x)*delta;
        vec2 edge=min(cell,vec2(4.)-cell);
        float photoWeight=roadStrength*smoothstep(.04,.62,min(edge.x,edge.y));
        if(photoWeight>0.){
          vec4 nearby=texture2D(roadPhotos,(cell+roadFrame.zw)*.25);
          diffuseColor.rgb=mix(diffuseColor.rgb,nearby.rgb,nearby.a*photoWeight);
        }
      `);
    };
  }
  async function request(tile) {
    pending++;tile.busy=true;
    try {
      const response=await fetch(root+zoom+'/'+tile.y+'/'+wrap(tile.x,count)+'?blankTile=false',{signal:AbortSignal.timeout(7500)});
      if(!response.ok || response.status===204 || response.headers.get('blank-tile')==='true')throw Error();
      const blob=await response.blob();
      if(!blob.size)throw Error();
      const photo=await createImageBitmap(blob);
      try {
        if(cells.get(tile.slot)!==tile)return;
        if(photo.width!==px || photo.height!==px)throw Error();
        ctx.drawImage(photo,tile.col*px,tile.row*px);
        tile.ready=dirty=true;
      } finally {photo.close();}
    } catch {tile.retry=performance.now()+30000;}
    finally {pending--;tile.busy=false;}
  }
  function update(now,lat,lon,origin,east,forward,speed,height,enabled){
    if(!enabled || height>280 || Math.abs(lat)>1.48 || speed>100){strength.value=0;return;}
    const width=metres*Math.cos(lat);
    const u=(.5+lon/(2*Math.PI))*count,v=(.5-Math.asinh(Math.tan(lat))/(2*Math.PI))*count;
    const lead=Math.min(.55,speed*3/width);
    const left=Math.round(u+forward.x*lead)-2,top=Math.round(v+forward.z*lead)-2;
    centre.value.set(origin.x,origin.z,u-left,v-top);
    frame.value.set(east.x/width,east.y/width,wrap(left,side),wrap(top,side));
    strength.value=1-THREE.MathUtils.smoothstep(height,110,280);
    if(now-lastScan<120)return;
    lastScan=now;
    const queue=[];
    let cleared=false;
    for(let x=left;x<left+side;x++)for(let y=top;y<top+side;y++){
      const col=wrap(x,side),row=wrap(y,side),slot=row*side+col;
      let tile=cells.get(slot);
      if(!tile || tile.x!==x || tile.y!==y){
        if(tile?.ready){ctx.clearRect(col*px,row*px,px,px);cleared=dirty=true;}
        tile={x,y,col,row,slot,retry:0};
        cells.set(slot,tile);
      }
      if(!tile.ready&&!tile.busy&&now>=tile.retry){
        tile.distance=Math.hypot(x+.5-u-forward.x*lead,y+.5-v-forward.z*lead);
        queue.push(tile);
      }
    }
    queue.sort((a,b)=>a.distance-b.distance);
    while(pending<(compact?2:4)&&queue.length)request(queue.shift());
    if(dirty&&(cleared||now-lastUpload>330)){map.needsUpdate=true;dirty=false;lastUpload=now;}
  }
  return {apply,update,get visible(){return strength.value>0 && [...cells.values()].some(t=>t.ready);}};
}
