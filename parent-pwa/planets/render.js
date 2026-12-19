import * as T from '../vendor/three.module.js'
import {createPaintingLaunch} from '../painting-launch.js?v=crest15'
import {order} from './flight.js'
const url=name=>new URL(name,import.meta.url).href
export async function webPass(renderer,camera,vehicle){
  const [vert,frag]=await Promise.all(['world.vert','world.frag'].map(async name=>(await fetch(url(name))).text()))
  const scene=new T.Scene(),launch=createPaintingLaunch({renderer,camera,vehicle}),guide=camera.clone()
  guide.position.set(0,0,0);guide.rotation.set(0,0,0);guide.far=300
  const uniforms={}
  for(const [k,v] of Object.entries({clip:new T.Matrix4(),axes:new T.Matrix3(),rays:new T.Matrix3(),eye:new T.Vector3(),
    lightDir:new T.Vector3(),area:new T.Vector4(),air:new T.Vector4(),heights:new T.Vector2(),clockSec:0,radius:1,
    angleMax:1,planet:1,chart:null,relief:null}))uniforms[k]={value:v}
  const materials=[],meshes=[]
  function add(pass,geometry){
    const mat=new T.RawShaderMaterial({glslVersion:T.GLSL3,uniforms:{...uniforms,pass:{value:pass}},
      vertexShader:vert.replace(/^#version 300 es\s*/,''),fragmentShader:frag.replace(/^#version 300 es\s*/,''),
      side:T.DoubleSide,transparent:pass===2,depthTest:pass!==0,depthWrite:pass===1})
    const mesh=new T.Mesh(geometry,mat)
    mesh.frustumCulled=false;mesh.renderOrder=-10+pass
    materials.push(mat);meshes.push(mesh);scene.add(mesh)
  }
  add(0,new T.PlaneGeometry(2,2))
  const grid=new T.PlaneGeometry(2,2,256,192)
  const pos=grid.attributes.position
  for(let i=0;i<pos.count;i++){
    const a=pos.getX(i)*Math.PI
    pos.setXYZ(i,Math.cos(a),Math.sin(a),(1-pos.getY(i))/2)
  }
  add(1,grid);add(2,new T.RingGeometry(1.2,2.33,192,2).rotateX(Math.PI/2))
  let active=0,disposed=false
  const textures=new Map()
  const chartPath=i=>'../sky/planets/'+(i===4?'jupiter-cassini.webp':order[i]+'.jpg')
  function texture(path,wrap){
    if(!textures.has(path))textures.set(path,new T.TextureLoader().loadAsync(url(path)).then(map=>{
      if(disposed){map.dispose();return map}
      map.flipY=false
      if(wrap)map.wrapS=T.RepeatWrapping
      map.needsUpdate=true
      return map
    }))
    return textures.get(path)
  }
  const near=camera.near,far=camera.far,fov=camera.fov
  return {
    async prefetch(i){
      const path=chartPath(i)
      try{
        const map=await texture(path,true)
        if(!disposed)renderer.initTexture(map)
      }catch(e){textures.delete(path)}
    },
    async prepare(i){
      const path=chartPath(i)
      const chart=await texture(path,true)
      if(i===1)await Promise.all(['canyon.png','olympus.png'].map(p=>texture(p,false)))
      if(disposed)return
      for(const [key,value] of textures)if(key!==path && (i!==1||!key.endsWith('.png'))){
        value.then(t=>t.dispose(),()=>{});textures.delete(key)
      }
      uniforms.chart.value=chart
      this.maps=i===1?[chart,await texture('canyon.png'),await texture('olympus.png')]:[chart]
      active=i
    },
    draw(p,dt){
      if(active!==p[53])return
      const u=uniforms
      for(const [k,offset] of Object.entries({clip:0,axes:16,rays:25,eye:34,lightDir:37,air:42,area:46,heights:50}))u[k].value.fromArray(p,offset)
      u.radius.value=p[40];u.angleMax.value=p[41];u.clockSec.value=p[52];u.planet.value=active
      u.relief.value=this.maps[p[54]]
      meshes[2].visible=active===5
      launch.fly(scene,guide,20,0,0,0,0,false)
      renderer.render(scene,camera)
    },
    dispose(){
      disposed=true;launch.close()
      for(const mesh of meshes){mesh.geometry.dispose();mesh.material.dispose()}
      for(const value of textures.values())value.then(t=>t.dispose(),()=>{})
      camera.near=near;camera.far=far;camera.fov=fov;camera.updateProjectionMatrix()
    }
  }
}
