const fs = require('node:fs');
const esbuild = require('esbuild');
const directory = '../../parent-pwa/dinosaurs';
fs.mkdirSync('build/tour',{recursive:true});
fs.rmSync('build/tour/flight.bin',{force:true});
const read = name => fs.readFileSync(directory+'/'+name,'utf8');
const html = read('tour.html').replace('<head>','<head><base href="../dinosaurs/">')
  .replace('./navigation/?embed=1','../map/?embed=1')
  .replace('</head>',`<style>
    main{padding:0;max-width:none}header,.instructions{display:none}
    #tour{height:100vh;width:100vw;min-height:0;border:0;border-radius:0}
    .view,.loading{top:0;right:0;bottom:0;left:0}
    #tour{--safe:4vw}
    html,body,main{width:100%;height:100%;overflow:hidden}
    #view,#view canvas{width:100%!important;height:100%!important}
    #mode{left:4vw;top:5vh}
    #touch{left:4vw;bottom:5vh}
    #projector{display:none}
    .console-panel :focus{outline:3px solid #ffda89;outline-offset:2px}
    .handles button:focus{background:#ecc785;color:#142523}
  </style></head>`);
fs.writeFileSync('build/tour/index.html',html);
fs.writeFileSync('build/tour/tour.css',read('tour.css'));
// Keep new residents and their field guide available before the remote cache catches up.
for (const path of ['tour-fossils.json', 'navigation/park-map-data.json',
                    'navigation/park-map-terrain.jpg','navigation/park-map.css',
                    'animated/anzu-atlas.glb', 'animated/bambiraptor-atlas.glb', 'animated/dromaeosaurus-atlas.glb']) {
  fs.copyFileSync(directory+'/'+path,'build/tour/'+require('node:path').basename(path));
}
fs.copyFileSync(directory+'/navigation/index.html','build/tour/park-map.html');
async function bundle(){
const flight=await import('../../parent-pwa/dinosaurs/island-continuous-flight.js');
const cycles=process.env.NATIVE_ACTORS?fs.readFileSync('build/actor-index.json','utf8'):'null';
const actors=fs.readFileSync('native-actors.js','utf8').replace('__CYCLES__',()=>cycles);
const lightweight={
 'island-continuous-flight.js': [
   ['  async function add(avatar){',actors+'\n  async function add(avatar){\n    if(nativeCycles?.[avatar.model.file])return addNative(avatar,nativeCycles[avatar.model.file]);'],
   ['return {gaps:terrainGaps,','return {nativeActors,gaps:terrainGaps,'],
   // Match simplify() below. Avoid decoding unused 2K maps on every encounter.
   ['const loader=new GLTFLoader()', `const loader=new GLTFLoader().register(parser=>({
     name:'SafariLambertMaps',
     beforeRoot(){
       for(const material of parser.json.materials??[]){
         if(material.extensions?.KHR_materials_unlit)continue;
         delete material.normalTexture;
         delete material.occlusionTexture;
         delete material.emissiveTexture;
         if(material.pbrMetallicRoughness)delete material.pbrMetallicRoughness.metallicRoughnessTexture;
       }
     }
   }))`],
   // Each resident owns a separate GLTF load. Shared cached bitmaps stay alive.
   ['if(value?.isTexture) value.dispose();',`if(value?.isTexture){
      value.dispose();
      if(!T.Cache.enabled)value.image?.close?.();
    }`],
   ['const allResidents=planResidents();','const allResidents='+JSON.stringify(flight.planResidents())+';'],
   ['const fliers=planFliers();','const fliers='+JSON.stringify(flight.planFliers())+';'],
   ['...needed,...fliers','...needed,...fliers.filter(a=>distance(a)<165)'],
   ['if(pending.size>=(diving&&avatar.marine?12:6))','if(!nativeCycles&&pending.size>=(diving&&avatar.marine?2:1))'],
   ['    frame.add(body);',`    frame.add(body);
    // Three normally updates the skeleton hierarchy even when its root is hidden.
    const updateBody=body.updateMatrixWorld;
    body.updateMatrixWorld=function(force){
      if(this.visible)updateBody.call(this,force);
    };`],
   ['if(opacity>.01)layContactShadow','if(distance<55&&opacity>.01)layContactShadow'],
   ['distance(avatar)<260','distance(avatar)<100']
 ],
 'island-reel-vegetation.js':[['const count=1500;', 'const count=120;'],['const groupSize=distant?72:148;', 'const groupSize=220;'],['const forestMeshes=[...branches,...crowns,trunks];','const forestMeshes=[...crowns,trunks];'],['crownTemplate(kind,interactive));','crownTemplate(kind,interactive,true));'],['const palmCount=180;', 'const palmCount=42;']],
 'island-reel-scene.js':[
   ['animateWake(time,wetLens);','if(!window.NautilusGL?.submitScene || !cyclesEnabled)animateWake(time,wetLens);'],
   ['const animateForest = buildReelForest(', 'const animateForest = window.NautilusGL ? ()=>{} : buildReelForest('],
   ['flight.pose(wildlifeTime,camera);','flight.pose(wildlifeTime,camera,true);'],
   ['antialias:true','antialias:false,alpha:!!window.NautilusGL'],
   ['scene.add(dome);','if(!window.NautilusGL)scene.add(dome);else scene.background=null;'],
   ['buildParkStructures(island,surface);','if(!window.NautilusGL)buildParkStructures(island,surface);'],
   ['renderer.setSize(width,height,!interactive);',`
    if(window.NautilusGL){
      document.documentElement.style.background="transparent";
      document.body.style.background="transparent";
      document.getElementById("tour").style.background="transparent";
      renderer.setClearColor(0,0);
    }
    renderer.setSize(width,height,!interactive);`],
   ['drawLiveFrame(time,wetLens);',`updateProjectorVisibility();
    if(window.NautilusGL){
      camera.updateMatrixWorld();
      const nativeLanding=!!window.NautilusGL.submitParts&&cyclesEnabled;
      const nativeEffects=nativeLanding&&!!window.NautilusGL.submitScene;
      const nativeHull=!pilot?.watch&&(nativeEffects||wetLens===0) && (nativeLanding||(pilot ? !pilot.gear : time<reelDuration-13));
      fleet.ship.visible=!nativeHull&&!pilot?.watch;
      fleet.ship.updateMatrix();
      const view=camera.matrixWorldInverse.elements;
      const length=nativeHull?32:16;
      let changed=lastNativeLength!==length;
      for(let i=0;i<length;i++){
        const value=i<16?view[i]:fleet.ship.matrix.elements[i-16];
        if(nativeFrame[i]!==value)changed=true;
        nativeFrame[i]=value;
      }
      const actors=flight.nativeActors();
      if(actors){
        nativeFrame.length=length;
        if(nativeLanding){
          const parts=landingMatrices;
          parts.length=0;
          if(gateRoot.visible||gear.visible&&nativeHull){
            for(const leaf of leaves){
              leaf.updateWorldMatrix(true,false);
              leaf.matrixWorld.toArray(parts,parts.length);
            }
            if(gear.visible&&nativeHull){
              for(const part of gearParts){
                part.updateWorldMatrix(true,false);
                part.matrixWorld.toArray(parts,parts.length);
              }
            }
          }
          gateRoot.visible=false;
          if(nativeEffects){
            window.NautilusGL.submitScene(nativeFrame,actors,parts,time,rainfall,wetLens);
            if(overlayWasVisible)renderer.clear();
            overlayWasVisible=false;
            return;
          }
          window.NautilusGL.submitParts(nativeFrame,actors,parts);
        }else window.NautilusGL.submit(nativeFrame,actors);
        // Avoid recompositing a transparent WebGL canvas over a native frame.
        // Water effects and rain still use the animated layer.
        const overlay=wetLens>0||rainfall>0||(!nativeHull&&!pilot?.watch)||gateRoot.visible||
          shoreline<1.4;
        if(!overlay){
          if(overlayWasVisible)renderer.clear();
          overlayWasVisible=false;
          return;
        }
        overlayWasVisible=true;
      }else if(changed){
        nativeFrame.length=length;
        lastNativeLength=length;
        window.NautilusGL.camera(nativeFrame);
      }
    }
    drawLiveFrame(time,wetLens);`],
   ['reelDetail:continuous?fitSaucerReelDetail:null','reelDetail:null'],

   ['scene.environment = texture;', 'scene.environment = null;'],
   
   ['const live=interactive&&flight?',`
    const nativeFrame=[];
    let lastNativeLength=0,overlayWasVisible=true;
    const lowCost=new WeakMap();
    function simplify(mesh){
      if(!mesh.isMesh||mesh.userData.safariReady)return;
      mesh.userData.safariReady=true;
      function convert(source){
        if(!source.isMeshStandardMaterial)return source;
        if(!lowCost.has(source)){
          const mat=new THREE.MeshLambertMaterial({
            color:source.color,map:source.map,vertexColors:source.vertexColors,
            emissive:source.emissive,side:source.side,alphaTest:source.alphaTest,
            opacity:source.opacity,transparent:source.transparent
          });
          lowCost.set(source,mat);
        }
        return lowCost.get(source);
      }
      mesh.material=Array.isArray(mesh.material)?mesh.material.map(convert):convert(mesh.material);
    }
    scene.traverse(simplify);
    ${fs.readFileSync('batch.js','utf8')}
    island.traverse(node=>{node.updateMatrix();node.matrixAutoUpdate=false;});
    for(const root of [gateRoot,fleet.ship]){
      const update=root.updateMatrixWorld;
      root.updateMatrixWorld=function(force){if(this.visible)update.call(this,force);};
    }
    const cyclesEnabled=${cycles!=='null'};
    const landingMatrices=[];
    const gear=fleet.ship.getObjectByName('Retractable landing gear');
    const gearParts=gear.children.flatMap(pivot=>pivot.children);
    const leaves=['Left gate leaf','Right gate leaf'].map(name=>gateRoot.getObjectByName(name));
    const live=interactive&&flight?`],
   ['renderFlightPose(time,0,undefined,pilot,wildlifeTime,drawLiveFrame);',`
    for(const child of scene.children){
      if(child.userData.safariVisited)continue;
      child.userData.safariVisited=true;
      child.traverse(simplify);
    }
    renderFlightPose(time,0,undefined,pilot,wildlifeTime,drawLiveFrame);`],
   ['scene.add(ocean);', 'ocean.material=new THREE.MeshBasicMaterial({color:0x307f82}); if(!window.NautilusGL)scene.add(ocean);'],
   // The Android water material has no vertex displacement.
   ['new THREE.PlaneGeometry(2,2,168,112)','new THREE.PlaneGeometry(2,2)'],
   ['scene.add(meadow,stones);',`
    // Preserve each plant and its tint while allowing per-tile frustum culling.
    const cells=new Map(),pose=new THREE.Matrix4();
    for(let i=0;i<meadow.count;i++){
      meadow.getMatrixAt(i,pose);
      const key=Math.floor(pose.elements[12]/32)+','+Math.floor(pose.elements[14]/32);
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push(i);
    }
    for(const ids of cells.values()){
      const tile=new THREE.InstancedMesh(meadow.geometry,meadow.material,ids.length);
      ids.forEach((id,index)=>{
        meadow.getMatrixAt(id,pose);
        meadow.getColorAt(id,color);
        tile.setMatrixAt(index,pose);
        tile.setColorAt(index,color);
      });
      tile.computeBoundingSphere();
      scene.add(tile);
    }
    scene.add(stones);`],
   ['scene.add(basin);','basin.material=new THREE.MeshBasicMaterial({color:0x34867e,transparent:true,opacity:.58,side:THREE.DoubleSide}); basin.material.forceSinglePass=true; if(!window.NautilusGL)scene.add(basin);'],
   ['scene.add(stream);','stream.material=ocean.material;if(!window.NautilusGL)scene.add(stream);'],
   ['renderer.shadowMap.enabled = true;', 'renderer.shadowMap.enabled = false;'],
   ['renderer.shadowMap.enabled=enabled;', 'renderer.shadowMap.enabled=false;'],
   ['const liveExposure=interactive&&','const liveExposure=false&&'],
   ['groundCover(island);',''],
   ['updateMeadow=meadowGrass(island,flight.gaps,lagoonClock,canopyShade,interactive);',''],
   ['if(continuous&&interactive){','if(false){'],
   ['const clouds = daylight||interactive?[]:cloudField(scene);','const clouds=[];']
 ],
 'aluminum-saucer.js':[['new THREE.SphereGeometry(1, 48, 24)','new THREE.SphereGeometry(1, 18, 12)'],['new THREE.SphereGeometry(1, 112, 56)','new THREE.SphereGeometry(1, 40, 20)']],
 'island-geography.js':[['terrainSegments = 420','terrainSegments = 160']]
};
// Export geometry against the same elevation grid used by the pilot and gate.
await esbuild.build({
  entryPoints:['export-scene.mjs'],outfile:'build/export-scene.mjs',
  platform:'node',format:'esm',bundle:true,
  plugins:[{name:'projector-terrain',setup(build){
    build.onLoad({filter:/island-geography\.js$/},({path})=>{
      const [from,to]=lightweight['island-geography.js'][0];
      return {contents:fs.readFileSync(path,'utf8').replace(from,to)};
    });
  }}]
});
for(const [name,source] of [['tour.js','tour.js'],['park-map.js','navigation/park-map.js']]){
  const code=read(source)
    .replace('  requestAnimationFrame(frame);\n}catch(error)', '  document.querySelector(".handles button").focus();\n  requestAnimationFrame(frame);\n}catch(error)').replace(/^try\{/m,'(async()=>{try{')+'\n})();';
  const scheduled=code.replace('requestAnimationFrame(frame);\n}',`if(window.NautilusGL?.submit&&!piloting){
    // The native renderer interpolates guided poses. Avoid a second WebView
    // composite every vsync when controls and effects are idle.
    setTimeout(()=>frame(performance.now()),Math.max(8,50-(performance.now()-now)));
  }else requestAnimationFrame(frame);
}`);
  const remote=name==='tour.js'?fs.readFileSync('remote.js','utf8'):'';
  await esbuild.build({
    plugins:[{name:'projector',setup(build){
      build.onLoad({filter:/(island-.*|aluminum-saucer)\.js$/},({path})=>{
        const edits=lightweight[require('path').basename(path)];
        if(!edits)return;
        let contents=fs.readFileSync(path,'utf8');
        for(const [from,to] of edits){
          if(!contents.includes(from))throw Error('Missing projector setting: '+from);
          contents=contents.replace(from,()=>to);
        }
        return {contents};
      });
    }}],
    stdin:{contents:scheduled+'\n'+remote,resolveDir:directory},bundle:true,format:'esm',target:'chrome83',
    outfile:'build/tour/'+name,minify:true,
    banner:{js:`if(!Element.prototype.replaceChildren)Element.prototype.replaceChildren=function(...nodes){this.textContent="";this.append(...nodes)};
    if(!String.prototype.replaceAll)String.prototype.replaceAll=function(a,b){return a instanceof RegExp?this.replace(a,b):this.split(a).join(b)};
    if(!Array.prototype.at)Array.prototype.at=function(i){return this[i<0?this.length+i:i]};
    if(!Array.prototype.findLast)Array.prototype.findLast=function(fn){for(let i=this.length-1;i>=0;i--)if(fn(this[i]))return this[i]};
    if(!Object.hasOwn)Object.hasOwn=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);`}
  });
}

}
bundle().catch(error=>{console.error(error);process.exitCode=1});
