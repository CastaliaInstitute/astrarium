// Keep cached network responses in the WebView, send only a tile's first
// visible mesh to GLES. Camera-relative matrices are computed as doubles.
window.hyFlight=(()=>{
 const tileInfo=new WeakMap();
 let generation=-1, sceneActive=false, serial=1;
 function encode(array){
   const b=new Uint8Array(array.buffer,array.byteOffset,array.byteLength);
   let raw='';
   for(let j=0;j<b.length;j+=8192)raw+=String.fromCharCode(...b.subarray(j,j+8192));
   return btoa(raw);
 }
 function prepare(mesh,building=false,background=false){
   const state=tileInfo.get(mesh);
   if(state && state.generation===generation){
     if(state.id || !state.staged || background)return state.id;
     state.closed=true; // direct inspection overtook the staged transfer
   }
   const info={id:0,generation};
   tileInfo.set(mesh,info);
   const photo=mesh.material.map?.image;
   if(!photo)return 0;
   const upload=bytes=>{
     if(info.closed||info.generation!==generation)return;
     const g=mesh.geometry;
     const {position:p,uv:u,color,normal}=g.attributes;
     const stride=building?8:5,buf=new Float32Array(p.count*stride);
     info.staged=background && building && p.count>4095;
     let cursor=0;
     function batch(){
     if(info.closed||info.generation!==generation)return;
     const end=info.staged?Math.min(p.count,cursor+4095):p.count;
     for(let i=cursor;i<end;i++){
       const base=stride*i;
       buf[base]=p.getX(i);buf[base+1]=p.getY(i);buf[base+2]=p.getZ(i);
       buf[base+3]=u.getX(i);buf[base+4]=mesh.material.map.flipY?1-u.getY(i):u.getY(i);
       if(building){
         const light=.82+.24*Math.max(0,normal.getY(i)*.8-normal.getX(i)*.45-normal.getZ(i)*.35);
         // Cliff Palace uses a single sandstone tint for its terrace and
         // per-vertex tones for the rooms. Both multiply the masonry texture.
         const tint=mesh.material.color;
         buf[base+5]=light*Math.sqrt((tint?.r??1)*(color?color.getX(i):1));
         buf[base+6]=light*Math.sqrt((tint?.g??1)*(color?color.getY(i):1));
         buf[base+7]=light*Math.sqrt((tint?.b??1)*(color?color.getZ(i):1));
       }
     }
     cursor=end;
     if(cursor<p.count){requestAnimationFrame(batch);return;}
     const id=serial++;
     const indices=building?Uint16Array.from({length:p.count},(_,i)=>i):g.index.array;
     if(building?TourTiles.block(id,encode(buf),encode(indices),bytes):TourTiles.tile(id,encode(buf),encode(indices),bytes))info.id=id;
     else {tileInfo.delete(mesh);console.warn('Native terrain upload refused',mesh.name);}
     }
     batch();
   };
   mesh.geometry.addEventListener('dispose',()=>{info.closed=true;if(info.id)TourTiles.drop(info.id)});
   if(photo._source){
     const file=new FileReader();
     file.onerror=()=>tileInfo.delete(mesh);
     file.onload=()=>upload(file.result.split(',')[1]);
     file.readAsDataURL(photo._source);
   }else{
     const c=document.createElement('canvas');c.width=c.height=256;
     c.getContext('2d').drawImage(photo,0,0,256,256);
     upload(c.toDataURL('image/jpeg',.91).split(',')[1]);
   }
   return info.id;
 }
 // Terrain arrives before visibility. Keep one reader per mesh and reuse
 // the same upload when the frustum reaches it.
 window.hyPrepareTile=mesh=>{
   if(!window.TourTiles || !mesh.material.map?.image)return;
   generation=TourTiles.generation();
   if(generation)prepare(mesh);
 };
 window.hyBlock=(m,gen,background=false)=>{generation=gen;return prepare(m,true,background)};
 return (THREE,renderer,scene,terrain,camera,clip)=>{
   if(!window.TourTiles || !terrain.visible)return false;
   generation=TourTiles.generation();
   if(!generation)return false;
   scene.updateMatrixWorld();
   const ship=scene.getObjectByName('Nautilus');
   if(!ship?.visible)return false;
   const departing=!sceneActive && window.hyFlight.active;
   const tmp=new THREE.Matrix4();
   const packet=clip.elements.concat(tmp.multiplyMatrices(clip,ship.matrixWorld).elements);
   const frustum=new THREE.Frustum().setFromProjectionMatrix(clip);
   let ready=true;
   terrain.traverseVisible(mesh=>{
     if(!mesh.isMesh||!frustum.intersectsObject(mesh))return;
     const id=prepare(mesh);
     if(!id){ready=false;return}
     packet.push(id,...tmp.multiplyMatrices(clip,mesh.matrixWorld).elements);
   });
   if(!ready||packet.length===32){
     if(sceneActive || departing)return true;
     return false;
   }
   if(!sceneActive){
     if(departing)window.hyFlight.reset(true);
     window.hyFlight.active=true;
     // A native approach and its inspection share the presentation queue.
     window.hyFlight.reset=(handoff=false)=>{sceneActive=false;window.hyFlight.inTransit=false;window.hyFlight.active=false;if(!handoff)TourTiles.end();};
     window.hyFlight.inTransit=sceneActive=true;
     if(!departing){renderer.setClearColor(0,0);renderer.clear();}
     console.info('Native flight started', (packet.length-32)/17);
   }
   TourTiles.flight(packet);
   NautilusGL.camera(clip.elements);
   return true;
 };
})();

