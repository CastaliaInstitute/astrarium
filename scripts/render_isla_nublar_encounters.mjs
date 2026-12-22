// Pass the park directory URL and an output directory. Renders filmed
// habitat encounters with every active park resident.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const [url, output] = process.argv.slice(2);
await mkdir(output, {recursive:true});
const browser = await chromium.launch({channel:'chrome',args:['--use-angle=metal']});
try {
  const page = await browser.newPage({reducedMotion:'reduce'});
  await page.goto(new URL('island.html',url).href);
  const list = await page.evaluate(async()=>{
    const T = await import('../vendor/three.module.js');
    const {GLTFLoader} = await import('../vendor/GLTFLoader.js');
    const {DRACOLoader} = await import('../vendor/DRACOLoader.js');
    const {animatedModels} = await import('./animated-models.js');
    const {landscape,hash} = await import('./island-geography.js');
    const models = new Map(animatedModels.map(model=>[model.taxon,model]));
    const sites = {
      'Canopy Basin':[-248,-36], 'Fern Plains':[-63,-62], 'Raptor Ridge':[136,-264],
      'Basalt Bluff':[93,11], 'Delta Marsh':[159,121], 'Kelp Lagoon':[-20,123],
      'South Reserve':[-57,328],
    };
    const batches = [];
    for(const button of document.querySelectorAll('#habitats button')){
      const habitat = button.textContent.trim();
      if(!sites[habitat]) continue;
      button.click();
      const names = [...document.querySelectorAll('#residents button')].map(row=>row.dataset.taxon);
      const pages = Math.ceil(names.length/8);
      for(let i=0;i<pages;i++){
        const first = Math.floor(i*names.length/pages);
        const last = Math.floor((i+1)*names.length/pages);
        batches.push({habitat,names:names.slice(first,last),marine:habitat==='Kelp Lagoon'});
      }
    }
    const renderedNames = new Set(batches.flatMap(batch=>batch.names));
    if(renderedNames.size!==models.size || batches.reduce((n,b)=>n+b.names.length,0)!==models.size) throw Error('Resident coverage mismatch');

    const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('../vendor/draco/'));
    const renderer = new T.WebGLRenderer({antialias:true});
    renderer.setSize(1920,1080);
    const camera = new T.PerspectiveCamera(39,16/9,.1,390);
    const canvas = document.createElement('canvas');
    canvas.width=1920; canvas.height=1080;
    const ctx=canvas.getContext('2d');
    let scene, actors, batch;
    const shadowMap=document.createElement('canvas');
    shadowMap.width=shadowMap.height=64;
    const shadowContext=shadowMap.getContext('2d');
    const edge=shadowContext.createRadialGradient(32,32,3,32,32,31);
    edge.addColorStop(0,'#101a11aa');
    edge.addColorStop(1,'#101a1100');
    shadowContext.fillStyle=edge;
    shadowContext.fillRect(0,0,64,64);
    const tint=new T.Color();
    function ground(x,z) {
      const [wx,wz]=sites[batch.habitat];
      const center=landscape(wx,wz);
      const height=landscape(wx+x,wz+z)-center;
      return height * (Math.hypot(x,z)<14 ? .30 : .66) + .10*Math.sin(x*.53+z*.19);
    }
    function mesh(geometry,color,x,y,z,scale,parent=scene){
      const obj=new T.Mesh(geometry,new T.MeshStandardMaterial({color, roughness:.92}));
      obj.position.set(x,y,z);
      obj.scale.set(...scale);
      parent.add(obj);
      return obj;
    }
    function ecosystem(){
      const water=batch.marine;
      scene.background=new T.Color(water?0x356b68:0x91aaa0);
      scene.fog=new T.FogExp2(water?0x356b68:0x91aaa0,water?.033:.010);
      scene.add(new T.HemisphereLight(water?0xa2e4d9:0xfff4de,water?0x396d72:0x627c64,2.45));
      const sun=new T.DirectionalLight(water?0xd0fff1:0xffe6ae,3.0);
      sun.position.set(-8,12,7);
      scene.add(sun);
      const geometry=new T.PlaneGeometry(125,125,130,130);
      geometry.rotateX(-Math.PI/2);
      const p=geometry.getAttribute('position');
      const colors=[];
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i);
        p.setY(i,ground(x,z)-(water?2.2:0));
        const variation=hash(i,5)+.55*Math.sin(x*.13+z*.17);
        tint.set(water?0x786c4a:batch.habitat==='Basalt Bluff'?0x5f6241:0x4e713b);
        tint.multiplyScalar(.85+.20*variation);
        colors.push(tint.r,tint.g,tint.b);
      }
      geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      geometry.computeVertexNormals();
      scene.add(new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:1})));
      const stone=new T.IcosahedronGeometry(1,1);
      const foliage=new T.IcosahedronGeometry(1,1);
      const trunk=new T.CylinderGeometry(.07,.14,1,7);
      for(let i=0;i<145;i++){
        const x=(hash(i,15)-.5)*102;
        const z=-12-hash(i,30)*48;
        const y=ground(x,z)-(water?2.2:0);
        const height=2.2+6*hash(i,37);
        if(water||batch.habitat==='Basalt Bluff'&&i%3===0){
          mesh(stone,water?0x697c5e:0x606b59,x,y-.12,z,[1+hash(i,5),.65+hash(i,7),1.2]);
        }else{
          mesh(trunk,0x66523d,x,y+height*.44,z,[1.45,height*.92,1.45]);
          mesh(foliage,[0x3c652e,0x466c35,0x597441][i%3],x,y+height*.94,z,[height*.34,height*.37,height*.36]);
          mesh(foliage,0x4d7838,x+.72,y+height*.73,z-.57,[height*.25,height*.26,height*.30]);
        }
      }
      for(let i=0;i<62;i++){
        const x=(hash(i,55)-.5)*47,z=(hash(i,63)-.59)*35;
        if(Math.abs(x)<11&&z>-8&&z<8)continue;
        const y=ground(x,z)-(water?2.2:0);
        mesh(stone,water?0x617e56:0x6e7350,x,y-.04,z,[.25+hash(i,75),.20+hash(i,22)*.56,.26+hash(i,49)]);
      }
    }
    window.prepareEncounter=async index=>{
      if(scene){
        const geometries=new Set(),materials=new Set(),textures=new Set();
        scene.traverse(node=>{
          if(!node.isMesh) return;
          geometries.add(node.geometry);
          for(const material of [node.material].flat()){
            materials.add(material);
            for(const value of Object.values(material)) if(value?.isTexture) textures.add(value);
          }
          node.skeleton?.dispose();
        });
        textures.forEach(value=>value.dispose());
        materials.forEach(value=>value.dispose());
        geometries.forEach(value=>value.dispose());
      }
      batch=batches[index];
      scene=new T.Scene();
      ecosystem();
      actors=await Promise.all(batch.names.map(async(name,i)=>{
        const model=models.get(name);
        const asset=await loader.loadAsync(model.file);
        const bounds=new T.Box3().setFromObject(asset.scene);
        const size=bounds.getSize(new T.Vector3());
        const row=i%2, column=Math.floor(i/2), count=Math.ceil((batch.names.length-row)/2);
        const scale=(4.0+hash(i,index+31)*.95)/Math.max(size.x,size.y,size.z);
        const x=(column-(count-1)/2)*5.15+(row?.62:-.45);
        const z=row?-4.5:1.8;
        const actor=new T.Group();
        actor.add(asset.scene);
        asset.scene.scale.setScalar(scale);
        asset.scene.position.y=-bounds.min.y*scale;
        scene.add(actor);
        const shadow=new T.Mesh(new T.PlaneGeometry(3.8,2.1),new T.MeshBasicMaterial({
          map:new T.CanvasTexture(shadowMap), transparent:true, depthWrite:false,
          opacity:batch.marine?.28:.75, polygonOffset:true, polygonOffsetFactor:-2,
        }));
        shadow.rotation.x=-Math.PI/2;
        scene.add(shadow);
        const mixer=new T.AnimationMixer(asset.scene);
        const clip=asset.animations.find(clip=>/^(Walk|Swim|Flap)$/i.test(clip.name))||asset.animations[0];
        mixer.clipAction(clip).play();
        return {actor,shadow,mixer,x,z,phase:i*.39+index*.1,side:i%3===0?-1:1};
      }));
    };
    window.drawEncounter=t=>{
      ctx.clearRect(0,0,1920,1080);
      camera.position.set(-2.1+t*.95,batch.marine?6.5:9.7,21.7-t*.42);
      camera.lookAt(0,1.35,-1.0);
      for (const {actor,shadow,mixer,x,z,phase,side} of actors){
        const travel=(t-2)*.33*side;
        const base=batch.marine ? (z<0?2.4:1.2)+.18*Math.sin(t*1.7+phase) : ground(x+travel,z);
        actor.position.set(x+travel,base,z);
        actor.rotation.y=side*1.12+.16*Math.sin(t*.7+phase);
        shadow.position.set(x+travel,ground(x+travel,z)+(batch.marine?-2.16:.045),z);
        shadow.rotation.z=actor.rotation.y+Math.PI/2;
        mixer.setTime(t*.83+phase);
      }
      renderer.render(scene,camera);
      ctx.drawImage(renderer.domElement,0,0);
      const grad=ctx.createLinearGradient(0,790,0,1080);
      grad.addColorStop(0,'transparent');
      grad.addColorStop(1,'#081710');
      ctx.fillStyle=grad;
      ctx.fillRect(0,790,1920,290);
      ctx.fillStyle='#e9b674';
      ctx.font='bold 25px system-ui';
      ctx.fillText('ISLA NUBLAR  /  FIELD ENCOUNTERS',64,907);
      ctx.fillStyle='#fff2d8';
      ctx.font='61px Georgia';
      ctx.fillText(batch.habitat,64,980);
      ctx.font='29px system-ui';
      ctx.fillText(batch.names.join('  ·  '),64,1034,1800);
      return canvas.toDataURL('image/jpeg',.85).split(',')[1];
    };
    return batches;
  });
  await writeFile(join(output,'encounters.json'),JSON.stringify(list,null,2)+'\n');
  for(const [index,batch] of list.entries()){
    await page.evaluate(index=>window.prepareEncounter(index),index);
    for(let frame=0;frame<48;frame++){
      const b64=await page.evaluate(time=>window.drawEncounter(time),frame/12);
      await writeFile(join(output,String(index*48+frame).padStart(5,'0')+'.jpg'),Buffer.from(b64,'base64'));
    }
    console.log(index+1,list.length,batch.habitat,batch.names.join(', '));
  }
} finally { await browser.close(); }
