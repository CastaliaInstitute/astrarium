import {dressMasonry} from './atlas-masonry.js'
import {addStreets,rings} from './castalia-streets.js'
import * as T from '../../vendor/three.module.js'

import { islandMesh, cityLevel, surveyMaterial } from './great-meteor.js'

// Local metres above the sea. Batch repeated architecture by shape and finish.
export function buildAtlantis() {
  const city = new T.Group()
  city.name = 'Atlantis'
  const stone = new T.MeshStandardMaterial({color:0xfff9ea})
  dressMasonry(stone)
  const basalt = new T.MeshStandardMaterial({color:0x285067})
  basalt.side = T.DoubleSide
  const copper = new T.MeshStandardMaterial({color:0x33b6ac,roughness:.45})
  const brass = new T.MeshStandardMaterial({color:0xffb655,emissive:0x713607})
  brass.side=T.DoubleSide
  const light = new T.MeshBasicMaterial({color:0x89fff9})
  const box = new T.BoxGeometry()
  const drum = new T.CylinderGeometry(1,1,1,64)
  const cone = new T.CylinderGeometry(.08,1,1,12)
  const bead = new T.SphereGeometry(1,16,10)
  let detailed=false
  const batches = new Map(), transform = new T.Object3D()
  function put(shape,finish,r,a,y,w,h,d=w,tilt=0,yaw=a) {
    transform.position.set(r*Math.sin(a),y,r*Math.cos(a))
    transform.rotation.set(tilt,yaw,0,'YXZ')
    transform.scale.set(w,h,d)
    transform.updateMatrix()
    const sector=detailed ? Math.round(a*4/Math.PI) : -1
    const key = shape.uuid+finish.uuid+':'+sector
    if(!batches.has(key)) batches.set(key,{shape,finish,matrices:[],detailed})
    batches.get(key).matrices.push(transform.matrix.clone())
  }
  const tau = Math.PI*2
  // Leave six open avenues from the quays to the observatory.
  for(const [radius,count,level] of rings) {
    const quay = new T.CylinderGeometry(1,1,1,128,1,true)
    for(const edge of [radius-29,radius+29]){
      put(quay,basalt,0,0,level/2-2,edge,level+4)
      put(quay,brass,0,0,level,edge,2)
    }
    put(new T.RingGeometry(radius-29,radius+29,128),stone,0,0,level,1,1,1,-Math.PI/2)
    for(let i=0;i<count;i++){
      if(i%(count/6)===0) continue
      const a=tau*i/count, tower=i%(count/6)===1
      const h=tower?49:10+((i*17+radius)%19)
      put(box,stone,radius,a,level+h/2,13,h,21)
      put(box,brass,radius,a,level+h,15,2,23)
      put(tower?cone:bead,copper,radius,a,level+h+(tower?13:1),8,tower?26:6,11)

    }
  }
  detailed=true
  addStreets(put,box,drum,bead,stone,basalt,brass,light)
  detailed=false
  // Castalia's spring rises through a brass armillary sphere.
  put(drum,basalt,0,0,12,55,32)
  put(drum,stone,0,0,30,55,6)
  for(let i=0;i<24;i++) put(drum,stone,43,tau*(i+.5)/24,52,2.6,40)
  put(drum,brass,0,0,73,50,5)
  put(drum,copper,0,0,78,42,6)
  put(drum,light,0,0,100,4,46)
  put(bead,light,0,0,121,14,14)
  const hoop = new T.TorusGeometry(39,1.7,10,96)
  for(let i=0;i<3;i++) put(hoop,brass,0,i*tau/3,121,1,1,1,.48)
  for(const {shape,finish,matrices,detailed} of batches.values()){
    const mesh=new T.InstancedMesh(shape,finish,matrices.length)
    matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix))
    mesh.userData.streetDetail=detailed
    city.add(mesh)
  }
  // A raised basin keeps the concentric canals above the summit rock.
  const basin = new T.Mesh(new T.CylinderGeometry(320,329,12,128),
    new T.MeshStandardMaterial({color:0x176483,roughness:.32}))
  basin.position.y=-6
  city.add(basin)
  city.position.y=cityLevel
  const island = new T.Group()
  const land=islandMesh()
  island.add(land,city)
  const swimView={value:false}
  island.setSwimming=active=>{swimView.value=active}
  const floors=['reality','past'].map(mode=>{
    const mesh=islandMesh(false,mode)
    const material=mesh.material, survey=surveyMaterial(false,mode)
    // Horizontal survey rings make the nearly flat summit legible at dive scale.
    material.onBeforeCompile=shader=>{
      shader.uniforms.swimView=swimView
      shader.vertexShader='varying vec2 metres;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>','#include <begin_vertex>\nmetres=position.xz;')
      shader.fragmentShader='uniform bool swimView; varying vec2 metres;\n'+shader.fragmentShader.replace(
        '#include <color_fragment>',`#include <color_fragment>
        if(swimView){
          vec2 cell=floor(metres*80.);
          float grain=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);
          float ripple=sin(metres.x*14.+sin(metres.y*2.)+sin(metres.y*.7)*2.);
          diffuseColor.rgb=vec3(.18,.25,.24)*(.86+.20*grain+.09*ripple);
        }else{
        float d=length(metres);
        float w=max(.15,fwidth(d));
        float ring=1.-smoothstep(0.,w,abs(mod(d+25.,50.)-25.));
        float axes=1.-smoothstep(0.,w,min(abs(metres.x),abs(metres.y)));
        float ink=max(axes,ring)*(1.-smoothstep(240.,350.,d));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.015,.12,.17),ink*.8);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.7,.15),1.-smoothstep(2.,3.,d));}`)
    }
    island.add(mesh)
    return {mesh,mode,material,survey}
  })
  island.setDimension=(mode,overview)=>{
    land.visible=city.visible=mode==='fae'
    city.children.forEach(part=>{if(part.userData.streetDetail)part.visible=!overview})
    for(const floor of floors){
      floor.mesh.visible=floor.mode===mode
      floor.mesh.material=overview ? floor.survey : floor.material
      floor.mesh.renderOrder=overview ? 5 : 0
    }
  }
  island.setDimension('fae',false)
  return island
}
