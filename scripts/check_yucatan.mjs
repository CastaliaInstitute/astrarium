import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadLandingTerrain} from '../parent-pwa/saucer-terrain.js';
import {terrainTour} from '../parent-pwa/saucer-terrain-tour.js';
import {buildChanHol} from '../parent-pwa/models/landmarks/chan-hol.js';

const fetchBefore=globalThis.fetch;
try {
  globalThis.fetch=async url=>new Response(await readFile(url));
  for(const [id,name] of [['yucatan','chan-hol'],['gliht','gliht']]){
    const stop=terrainTour.find(t=>t.id===id);
    const dem=new URL('../parent-pwa/terrain-data/yucatan/'+name+'.tif',import.meta.url);
    const terrain=await loadLandingTerrain(stop,undefined,{dem});
    assert(Math.abs(terrain.ground(0,0))<.01);
    assert(Number.isFinite(terrain.ground(120,-120)));
    if(id==='gliht'){
      assert(Number.isNaN(terrain.ground(130,0)));
      assert(terrain.elevation>3 && terrain.elevation<4);
    } else {
      const site=buildChanHol();
      site.userData.fitRim(terrain.ground);
      const rim=site.children.find(c=>c.geometry?.type==='RingGeometry');
      assert(rim.geometry.attributes.position.array.every(Number.isFinite));
      assert(terrain.elevation>11 && terrain.elevation<12);
    }
    console.log(id,terrain.elevation.toFixed(2),'m');
    terrain.dispose();
  }
}finally{
  globalThis.fetch=fetchBefore;
}
