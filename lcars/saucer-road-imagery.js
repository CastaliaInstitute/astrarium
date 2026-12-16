import * as THREE from './vendor/three.module.js';

// A moving window of native 256px imagery. Tile indices wrap in the
// texture, not on the ground, so retained tiles never need to be copied.
const px=256;
const wrap=(x,n)=>((x%n)+n)%n;
const root='https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/';
export function createRoadImagery(compact) {
  let pending=0;
  // Insert each shader block immediately after map_fragment, so the
  // widest layer paints first and missing fine tiles reveal its pixels.
  const layers=[layer(19,3),layer(18,4),layer(16,4)];
  function apply(material){for(const l of layers)l.apply(material);}
  function update(...args){
    const queue=[];
    for(const l of layers)l.update(queue,...args);
    queue.sort((a,b)=>a.distance-b.distance);
    while(pending<(compact?3:5)&&queue.length)queue.shift().load();
  }
  return {apply,update,get visible(){return layers.some(l=>l.visible);},
    get ready(){return layers.some(l=>l.ready);}};
  function layer(zoom,side){
    const count=2**zoom;
    const metres=2*Math.PI*6371000/count;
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
    let dirty=false,lastUpload=-Infinity,lastScan=-Infinity,current,lastX,lastY;
    function apply(material) {
      const before=material.onBeforeCompile,key=material.customProgramCacheKey();
      material.customProgramCacheKey=()=>key+'-road-imagery';
      material.onBeforeCompile=function(shader,renderer){
        before.call(this,shader,renderer);
        shader.uniforms['roadPhotos'+zoom]={value:map};
        shader.uniforms['roadCentre'+zoom]=centre;
        shader.uniforms['roadFrame'+zoom]=frame;
        shader.uniforms['roadStrength'+zoom]=strength;
        if(zoom===19){
          shader.vertexShader='varying vec2 roadXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\nroadXZ=(modelMatrix*vec4(position,1.)).xz;');
          shader.fragmentShader='varying vec2 roadXZ;\n'+shader.fragmentShader;
        }
        shader.fragmentShader=`uniform vec4 roadCentre${zoom},roadFrame${zoom};
          uniform float roadStrength${zoom};
          uniform sampler2D roadPhotos${zoom};
        `+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        {
          vec4 centre=roadCentre${zoom},frame=roadFrame${zoom};
          vec2 cell=centre.zw+mat2(frame.x,-frame.y,frame.y,frame.x)*(roadXZ-centre.xy);
          vec2 edge=min(cell,vec2(${side}.)-cell);
          float weight=roadStrength${zoom}*smoothstep(.04,.64,min(edge.x,edge.y));
          if(weight>0.){
            vec4 photo=texture2D(roadPhotos${zoom},(cell+frame.zw)/${side}.);
            diffuseColor.rgb=mix(diffuseColor.rgb,photo.rgb,photo.a*weight);
          }
        }`);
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
    function update(queue,now,lat,lon,origin,east,forward,speed,height,enabled,driving){
      if((zoom!==18&&!driving) || !enabled || height>280 || Math.abs(lat)>1.48 || speed>100){strength.value=0;return;}
      const width=metres*Math.cos(lat);
      const u=(.5+lon/(2*Math.PI))*count,v=(.5-Math.asinh(Math.tan(lat))/(2*Math.PI))*count;
      const lead=Math.min(side===3?.46:.76,speed*(zoom===16?8:3)/width);
      const dx=(forward.x*east.x+forward.z*east.y)*lead;
      const dy=(forward.z*east.x-forward.x*east.y)*lead;
      const left=Math.round(u+dx-side/2),top=Math.round(v+dy-side/2);
      centre.value.set(origin.x,origin.z,u-left,v-top);
      frame.value.set(east.x/width,east.y/width,wrap(left,side),wrap(top,side));
      strength.value=1-THREE.MathUtils.smoothstep(height,110,280);
      if(now-lastScan<120 && frame.value.z===lastX && frame.value.w===lastY)return;
      lastX=frame.value.z;lastY=frame.value.w;
      lastScan=now;
      let cleared=false;
      for(let x=left;x<left+side;x++)for(let y=top;y<top+side;y++){
        const col=wrap(x,side),row=wrap(y,side),slot=row*side+col;
        let tile=cells.get(slot);
        if(!tile || tile.x!==x || tile.y!==y){
          if(tile?.ready){ctx.clearRect(col*px,row*px,px,px);cleared=dirty=true;}
          tile={x,y,col,row,slot,retry:0};
          cells.set(slot,tile);
        }
        if(x===Math.floor(u)&&y===Math.floor(v))current=tile;
        if(!tile.ready&&!tile.busy&&now>=tile.retry){
          tile.load=()=>request(tile);
          tile.distance=(zoom===19?.15:0)+Math.hypot(x+.5-u-dx,y+.5-v-dy);
          queue.push(tile);
        }
      }
      if(dirty&&(cleared||now-lastUpload>330)){map.needsUpdate=true;dirty=false;lastUpload=now;}
    }
    return {apply,update,get ready(){return strength.value>0 && current?.ready;},get visible(){return strength.value>0 && [...cells.values()].some(t=>t.ready);}};
  }
}
