// Build the browser tour into an existing Pages tree. The offline reel and
// native renderer have independent quality profiles and retain their assets.
import {build} from 'esbuild';
import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {resolve,join,basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {planResidents,planFliers} from '../parent-pwa/dinosaurs/island-continuous-flight.js';
const root=fileURLToPath(new URL('../',import.meta.url));
const src=join(root,'parent-pwa/dinosaurs');
const output=resolve(process.argv[2]),dir=join(output,'dinosaurs');
const compact=join(dir,'live-models');
const version='reality2';
const read=name=>readFile(join(src,name),'utf8');
await Promise.all([mkdir(compact,{recursive:true}),mkdir(join(output,'tour'),{recursive:true})]);
const [page,css,instances]=await Promise.all([read('tour.html'),read('tour.css'),readFile(join(root,'player/safari/batch.js'),'utf8')]);
const residents=planResidents(),fliers=planFliers();
const files=new Set([...residents,...fliers].map(a=>basename(a.model.file)));
await Promise.all([...files].map(name=>copyFile(join(root,'player/safari/build/projector/animated',name),join(compact,name))));
const realityCss=(await read('../saucer-reality.css')).replaceAll('#world','#tour');
const safariCss=await read('tour-reality.css');
const html=page.replace('<title>Saurian Safari · Live tour</title>','<title>Nautilus Reality View · Saurian Safari</title>').replace('<head>','<head>\n<base href="../dinosaurs/">')
 .replace('./navigation/?embed=1','../map/?embed=1').replace('./island.html','../map/').replace('./island-reel.html','../')
 .replace(/tour\.(js|css)\?v=\w+/g,'live-'+version+'.$1');
const changes={
 'tour.js':[['./tour-fossils.json','./collections-edge3.json'],
  ['import {noteAt}',"import {installReality} from './tour-reality.js';\nimport {noteAt}"],
  ['  live=reel.live;',`  live=reel.live;
  installReality(tour,reel,drivingSurface,()=>({yaw,pitch,zoom,stopped,watching,
    fieldLab:!!labReturn,phase:byId('mode').textContent}),()=>{
      yaw=state.heading-Math.PI/2;pitch=.28;zoom=22;
    });`]],
 'island-geography.js':[['terrainSegments = 420','terrainSegments = 160']],
 'island-continuous-flight.js':[
  // Keep the source color maps and fade in screen space instead of
  // running procedural scale, noise and bump shaders on every fragment.
  [`      for(const material of [node.material].flat()){
        detailSkin(material,box,avatar.marine,airborne,visibility);
        if(avatar.marine)addLagoonLight(material,waterClock,islandFootprintScale,lagoon);
        else canopyShade?.apply(material);
      }`,`      const skin=source=>{
        const mat=new T.MeshLambertMaterial({map:source.map,color:source.color,side:source.side,
          vertexColors:source.vertexColors,alphaTest:source.alphaTest});
        mat.onBeforeCompile=shader=>{
          shader.uniforms.fade=visibility;
          shader.fragmentShader='uniform float fade;\\n'+shader.fragmentShader.replace('#include <color_fragment>',
            '#include <color_fragment>\\nif(fade<1. && fract(dot(gl_FragCoord.xy,vec2(.43,.71)))>fade)discard;');
        };
        return mat;
      };
      node.material=Array.isArray(node.material)?node.material.map(skin):skin(node.material);`],
  ['const allResidents=planResidents();','const allResidents='+JSON.stringify(residents)+';'],
  // Limit network competition with the opening herd. Fliers sharing
  // a model can use the browser cache once the first copy has loaded.
  ['...needed,...fliers','...needed,...fliers.filter(a=>Math.abs(a.encounter-time)<17||distance(a)<210)'],
  ['const fliers=planFliers();','const fliers='+JSON.stringify(fliers)+';'],
  ['new URL(model.file,import.meta.url)',"new URL(model.file.replace('./animated/','./live-models/'),import.meta.url)"],
  ['if(value?.isTexture) value.dispose();','if(value?.isTexture){value.dispose();if(!T.Cache.enabled)value.image?.close?.();}'],
  ['    frame.add(body);',`    frame.add(body);
    const updateBody=body.updateMatrixWorld;
    body.updateMatrixWorld=function(force){if(this.visible)updateBody.call(this,force);};`],
 ],
 'island-reel-vegetation.js':[
  ['const groupSize=distant?72:148;', 'const groupSize=distant?100:165;'],
  ['crownTemplate(kind,interactive));','crownTemplate(kind,interactive,true));'],
 ],
 'island-reel-scene.js':[
  ['antialias:true','antialias:false,powerPreference:"high-performance"'],
  ['skyFill.intensity=.65+.38*rainfall;', 'skyFill.intensity=1.75+.24*rainfall;'],
  ['scene.environment = texture;', 'scene.environment = null;'],
  ['renderer.shadowMap.enabled = true;', 'renderer.shadowMap.enabled = false;'],
  ['renderer.shadowMap.enabled=enabled;', 'renderer.shadowMap.enabled=false;'],
  ['reelDetail:continuous?fitSaucerReelDetail:null','reelDetail:null'],
  ['    finishNautilus(fleet.ship);',''],
  ['flight.pose(wildlifeTime,camera);','flight.pose(wildlifeTime,camera,true);'],
  ['const liveExposure=interactive&&','const liveExposure=false&&'],
  ['if(continuous&&interactive){','if(false){'],
  ['scene.add(plants);',`// Group ground cover so off-camera grass never reaches the GPU.
    const cells=new Map();
    for(let i=0;i<count;i++){
      plants.getMatrixAt(i,matrix.matrix);
      const v=matrix.matrix.elements;
      const key=Math.floor(v[12]/55)+','+Math.floor(v[14]/55);
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push(i);
    }
    for(const ids of cells.values()){
      const tile=new THREE.InstancedMesh(geometry,plants.material,ids.length);
      ids.forEach((id,i)=>{
        plants.getMatrixAt(id,matrix.matrix);
        plants.getColorAt(id,color);
        tile.setMatrixAt(i,matrix.matrix);
        tile.setColorAt(i,color);
      });
      tile.computeBoundingSphere();
      scene.add(tile);
    }`],
  ['const spacing=.91','const spacing=1.55'],
  ['const live=interactive&&flight?',`
    // Batch opaque surfaces, bake terrain lighting and keep the original
    // ground mesh for picking. Moving wildlife keeps its own skin shaders.
    const converted=new WeakMap();
    scene.traverse(node=>{
      if(!node.isMesh||!node.material?.isMeshStandardMaterial)return;
      const m=node.material;
      if(!converted.has(m))converted.set(m,new THREE.MeshLambertMaterial({
        color:m.color,map:m.map,vertexColors:m.vertexColors,emissive:m.emissive,
        side:m.side,alphaTest:m.alphaTest,transparent:m.transparent,opacity:m.opacity
      }));
      node.material=converted.get(m);
    });
    ${instances.slice(0,instances.indexOf('const gateRoot='))}
    const live=interactive&&flight?`]
 ]
};
await build({entryPoints:[join(src,'tour.js')],bundle:true,format:'esm',target:'es2022',minify:true,
 outfile:join(dir,'live-'+version+'.js'),plugins:[{name:'safari-web',setup(b){
 b.onLoad({filter:/\.js$/},async({path})=>{
   const edits=changes[basename(path)];
   if(!edits)return;
   let contents=await readFile(path,'utf8');
   for(const [from,to] of edits){
     if(!contents.includes(from))throw Error('Missing web setting '+from);
     contents=contents.replace(from,()=>to);
   }
   return {contents};
 });
}}]});
await Promise.all([writeFile(join(output,'tour/index.html'),html),writeFile(join(dir,'live-'+version+'.css'),[css,realityCss,safariCss].join('\n')),copyFile(join(src,'tour-fossils.json'),join(dir,'collections-edge3.json'))]);
console.log(files.size,'compact animated models');
