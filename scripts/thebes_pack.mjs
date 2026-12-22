import {readFileSync,writeFileSync} from 'node:fs';
import {GLTFLoader} from '../parent-pwa/vendor/GLTFLoader.js';
import {Box3, Vector3, Quaternion, Euler} from '../parent-pwa/vendor/three.module.js';
const dir=new URL('../artifacts/flito/thebes/',import.meta.url);
const loader=new GLTFLoader();
const models={};
for(const [id,slug,height,yaw] of [[544449,'statue',2.615,-90],[544848,'lid',.115,-90]]){
 const file=new URL(id+'.raw.glb',dir);
 const b=readFileSync(file);
 const end=20+b.readUInt32LE(12),g=JSON.parse(b.subarray(20,end)),scene=g.scenes[g.scene||0];
 const obj=(await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')).scene;
 const rotation=new Quaternion().setFromEuler(new Euler(-Math.PI/2,yaw*Math.PI/180,0,'YXZ'));
 obj.quaternion.copy(rotation);
 const box=new Box3().setFromObject(obj,true),size=box.getSize(new Vector3());
 const scale=height/size.y,origin=box.getCenter(new Vector3()).setY(box.min.y).multiplyScalar(-scale);
 const source='https://www.metmuseum.org/art/collection/search/'+id;
 g.nodes.push({children:scene.nodes,rotation:rotation.toArray(),translation:origin.toArray(),scale:[scale,scale,scale],name:slug+' · FLiTo interpretation',extras:{source,heightMeters:height,method:'Single public domain Met photo, U2Net, FLiTo. Inferred geometry.'}});
 scene.nodes=[g.nodes.length-1];
 const json=Buffer.from(JSON.stringify(g)),pad=Buffer.alloc((4-json.length%4)%4,32);
 const out=Buffer.concat([b.subarray(0,20),json,pad,b.subarray(end)]);
 out.writeUInt32LE(out.length,8);out.writeUInt32LE(json.length+pad.length,12);
 writeFileSync(new URL(slug+'.glb',dir),out);
 models[id]=out.toString('base64');
 console.log(slug,size.multiplyScalar(scale).toArray(),out.length);
}
writeFileSync(new URL('models.js',dir),'window.models='+JSON.stringify(models)+';window.notes='+JSON.stringify(JSON.parse(readFileSync(new URL('notes.json',dir))))+';');