// Local survey coordinates already include the Three.js asset's placement,
// bearing and scale. Pass those transforms unchanged to the native renderer.
// Align texture density changes to existing grid lines. Terrain positions never
// move. This keeps fine ortho pixels near the inspection while the outer bands
// still cover the entire survey inside the same 2048 x 2048 texture.
function hyAtlasAxis(samples,lo,hi){
 const unit=[0,1];
 if(!(lo>0 && hi<1 && hi>lo && hi-lo<.55))return {src:unit,dst:unit,uv:x=>x};
 const a=samples.filter(x=>x<=lo).pop(),b=samples.find(x=>x>=hi);
 if(!(a>.005 && b<.995 && b-a<.6))return {src:unit,dst:unit,uv:x=>x};
 const src=[0,a,b,1],dst=[0,.15625,.84375,1];
 const uv=x=>{
   const i=x<a?0:x<b?1:2;
   return dst[i]+(x-src[i])*(dst[i+1]-dst[i])/(src[i+1]-src[i]);
 };
 return {src,dst,uv};
}
// The prepared mesh is valid only for this origin and these source rasters.
window.hyHomeKey=async(site,rasters)=>{
 if(!rasters?.[0]||!rasters[1]||!window.crypto?.subtle)return '';
 try{
   const source=new Blob([JSON.stringify(['ground-v1',site.latitude,site.longitude,site.bearing,
     rasters.map(r=>r?.size||0)]),...rasters.filter(Boolean)]);
   const digest=await crypto.subtle.digest('SHA-256',await source.arrayBuffer());
   return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
 }catch(e){return '';}
};
window.hyLocal=(()=>{
 let key=null, active=false, lastScan=0, pending=null, token=0;
 const scans=new Map([
   ['taos-pueblo-north-house-oh3d.glb',[339325,-1]],
   ['taos-pueblo-south-house-oh3d.glb',[204279,-3]],
   ['mesa-verde-spruce-tree-house-masonry-oh3d.glb',[456689,-9]],
   ['taos-west-plaza.glb',[142883,-4]]
 ]);
 function encode(a){
   const b=new Uint8Array(a.buffer);let s='';
   for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));
   return btoa(s);
 }
 function groundMesh(ground,layers,job,driveway){
   const g=ground.geometry, n=g.parameters.widthSegments;
   const vertices=new Float32Array(129*129*5), indices=new Uint16Array(128*128*6);
   const {position:p,uv}=g.attributes;
   // Keep the fine elevation samples near the inspection target.
   const cliff=n===256 && ground.geometry.userData?.spacing?.core===88;
   const sample=i=>{
     const d=i-64,a=Math.abs(d);
     // Retain every second DEM sample across the palace shelf. Increase
     // spacing outside the shelf using the projected grid layout.
     if(cliff)return 2*i;
     if(n>=512)return n/2+Math.sign(d)*Math.round(a<=48?a*n/128:n*3/8+(a-48)*n/128);
     return n<=128?Math.round(i*n/128):n/2+Math.sign(d)*Math.round(a<=40?a:40+(a-40)*(n/2-40)/24);
   };
   let k=0;
   for(let y=0;y<=128;y++)for(let x=0;x<=128;x++){
     const i=y*129+x,j=sample(y)*(n+1)+sample(x);
     const px=p.getX(j),pz=p.getZ(j);
     const h=driveway?.ground(px,pz);
     vertices.set([px,Number.isFinite(h)?h:p.getY(j),pz,uv.getX(j),driveway?uv.getY(j):1-uv.getY(j)],5*i);
     if(x<128&&y<128){indices.set([i,i+129,i+1,i+129,i+130,i+1],k);k+=6;}
   }
   const detail=layers[1]?.[0]?.image?layers[1]:layers[2]?.[0]?.image?layers[2]:null;
   const r=detail?.[1];
   const axis=(step,offset)=>Array.from({length:129},(_,i)=>vertices[i*step*5+offset]);
   const u=hyAtlasAxis(axis(1,3),r?.x,r?.x+r?.z);
   const v=hyAtlasAxis(axis(129,4),1-r?.y-r?.w,1-r?.y);
   for(let i=0;i<vertices.length;i+=5){
     vertices[i+3]=u.uv(vertices[i+3]);vertices[i+4]=v.uv(vertices[i+4]);
   }
   const c=document.createElement('canvas');
   const sliced=job && typeof TourTiles.strip==='function';
   c.width=2048;c.height=sliced?128:2048;
   let row=0;
   const ctx=c.getContext('2d');
   function paint(image,x,y,w,h,inset){
     for(let i=0;i<u.src.length-1;i++)for(let j=0;j<v.src.length-1;j++){
       const left=Math.max(x+w*inset,u.src[i]), right=Math.min(x+w*(1-inset),u.src[i+1]);
       const top=Math.max(y+h*inset,v.src[j]), bottom=Math.min(y+h*(1-inset),v.src[j+1]);
       if(right<=left||bottom<=top)continue;
       const y0=2048*v.uv(top), y1=2048*v.uv(bottom);
       const first=Math.max(y0,row),last=Math.min(y1,row+c.height);
       if(last<=first)continue;
       const sy=(bottom-top)*image.height/h/(y1-y0);
       ctx.drawImage(image,(left-x)*image.width/w,(top-y)*image.height/h+(first-y0)*sy,
         (right-left)*image.width/w,(last-first)*sy,
         2048*u.uv(left),first-row,2048*(u.uv(right)-u.uv(left)),last-first);
     }
   }
   const base=ground.material.map.image;
   function paintRow(){
   paint(base,0,0,1,1,0);
   for(const [map,rect,gain] of layers)if(map?.image && rect.z>0 && rect.w>0){
     const lum=gain ? Math.pow(.213*gain.x+.715*gain.y+.072*gain.z,1/2.2) : 1;
     ctx.filter=Math.abs(lum-1)>.01?'brightness('+lum+')':'none';
     for(let pass=1;pass<=4;pass++){
       ctx.globalAlpha=1/(5-pass);
       paint(map.image,rect.x,1-rect.y-rect.w,rect.z,rect.w,.016*pass);
     }
     ctx.filter='none';ctx.globalAlpha=1;
   }
   }
   if(sliced){
     const id=++token;
     const data=encode(vertices),elements=encode(indices);
     const step=()=>{
       if(job!==pending)return;
       try{
         paintRow();
         const jpeg=c.toDataURL('image/jpeg',.92).split(',')[1];
         if(!TourTiles.strip(job.gen,id,row,jpeg)){pending=null;return;}
         row+=128;
         if(row<2048){requestAnimationFrame(step);return;}
         pending=null;
         if(TourTiles.finishSurvey(job.gen,id,data,elements)){
           key=job.stamp;
           console.info('Native survey buffered',job.name);
         }
       }catch(e){pending=null;console.warn('Survey strip fallback',e.message);}
     };
     requestAnimationFrame(step);
     return false;
   }
   paintRow();
   console.info('Survey atlas',layers.map(([m])=>m?.image?.width||0).join('/'),u.src.length,v.src.length);
   if(job && c.toBlob){
     const data=encode(vertices),elements=encode(indices);
     c.toBlob(blob=>{
       c.width=c.height=1;
       if(job!==pending)return;
       if(!blob){pending=null;return;}
       const file=new FileReader();
       file.onerror=()=>{if(job===pending)pending=null};
       file.onload=()=>{
         if(job!==pending)return;
         pending=null;
         if(job.gen!==TourTiles.generation())return;
         if(TourTiles.survey(data,elements,file.result.split(',')[1])){
           key=job.stamp;
           console.info('Native survey buffered',job.name);
         }
       };
       file.readAsDataURL(blob);
     },'image/jpeg',.92);
     return false;
   }
   const jpeg=c.toDataURL('image/jpeg',.92).split(',')[1];
   c.width=c.height=1;
   if(driveway?.hyHomeKey && TourTiles.saveHome)
     return TourTiles.saveHome(driveway.hyHomeKey,encode(vertices),encode(indices),jpeg);
   return TourTiles.survey(encode(vertices),encode(indices),jpeg);
 }
 let launchStamp,launchFailed=false;
 window.hyDriveway=(T,renderer,terrain,camera,ship,elapsed)=>{
   const gen=window.TourTiles?.generation();
   const ground=terrain.group.children[0];
   if(!gen||!ground?.material?.map||launchFailed)return false;
   const stamp=gen+'/'+ground.geometry.uuid;
   if(launchStamp!==stamp){
     try{
       const restored=terrain.hyHomeKey && TourTiles.restoreHome?.(terrain.hyHomeKey);
       if(!restored && !groundMesh(ground,[],null,terrain))throw Error('terrain rejected');
     }catch(e){launchFailed=true;console.warn('Driveway fallback',e.message);return false}
     launchStamp=stamp;
     key=null;
     pending=null;
     hyFlight.active=true;
     hyFlight.reset=(departing=false)=>{hyFlight.active=false;if(!departing)TourTiles.end()};
     renderer.setClearColor(0,0);renderer.clear();
     for(let el=renderer.domElement;el;el=el.parentElement)el.style.background='transparent';
     console.info('Native driveway ready');
   }
   camera.updateMatrixWorld();ship.updateWorldMatrix(true,false);
   const clip=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
   const shipClip=new T.Matrix4().multiplyMatrices(clip,ship.matrixWorld);
   TourTiles.flight([...clip.elements,...shipClip.elements,elapsed<3.1?-5:-6,...clip.elements,-2,...clip.elements]);
   NautilusGL.camera(clip.elements);
   return true;
 };
 return (T,renderer,scene,camera,earth,asset,name,enabled,preload=false,automatic=false)=>{
   const ground=earth.ground,ship=scene.getObjectByName('Nautilus');
   if(!enabled||(!preload&&!ship?.visible)||!ground.visible||!ground.material.map||!earth.hyLayers)return false;
   // A plain terrain pass has no separate structures. Leave cities, caves,
   // specimens, additional scene objects and visible non-survey models in WebGL.
   const children=ground.children.filter(o=>o.visible);
   const blocks=[];
   for(const group of children){
     const palace=group.name==='Cliff Palace';
     if((!palace && group.name!=='Mapped neighbourhood')||group.children.length!==2)return false;
     for(const m of group.children){
       const a=m.geometry?.attributes;
       if(!m.visible||!m.isMesh||m.isInstancedMesh||m.geometry.index||!a?.normal||(!a.color&&!(palace&&m.material.color))||!a.uv||
           !m.material.map?.image||!a.position.count||a.position.count>60000)return false;
       blocks.push(m);
     }
   }
   const plain=(!asset || (!asset.visible && asset.userData.terrain)) &&
     ground.geometry.parameters?.widthSegments>=128;
   if(!plain && (!asset?.visible || !scans.has(name)))return false;
   const [count,scanId]=plain?[0,-2]:scans.get(name);
   let scan;
   if(!plain){
     asset.traverseVisible(m=>{if(m.isMesh&&m.geometry.attributes.position.count===count)scan=m});
     if(!scan)return false;
   }
   const gen=TourTiles.generation(), layers=earth.hyLayers();
   if(!gen)return false;
   const stamp=[gen,ground.geometry.uuid,ground.material.map.uuid,...layers.map(([m])=>m?.uuid)].join('/');
   // Prepare architecture alongside the survey strips during transit.
   const ids=blocks.map(m=>window.hyBlock(m,gen,preload));
   if(pending && pending.stamp!==stamp)pending=null;
   if(stamp!==key){
     if(preload && pending)return 'pending';
     // A direct visit and an approach that outruns the encoder still
     // require the correct terrain before the first local frame.
     pending=preload?{stamp,gen,name}:null;
     try{if(!groundMesh(ground,layers,pending))return pending?'pending':false;}
     catch(e){pending=null;console.warn('Survey fallback',e.message);return false;}
     pending=null;
     key=stamp;
   }
   if(ids.some(id=>!id))return preload?'pending':false;
   if(preload)return true;
   scene.updateMatrixWorld();camera.updateMatrixWorld();
   const clip=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
   const mvp=m=>new T.Matrix4().multiplyMatrices(clip,m.matrixWorld).elements;
   if(active && lastScan!==scanId)hyFlight.reset();
   if(!active){
     lastScan=scanId;
     const arriving=hyFlight.active && automatic;
     if(hyFlight.active)hyFlight.reset(arriving);
     active=hyFlight.active=true;
     hyFlight.reset=(departing=false)=>{active=hyFlight.active=false;if(!departing)TourTiles.end()};
     renderer.setClearColor(0,0);renderer.clear();
     for(let el=renderer.domElement;el;el=el.parentElement)el.style.background='transparent';
     console.info('Native inspection started',name);
   }
   const packet=[...clip.elements,...mvp(ship)];
   if(scan)packet.push(scanId,...mvp(scan));
   packet.push(-2,...mvp(ground));
   blocks.forEach((m,i)=>packet.push(ids[i],...mvp(m)));
   if(automatic)TourTiles.flight(packet);else TourTiles.manual(packet);
   NautilusGL.camera(clip.elements);
   return true;
 };
})();

