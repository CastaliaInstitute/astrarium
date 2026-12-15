import * as T from '../vendor/three.module.js'
import {GLTFLoader} from '../vendor/GLTFLoader.js'
import {MeshoptDecoder} from '../vendor/meshopt-decoder-1.3.0.js'

// Widths are for the compressed tour scale. Similar vehicles are identified
// explicitly in the Science drawer, not presented as exact mission variants.
const variants={
  'Surveyor 3':['surveyor-3',4.5],
  'Luna 16':['luna-16',3.65],
  'Luna 20':['luna-16',3.65,'Luna 16 analogue'],
  'Luna 24':['luna-16',3.65,'Luna 16 analogue'],
  'Luna 17':[null,0,null,'lunokhod-1'],
  'Luna 21':[null,0,null,'lunokhod-2'],
  'Chang’e 3':['change-3',5.3,null,'yutu'],
  'Chang’e 4':['change-4',5.9,'Yutu shown for Yutu-2','yutu'],
  'Chang’e 5':['change-5',5.9],
  'Chang’e 6':['change-5',5.9,'Chang’e 5 analogue'],
  'Chandrayaan-3':['vikram',4.5],
  'SLIM':['slim',3.15],
  'Blue Ghost 1':['blue-ghost',4.6],
  'IM-1 Odysseus':['odysseus',5.2],
  'IM-2 Athena':['odysseus',5.2,'Odysseus analogue']
}
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const cache=new Map()
async function model(file,width,tilt=0) {
  if(!cache.has(file)) {
    const url=new URL('./landers/'+file+'.glb',import.meta.url)
    cache.set(file,loader.loadAsync(url.href).catch(error=>{cache.delete(file);throw error}))
  }
  const original=(await cache.get(file)).scene
  const object=original.clone()
  object.rotation.z=tilt
  const bounds=new T.Box3().setFromObject(object,true)
  const span=bounds.getSize(new T.Vector3())
  const scale=width/Math.max(span.x,span.z)
  const center=bounds.getCenter(new T.Vector3())
  object.scale.setScalar(scale)
  object.position.set(-center.x,-bounds.min.y,-center.z).multiplyScalar(scale)
  object.name=file
  return object
}

export async function upgrade(group,name) {
  const spec=variants[name] || (name.startsWith('Apollo') ? ['apollo-stage',5.6] :
    name.startsWith('Surveyor') ? ['surveyor',4.5,'Surveyor family model'] : null)
  if(!spec) return
  const [file,width,note,rover]=spec
  const [lander,cart]=await Promise.all([
    file && model(file,width,name==='IM-2 Athena'?.54:0),
    rover && model(rover,rover==='yutu'?1.68:2.05)
  ])
  if(lander) {
    group.getObjectByName('Simple lander').removeFromParent()
    group.add(lander)
  }
  const simple=group.getObjectByName('Companion rover')
  if(cart) {
    simple.removeFromParent()
    cart.position.add(new T.Vector3(-1.6,0,3.05))
    group.add(cart)
  } else if(simple && lander) {
    simple.position.set(-.72,0,.24)
  }
  if(note) group.userData.label+=' · '+note
  group.userData.detailed=true
  group.userData.bounds=null
}
