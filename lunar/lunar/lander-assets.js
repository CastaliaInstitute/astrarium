import * as T from '../vendor/three.module.js'
import {GLTFLoader} from '../vendor/GLTFLoader.js'
import {MeshoptDecoder} from '../vendor/meshopt-decoder-1.3.0.js'

// Respect native glTF metres. Similar vehicles are identified
// explicitly in the Science drawer, not presented as exact mission variants.
const variants={
  'Surveyor 3':['surveyor-3',null],
  'Luna 16':['luna-16',null],
  'Luna 20':['luna-16',null,'Luna 16 analogue'],
  'Luna 24':['luna-16',null,'Luna 16 analogue'],
  'Luna 17':[null,0,null,'lunokhod-1'],
  'Luna 21':[null,0,null,'lunokhod-2'],
  'Chang’e 3':['change-3',null,null,'yutu'],
  'Chang’e 4':['change-4',null,'Yutu-2 location not shown'],
  'Chang’e 5':['change-5',null],
  'Chang’e 6':['change-5',null,'Chang’e 5 analogue'],
  'Chandrayaan-3':['vikram',null],
  'SLIM':['slim',null],
  'Blue Ghost 1':['blue-ghost',null],
  'IM-1 Odysseus':['odysseus',null],
  'IM-2 Athena':['odysseus',null,'Odysseus analogue']
}
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const cache=new Map()
async function model(file,tilt=0) {
  if(!cache.has(file)) {
    const url=new URL('./landers/'+file+'.glb',import.meta.url)
    cache.set(file,loader.loadAsync(url.href).catch(error=>{cache.delete(file);throw error}))
  }
  const original=(await cache.get(file)).scene
  const object=original.clone()
  object.rotation.z=tilt
  const bounds=new T.Box3().setFromObject(object,true)
  const center=bounds.getCenter(new T.Vector3())
  object.position.set(-center.x,-bounds.min.y,-center.z)
  object.name=file
  return object
}

export async function upgrade(group,name) {
  const spec=variants[name] || (name.startsWith('Apollo') ? ['apollo-stage',null] :
    name.startsWith('Surveyor') ? ['surveyor',null,'Surveyor family model'] : null)
  if(!spec) return
  const [file,,note,rover]=spec
  const [lander,cart]=await Promise.all([
    file && model(file,name==='IM-2 Athena'?.54:0),
    rover && model(rover)
  ])
  if(lander) {
    group.getObjectByName('Simple lander').removeFromParent()
    group.add(lander)
  }
  const simple=group.getObjectByName('Companion rover')
  if(cart) {
    simple.clear()
    simple.add(cart)

  }
  if(note) group.userData.label+=' · '+note
  group.userData.detailed=true
  group.userData.bounds=null
}
