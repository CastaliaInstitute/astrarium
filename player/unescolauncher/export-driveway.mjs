// Bake the fixed driveway scenery from the same local terrain and forest mask.
import {chromium} from 'playwright';
import * as T from '../../parent-pwa/vendor/three.module.js';
import {saveMesh} from '../nautilusgl/mesh.mjs';
import {fileURLToPath} from 'node:url';
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage();
 const root=new URL('../../parent-pwa/',import.meta.url);
 await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   if(url.origin!=='http://localhost')return route.abort();
   if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<html></html>'});
   return route.fulfill({path:fileURLToPath(new URL('.'+url.pathname,root))});
 });
 await page.goto('http://localhost/');
 const data=await page.evaluate(async()=>{
   const {loadLandingTerrain,monumentDriveway:site}=await import('/saucer-terrain.js');
   const terrain=await loadLandingTerrain(site,AbortSignal.timeout(30000),site.terrain);
   const group=terrain.group;
   group.remove(...group.children.slice(0,2));
   return group.toJSON();
 });
 const group=new T.ObjectLoader().parse(data);
 // Preserve every tree and trunk transform. Reduce the distant canopy
 // to a tapered silhouette and retain tiered branches near the driveway.
 group.traverse(o=>{
   if(!o.isInstancedMesh)return;
   const near=o.count<200;
   if(o.instanceColor){
     const geom=new T.ConeGeometry(.31,.86,near?8:5,near?10:1, true).translate(0,.57,0);
     const a=geom.attributes.position;
     for(let i=0;i<a.count;i++){
       const f=(near && Math.floor(i/9)%2===0?.61:1)*(.91+.15*Math.sin(i*5));
       a.setX(i,a.getX(i)*f);a.setZ(i,a.getZ(i)*f);
     }
     geom.computeVertexNormals();
     o.geometry=geom;
   }else o.geometry=new T.CylinderGeometry(.044,.14,1,4,1,true);
   o.userData.endRange=true;
 });
 saveMesh(group,'src/main/assets/driveway.mesh');
}finally{await browser.close()}
