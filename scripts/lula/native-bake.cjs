// Sample the show's 3D animation curves. Geometry is shared across all cues.
async function bake(){
 const {score,draw,cast,T,ground,site,stage,lula}=stageData
 async function save(name,array){
   const data=new Uint8Array(array.buffer)
   let s=''
   for(let i=0;i<data.length;i+=16384)s+=String.fromCharCode(...data.subarray(i,i+16384))
   await storeStage(name,btoa(s))
 }
 const textures=[],geo=new Map(),meshes=[],pieces=[]
 const saveTexture=async c=>{
   const i=textures.length;textures.push(c)
   await storeStage('t'+i+'.png',c.toDataURL().split(',')[1])
   return i+1
 }
 const originalCards=window.paperCards
 await PAPER()
 const maps=new Map()
 for(const role of ['body','head','talk','left','right','leg0','leg1']){
   window.part=role
   const group=originalCards.slice(0,3).map(()=>({root:new T.Group(),arms:[{rotation:{z:.001}},{rotation:{z:.001}}],lips:{scale:{y:role==='talk'?.05:.001}}}))
   installPaper(group,null)
   for(let j=0;j<3;j++){
     const canvas=group[j].root.children[0].material.map.image
     const ctx=canvas.getContext('2d'),pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data
     let l=canvas.width,r=0,t=canvas.height,b=0
     for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++)if(pixels[(y*canvas.width+x)*4+3]){
        l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
     }
     if(l>=r)throw Error(role+' empty')
     const part=document.createElement('canvas')
     part.width=r-l+1;part.height=b-t+1
     part.getContext('2d').drawImage(canvas,-l,-t)
     const texture=await saveTexture(part)
     pieces.push({j,role,texture,ox:1.9*((l+r+1)/2/canvas.width-.5),oy:2.05*(.5-(t+b+1)/2/canvas.height),w:part.width*1.9/canvas.width,h:part.height*2.05/canvas.height})
   }
 }
 console.log('Parts',pieces.length)
 for(let j=0;j<3;j++)maps.set(originalCards[j].o.material.map,j)
 window.drawPaper=()=>originalCards.forEach(({o},j)=>o.rotation.y=-cast[j].root.rotation.y)
 const quad=new T.PlaneGeometry(1,1)
 // Preserve the original set materials, including GLTF UV orientation and tiling.
 const scenery=new Map(),pending=[]
 function environment(tex){
   if(!tex?.image?.width || !tex.image.height || tex.image.data)return 0
   if(!scenery.has(tex)){
     const c=document.createElement('canvas'),im=tex.image
     const scale=Math.min(1,512/Math.max(im.width,im.height))
     c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale))
     const ctx=c.getContext('2d')
     if(!tex.flipY){ctx.translate(0,c.height);ctx.scale(1,-1)}
     ctx.drawImage(im,0,0,c.width,c.height)
     scenery.set(tex,textures.length+1)
     pending.push(saveTexture(c))
     console.log('Scenery',textures.length,tex.name,c.width,c.height)
   }
   return scenery.get(tex)
 }
 function shape(g,tex){
   if(tex){
     tex.updateMatrix()
     const key=g.uuid+tex.uuid
     if(geo.has(key))return geo.get(key)
     const copy=g.clone(),uv=copy.attributes.uv
     if(uv)uv.applyMatrix3(tex.matrix)
     const id=shape(copy)
     geo.set(key,id)
     return id
   }
   if(geo.has(g))return geo.get(g)
   const a=g.attributes,n=a.position.count
   const data=new Float32Array(n*11)
   const v=new T.Vector3()
   for(let i=0;i<n;i++){
     const p=i*11
     v.fromBufferAttribute(a.position,i).toArray(data,p)
     if(a.normal)v.fromBufferAttribute(a.normal,i).toArray(data,p+3)
     data[p+6]=a.uv?.getX(i)||0
     data[p+7]=1-(a.uv?.getY(i)||0)
     if(a.color)v.fromBufferAttribute(a.color,i).toArray(data,p+8)
     else data.fill(1,p+8,p+11)
   }
   const indices=g.index?.array||Uint32Array.from({length:n},(_,i)=>i)
   geo.set(g,meshes.length);meshes.push({data,indices})
   return meshes.length-1
 }
 const inks=new Map()
 lula.traverse(o=>{if(o.name==='Paper silhouette'&&o.material?.map)inks.set(o.material.map,0)})
 for(const m of inks.keys())inks.set(m,await saveTexture(m.image))
 const ball=new T.SphereGeometry(1,10,7)
 const frameCount=4
 for(let i=0;i<score.length;i++){
   const s=score[i],n=Math.ceil(s.seconds*frameCount)+1,tracks=new Map(),cameras=[]
   let background
   function object(id,g,tex,mat,m,color,opacity=1,beat=0){
     if(!tracks.has(id))tracks.set(id,{g:shape(g,scenery.has(mat.map)?mat.map:null),tex,beat,frames:new Float32Array(n*16)})
     const data=tracks.get(id).frames,e=m.elements
     const off=k*16
     data.set([e[0],e[1],e[2],e[4],e[5],e[6],e[8],e[9],e[10],e[12],e[13],e[14],
       color.r,color.g,color.b,opacity],off)
   }
   let k
   for(k=0;k<n;k++){
     draw(s,Math.min(s.seconds-1/24,k/frameCount))
     const {scene,camera}=rr
     scene.updateMatrixWorld(true);camera.updateMatrixWorld(true)
     background=scene.background?.isColor?scene.background:new T.Color(0x182646)
     cameras.push(...camera.position,...camera.quaternion,camera.fov)
     const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().makeScale(.76,.76,1).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse))
     scene.traverseVisible(o=>{
       if(!o.isMesh||o.isInstancedMesh||!o.geometry.attributes.position||o.material.visible===false)return
       const mat=o.material,tex=mat.map,m=o.matrixWorld,col=mat.color||new T.Color(0xffffff)
       if(maps.has(tex)){
         const j=maps.get(tex),p=cast[j],sign=j===2?-1:1,shadow=originalCards[j].o!==o
         for(const a of pieces){
           if(a.j!==j)continue
           const role=a.role,talking=p.lips?.scale.y>.018
           if((role==='head'&&talking)||(role==='talk'&&!talking))continue
           const side=role==='left'||role==='leg0'?0:1,dir=side?1:-1
           const tm=m.clone(),rotate=(x,y,v)=>tm.multiply(new T.Matrix4().makeTranslation(x,y,0)).multiply(new T.Matrix4().makeRotationZ(v)).multiply(new T.Matrix4().makeTranslation(-x,-y,0))
           if(role.startsWith('leg'))rotate(.102*dir*sign,.349-.59,sign*.75*(p.legs?.[side]?.rotation.x||0))
           else{
             rotate(0,.36-.59,p.body.rotation.z-sign*.57*p.body.rotation.x)
             if(role==='left'||role==='right')rotate(.18*dir*sign,.611-.59,sign*(p.arms[side].rotation.z+.63*p.arms[side].rotation.x))
             if(role==='head'||role==='talk')rotate(0,.925-.59,sign*(p.head.rotation.z-.7*p.head.rotation.x))
           }
           tm.multiply(new T.Matrix4().makeTranslation(a.ox,a.oy,.0006*a.texture)).scale(new T.Vector3(a.w,a.h,1))
           object(o.id+'-'+role,quad,a.texture,mat,tm,shadow?new T.Color(.05,.07,.09):new T.Color(1,1,1))
         }
         return
       }
       if(mat.isShaderMaterial||!mat.color||mat.opacity<.08)return
       let g=o.geometry
       if(g.type==='SphereGeometry' && g.parameters.radius===1 && g.parameters.phiLength>6.28 && g.parameters.thetaLength>3.14)g=ball
       if(!frustum.intersectsObject(o)&&!tracks.has(o.id))return
       if(!g.boundingSphere)g.computeBoundingSphere()
       const size=g.boundingSphere.radius*m.getMaxScaleOnAxis()
       if(size<.012 || size>5000)return
       let parent=o
       while(parent && !parent.userData.beat)parent=parent.parent
       object(o.id,g,inks.get(tex)||environment(tex),mat,m,col,mat.opacity,parent?.userData.beat||0)
     })
   }
   const records=[]
   for(const a of tracks.values()){
     const d=a.frames
     let fixed=true
     for(let j=16;j<d.length;j++)if(Math.abs(d[j]-d[j%16])>.00001){fixed=false;break}
     records.push([a.g,a.tex,fixed?1:n,a.beat],fixed?d.slice(0,16):d)
   }
   const data=new Float32Array(6+cameras.length+records.reduce((n,a)=>n+a.length,0))
   data.set([n,tracks.size,background.r,background.g,background.b,s.place==='Pool'?1:0]);data.set(cameras,6)
   let off=6+cameras.length
   for(const a of records){data.set(a,off);off+=a.length}
   await save('cue'+i+'.bin',data)
   if(i%10===0)console.log('Cue',i,tracks.size,meshes.length)
 }
 await Promise.all(pending)
 // One vertex upload and one index upload for the entire journey.
 const vertexCount=meshes.reduce((n,g)=>n+g.data.length/11,0)
 const indexCount=meshes.reduce((n,g)=>n+g.indices.length,0)
 const data=new Float32Array(5+meshes.length+vertexCount*11+indexCount)
 data.set([meshes.length,textures.length,vertexCount,indexCount,pieces.length+inks.size])
 const indices=new Uint32Array(data.buffer,(5+meshes.length+vertexCount*11)*4)
 let base=0,element=0
 for(const [i,g] of meshes.entries()){
   data[5+i]=g.indices.length
   data.set(g.data,5+meshes.length+base*11)
   for(const local of g.indices)indices[element++]=base+local
   base+=g.data.length/11
 }
 console.log('Vertices',vertexCount,'indices',indexCount)
 console.log('Geometry',data.byteLength)
 await save('mesh.bin',data)
}
const paper=require('./paper.cjs').toString()
 .replace('if (color) {','if(window.part!==window.layer)return; if (color) {')
 .replace('foot(-1, 0);','window.layer="leg0";foot(-1, 0);')
 .replace('foot(1, 1);','window.layer="leg1";foot(1, 1);')
 .replace('const a = arm','window.layer="left";const a = arm')
 .replace('      torso();','      window.layer="body";torso();')
 .replace('const b = arm','window.layer="right";const b = arm')
 .replace('      head(\n','      window.layer=window.part==="talk"?"talk":"head";head(\n')
 .replace('for (const point of [a, b]) pin(point.x, point.y);','')
module.exports=eval('('+bake.toString().replace('PAPER()',()=> '('+paper+')()')+')')
