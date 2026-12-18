import * as T from '../vendor/three.module.js'

// Preserve the animator's stable instance indices. Each draw reads a window
// of the same typed arrays, with its own bounds for camera and shadow passes.
function windowOf(attribute,start,count){
  const n=attribute.itemSize
  return new T.InstancedBufferAttribute(attribute.array.subarray(start*n,(start+count)*n),
    n,attribute.normalized).setUsage(attribute.usage)
}

export function splitInstances(source,size,margin=0){
  const group=source.parent
  const parts=[]
  const original=source.geometry
  if(!original.boundingSphere) original.computeBoundingSphere()
  function append(first){
    const count=Math.min(size,source.instanceMatrix.count-first)
    const geometry=new T.BufferGeometry()
    geometry.setIndex(original.index)
    geometry.boundingSphere=original.boundingSphere.clone()
    const updates=[]
    function slice(attribute){
      const view=windowOf(attribute,first,count)
      updates.push({attribute,view,version:-1})
      return view
    }
    for(const [key,attr] of Object.entries(original.attributes))
      geometry.setAttribute(key,attr.isInstancedBufferAttribute?slice(attr):attr)
    const mesh=new T.InstancedMesh(geometry,source.material,count)
    mesh.instanceMatrix=slice(source.instanceMatrix)
    if(source.instanceColor) mesh.instanceColor=slice(source.instanceColor)
    mesh.name=source.name+' section'
    mesh.castShadow=source.castShadow
    mesh.receiveShadow=source.receiveShadow
    mesh.customDepthMaterial=source.customDepthMaterial
    mesh.addEventListener('dispose',()=>geometry.dispose())
    group.add(mesh)
    parts.push({mesh,updates,first})
  }
  source.visible=false
  return ()=>{
    // Dynamic batches only allocate windows up to their peak population.
    // Keep old windows for reuse as walkers leave and re-enter the area.
    while(parts.length*size<source.count) append(parts.length*size)
    for(const {mesh,updates,first} of parts){
      const count=Math.max(0,Math.min(size,source.count-first))
      const resized=count!==mesh.count
      mesh.count=count
      if(!count)continue
      for(const item of updates){
        if(!resized && item.version===item.attribute.version) continue
        item.version=item.attribute.version
        item.view.needsUpdate=true
        if(item.attribute===source.instanceMatrix){
          mesh.computeBoundingSphere()
          mesh.boundingSphere.radius+=margin
        }
      }
    }
  }
}