window.hyAtlasAxis=hyAtlasAxis;

// Keep route, controls and cave map in the simulator. Only geometry is baked.
window.hyCave=(T,renderer,scene,camera,escort,lamps,day,id,automatic,headlights)=>{
 const ship=scene.getObjectByName('Nautilus');
 if(!ship||!window.TourTiles?.generation())return false;
 if(hyFlight.cave!==id){
   if(hyFlight.active)hyFlight.reset();
   hyFlight.active=true;hyFlight.cave=id;
   hyFlight.reset=()=>{hyFlight.active=false;hyFlight.cave=0;TourTiles.end()};
   renderer.setClearColor(0,0);renderer.clear();
   for(let el=renderer.domElement;el;el=el.parentElement)el.style.background='transparent';
   console.info('Native cave started',id);
 }
 ship.updateWorldMatrix(true,false);
 const clip=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
 const shipClip=new T.Matrix4().multiplyMatrices(clip,ship.matrixWorld);
 const data=[...camera.position.toArray(),day];
 for(let i=0;i<6;i++){
   const lamp=lamps[i];
   if(lamp)data.push(...lamp.position.toArray(),lamp.intensity*.75);
   else data.push(0,0,0,0);
 }
 const light=escort.fixtures[0].light;
 const ray=light.target.position.clone().sub(light.position).normalize();
 data.push(...light.position.toArray(),headlights?.58:0,...ray.toArray(),0);
 while(data.length<48)data.push(0);
 const packet=[...clip.elements,...shipClip.elements,id,...data.slice(0,16),-10,...data.slice(16,32),-11,...data.slice(32)];
 if(automatic)TourTiles.flight(packet);else TourTiles.manual(packet);
 NautilusGL.camera(clip.elements);
 return true;
};
