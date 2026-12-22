const fs=require('fs'),assert=require('assert')
;(async()=>{
const T=await import('/tmp/cc-three.mjs')
const moduleText=fs.readFileSync('/tmp/unesco-home-quiet/unesco/nautilus/inspect/carlsbad.js','utf8').replace(/^import .*$/gm,'').replace('export function','function').replace('  const lamps=','  return {scene,sample,finish,at}; const lamps=')
const {normals}=await import('file:///tmp/unesco-home-quiet/unesco/nautilus/inspect/cave-build.js')
const build=new Function('T','createNautilusEscort','limestone','normals',moduleText+';return createCarlsbad()')(T,()=>{},function*(){return null},normals)
let r
do{r=build.next()}while(!r.done)
const {scene,sample,finish,at}=r.value
const pts=[],m=new T.Matrix4(),v=new T.Vector3(),tri=new T.Triangle(),hit=new T.Vector3()
for(let s=0;s<finish;s+=.5){
 const {p,side}=sample(s)
 p.y+=6.4+2.5*Math.exp(-(((s-at(31))/23)**2))
 pts.push(p)
}
const bins=new Map()
for(let i=0;i<pts.length;i++){
 const p=pts[i],key=Math.floor(p.x/5)*10000+Math.floor(p.z/5)
 if(!bins.has(key))bins.set(key,[])
 bins.get(key).push(i)
}
const bad=new Map()
for(const [k,mesh] of scene.children.entries()){
 if(!mesh.isMesh)continue
 const g=mesh.geometry,a=g.attributes.position,b=g.index
 mesh.updateMatrix()
 let low=Infinity,where,instance
 for(let j=0;j<(mesh.count||1);j++){
  if(mesh.isInstancedMesh)mesh.getMatrixAt(j,m);else m.copy(mesh.matrix)
  for(let i=0;i<(b?b.count:a.count);i+=3){
   tri.a.fromBufferAttribute(a,b?b.getX(i):i).applyMatrix4(m)
   tri.b.fromBufferAttribute(a,b?b.getX(i+1):i+1).applyMatrix4(m)
   tri.c.fromBufferAttribute(a,b?b.getX(i+2):i+2).applyMatrix4(m)
   const {a:A,b:B,c:C}=tri
   const xe=Math.floor((Math.max(A.x,B.x,C.x)+3)/5),ze=Math.floor((Math.max(A.z,B.z,C.z)+3)/5)
   for(let x=Math.floor((Math.min(A.x,B.x,C.x)-3)/5);x<=xe;x++)
    for(let z=Math.floor((Math.min(A.z,B.z,C.z)-3)/5);z<=ze;z++){
     const ids=bins.get(x*10000+z)
     if(ids)for(const id of ids){
       const p=pts[id]
       if(Math.min(A.y,B.y,C.y)>p.y+3||Math.max(A.y,B.y,C.y)<p.y-3)continue
       const dist=tri.closestPointToPoint(p,hit).distanceTo(p)
       if(dist<low){low=dist;where=id;instance=j}
     }
    }
  }
 }
 if(low<3)bad.set(k,[mesh.geometry.type,where*.5,low.toFixed(2),pts[where].toArray().map(Math.round),instance])
}
console.log(pts.length,[...bad].slice(0,20))
assert(![...bad.values()].some(v=>+v[2]<1.5))
})()
