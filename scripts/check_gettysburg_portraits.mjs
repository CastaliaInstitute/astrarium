import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fieldCoat,fieldFaces,groomedHair,readPeople,scalp,whiskers,shoulderStraps,headwear,feltBrim,facialMotion} from '../parent-pwa/battles/people.js'
import * as T from '../parent-pwa/vendor/three.module.js'

const original=globalThis.fetch
globalThis.fetch=async path=>new Response(await readFile(new URL('../parent-pwa/battles/'+path,import.meta.url)))
const {shapes,eyes}=await readPeople()
globalThis.fetch=original

for(let i=0;i<9;i++){
  assert(shapes['face'+i].attributes.position.count>3000)
  assert(shapes['face'+i].attributes.normal.array.every(Number.isFinite))
  if(!fieldFaces.includes(i)) continue
  const face=shapes['face'+i]
  const cap=scalp(face,i%3)
  const points=cap.attributes.position
  assert(cap.attributes.normal.array.every(Number.isFinite))
  assert(points.count>100)
  const probe=new T.Vector3(),nearestPoint=new T.Vector3()
  let largest=0
  const triangleFace=new T.Triangle()
  for(let j=0;j<points.count;j+=7){
    probe.fromBufferAttribute(points,j)
    let best=Infinity
    for(let k=0;k<face.index.count;k+=3){
      triangleFace.setFromAttributeAndIndices(face.attributes.position,...face.index.array.subarray(k,k+3))
      best=Math.min(best,triangleFace.closestPointToPoint(probe,nearestPoint).distanceTo(probe))
    }
    largest=Math.max(largest,best)
  }
  assert(largest<.00851)
  console.log('Scalp',i,points.count,'vertices, largest sampled clearance',largest)
  const groom=groomedHair(cap,i)
  for(const attr of Object.values(groom.attributes))assert(attr.array.every(Number.isFinite))
  const strands=groom.attributes.position
  // Check both ears in profile, including tips that extend past the scalp.
  for(let j=0;j<strands.count;j++){
    const y=strands.getY(j),z=strands.getZ(j)
    assert(Math.hypot((y+.021)/.028,(z+.012)/.014)>1,'Hair over ear on face '+i)
  }
  const locks=(strands.count-points.count)/6
  assert(Number.isInteger(locks) && locks>500)
  const edge=new T.Vector3(),tip=new T.Vector3()
  for(let j=points.count;j<strands.count;j+=6*17){
    probe.fromBufferAttribute(strands,j)
    edge.fromBufferAttribute(strands,j+1)
    const width=probe.distanceTo(edge)
    probe.lerp(edge,.5)
    let distance=Infinity
    for(let k=0;k<cap.index.count;k+=3){
      triangleFace.setFromAttributeAndIndices(points,cap.index.getX(k),cap.index.getX(k+1),cap.index.getX(k+2))
      distance=Math.min(distance,triangleFace.closestPointToPoint(probe,nearestPoint).distanceTo(probe))
    }
    assert(distance<.00022)
    tip.fromBufferAttribute(strands,j+4)
    edge.fromBufferAttribute(strands,j+5)
    assert(tip.distanceTo(edge)<.04*width)
    assert(tip.lerp(edge,.5).distanceTo(probe)<.031)
  }
  console.log('Rooted scalp locks',locks)
  for(const cut of ['side','moustache'])for(const distant of [false,true]){
    const groom=whiskers(face,distant,cut)
    const p=groom.attributes.position
    const {fiber}=groom.attributes
    assert(fiber.count===p.count && fiber.normalized)
    const tangent=new T.Vector3(),along=new T.Vector3(),start=new T.Vector3()
    for(let k=0;k<fiber.count;k+=6){
      for(let j=0;j<3;j++){
        const n=k+2*j
        tangent.fromBufferAttribute(fiber,n)
        assert(Math.abs(tangent.length()-1)<.008 && Math.abs(fiber.getW(n)-j/2)<.004)
        assert(tangent.equals(along.fromBufferAttribute(fiber,n+1)))
        const center=(i,out)=>out.fromBufferAttribute(p,i).lerp(new T.Vector3().fromBufferAttribute(p,i+1),.5)
        center(k+2*Math.max(j-1,0),start)
        center(k+2*Math.min(j+1,2),along)
        assert(tangent.normalize().dot(along.sub(start).normalize())>.9999)
      }
    }
    assert(p.count>60 && p.count%6===0)
    assert(p.array.every(Number.isFinite))
    for(let k=0;k<p.count;k+=6){
      const x=Math.abs((p.getX(k)+p.getX(k+1))*.5)
      const y=(p.getY(k)+p.getY(k+1))*.5
      if(cut==='side')assert(x>.037 && y>-.09)
      else assert(x<.035 && y<-.053 && y>-.083)
    }
  }
  const hair=whiskers(face),far=whiskers(face,true)
  const count=hair.attributes.position.count/6
  assert(count>1200 && far.attributes.position.count<hair.attributes.position.count*.24)
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),triangle=new T.Triangle()
  const roots=[],index=face.index.array
  for(let j=0;j<index.length;j+=3){
    triangle.setFromAttributeAndIndices(face.attributes.position,index[j],index[j+1],index[j+2])
    if(triangle.a.y<.03 || triangle.b.y<.03 || triangle.c.y<.03) roots.push(triangle.clone())
  }
  let maximum=0
  for(let j=0;j<count;j+=13){
    a.fromBufferAttribute(hair.attributes.position,j*6)
    b.fromBufferAttribute(hair.attributes.position,j*6+1)
    a.lerp(b,.5)
    let nearest=Infinity
    for(const tri of roots) nearest=Math.min(nearest,tri.closestPointToPoint(a,c).distanceTo(a))
    maximum=Math.max(maximum,nearest)
  }
  console.log('Face',i,count,'locks, maximum sampled root distance',maximum,'m')
  assert(maximum<.00033)
}
const straps=shoulderStraps()
assert(straps.attributes.normal.array.every(Number.isFinite))
assert.equal(straps.index.count,2*40*12*6)


const hats=headwear()
for(const g of Object.values(hats)){
  for(const attr of Object.values(g.attributes)) assert(attr.array.every(Number.isFinite))
}
// Test both viewing directions with back-face culling, as used by the crowd.
for(const [surface,size,drop] of [[feltBrim(),45*7,.004],[hats.visor,41*6,.003]]){
  const {position,normal}=surface.attributes
  assert(normal.array.every(Number.isFinite))
  for(let i=0;i<size;i++){
    assert(Math.abs(position.getY(i)-position.getY(i+size)-drop)<1e-6)
    assert(Math.abs(normal.getY(i)+normal.getY(i+size))<1e-6)
  }
  const ray=new T.Ray(),point=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  for(const sign of [-1,1]){
    ray.set(new T.Vector3(.012,sign,.144),new T.Vector3(0,-sign,0))
    let hits=0
    for(let j=0;j<surface.index.count;j+=3){
      a.fromBufferAttribute(position,surface.index.getX(j))
      b.fromBufferAttribute(position,surface.index.getX(j+1))
      c.fromBufferAttribute(position,surface.index.getX(j+2))
      if(ray.intersectTriangle(a,b,c,true,point))hits++
    }
    assert.equal(hits,1)
  }
}
console.log('Felt brim and visor visible above and below')
const visor=hats.visor.getAttribute('position')
const band=hats.hatBand.getAttribute('position')
const triangles=hats.hatBand.index.array
const a=new T.Vector3(),b=new T.Vector3(),point=new T.Vector3(),tri=new T.Triangle()
for(let i=0;i<=40;i++){
  a.fromBufferAttribute(visor,i)
  b.fromBufferAttribute(visor,i+41).sub(a)
  const length=b.length()
  const ray=new T.Ray(a,b.normalize())
  let joined=false
  for(let j=0;j<triangles.length;j+=3){
    tri.setFromAttributeAndIndices(band,triangles[j],triangles[j+1],triangles[j+2])
    if(ray.intersectTriangle(tri.a,tri.b,tri.c,false,point) && point.distanceTo(a)<length){
      joined=true
      break
    }
  }
  assert(joined,'Detached visor at sample '+i)
}
console.log('All 41 visor edges intersect the band')

// Check actual displacement on all nine meshes, including normals.
for(let i=0;i<9;i++){
  const face=shapes['face'+i]
  facialMotion(face)
  // Probe through the lips at several jaw openings. A missing interior
  // used to reveal neck geometry about 10 cm behind the lip on face 0.
  const head=new T.Mesh(face)
  const ray=new T.Raycaster()
  ray.ray.direction.set(0,0,-1)
  for(const open of [0,.5,1]){
    head.morphTargetInfluences[2]=open
    for(const x of [-.01,.002,.01])for(const y of [70,73,75,77,80]){
      ray.ray.origin.set(x,-y*.001,.16)
      const hit=ray.intersectObject(head)[0]
      assert(hit && hit.point.z>.065,'Open mouth on face '+i+' at '+[x,y,open])
    }
  }
  const m=face.morphAttributes
  assert.equal(m.normal.length,5)
  for(const delta of m.position.slice(3)){
    for(let k=0;k<delta.count;k++){
      if(face.attributes.position.getY(k)>=-.013)
        assert.equal(Math.hypot(delta.getX(k),delta.getY(k),delta.getZ(k)),0)
    }
  }
  // The moving nape overlaps the neck. Recomputing a morph's normals
  // without the same blend brings back a hard rim on every expression.
  const p=face.attributes.position,normal=new T.Vector3(),radial=new T.Vector3()
  let nape=0
  for(let j=0;j<p.count;j++){
    if(p.getY(j)>-.116 || p.getZ(j)>.008)continue
    nape++
    radial.set(p.getX(j),.004,p.getZ(j)+.021).normalize()
    for(const delta of m.normal){
      normal.fromBufferAttribute(face.attributes.normal,j).add(new T.Vector3().fromBufferAttribute(delta,j))
      assert(normal.dot(radial)>.97,'Lighting discontinuity under ear on face '+i)
    }
  }
  assert(nape>8)
  for(const attr of [...m.position,...m.normal]) assert(attr.array.every(Number.isFinite))
  for(const delta of m.position){
    const peak=delta.array.reduce((a,x)=>Math.max(a,Math.abs(x)),0)
    assert(peak>.0008 && peak<.004)
  }
  for(const far of [false,true]){
    const brows=whiskers(face,far,'brow')
    const hairs=brows.attributes.position
    const sides=[0,0]
    const tri=new T.Triangle(),root=new T.Vector3(),point=new T.Vector3(),delta=new T.Vector3()
    const pos=face.attributes.position
    const lift=brows.morphAttributes.position[0]
    for(let j=0;j<hairs.count;j+=6){
      sides[Number(hairs.getX(j)>0)]++
      for(let k=1;k<6;k++)assert.equal(lift.getY(j),lift.getY(j+k))
      if(j%42)continue
      root.fromBufferAttribute(hairs,j).lerp(point.fromBufferAttribute(hairs,j+1),.5)
        .add(delta.fromBufferAttribute(lift,j))
      let gap=Infinity
      for(let k=0;k<face.index.count;k+=3){
        const a=face.index.getX(k)
        if(Math.abs(pos.getY(a)-root.y)>.03 || pos.getZ(a)<.035)continue
        tri.setFromAttributeAndIndices(pos,a,face.index.getX(k+1),face.index.getX(k+2))
        for(const [l,v] of [tri.a,tri.b,tri.c].entries())
          v.add(delta.fromBufferAttribute(m.position[0],face.index.getX(k+l)))
        gap=Math.min(gap,tri.closestPointToPoint(root,point).distanceTo(root))
      }
      assert(gap<.00011,'Detached brow on face '+i+' at '+gap)
    }
    assert(Math.min(...sides)>(far?20:140))
  }
  if(!fieldFaces.includes(i)) continue
  const locks=whiskers(face)
  // Exercise the interpolated triangle motion produced by the field builder.
  // At maximum jaw opening, each sampled root stays just inside the skin.
  const jaw=m.position[2],skin=face.attributes.position.clone()
  for(let k=0;k<skin.array.length;k++)skin.array[k]+=jaw.array[k]+m.position[3].array[k]-m.position[4].array[k]
  const tri=new T.Triangle(),root=new T.Vector3(),point=new T.Vector3()
  for(const hair of [locks,whiskers(face,false,'side'),whiskers(face,false,'moustache')]){
    const pos=hair.attributes.position
    assert.equal(hair.morphAttributes.position.length,5)
    const delta=hair.morphAttributes.position[2]
    for(let j=0;j<pos.count;j+=6*37){
      root.fromBufferAttribute(pos,j).lerp(point.fromBufferAttribute(pos,j+1),.5)
        .add(point.fromBufferAttribute(delta,j))
        .add(point.fromBufferAttribute(hair.morphAttributes.position[3],j))
        .sub(point.fromBufferAttribute(hair.morphAttributes.position[4],j))
      let gap=Infinity
      for(let k=0;k<face.index.count;k+=3){
        const a=face.index.getX(k)
        if(Math.abs(skin.getY(a)-root.y)>.04)continue
        tri.setFromAttributeAndIndices(skin,a,face.index.getX(k+1),face.index.getX(k+2))
        gap=Math.min(gap,tri.closestPointToPoint(root,point).distanceTo(root))
        if(gap<.000321)break
      }
      assert(gap<.000321,'Detached whisker on face '+i+' at '+gap)
    }
  }
  for(const {array} of locks.morphAttributes.position)
    for(let j=0;j<array.length;j++) assert.equal(array[j],array[j-j%18+j%3])
}

const {eyelids}=await import('../parent-pwa/battles/people.js')
const lids=eyelids()
const frames=[lids.attributes.position,...lids.morphAttributes.position]
// The central lash line must be visible in front of the scanned socket.
for(const face of fieldFaces){
  const head=new T.Mesh(shapes['face'+face],new T.MeshBasicMaterial({side:T.DoubleSide}))
  const ray=new T.Raycaster()
  ray.ray.direction.set(0,0,-1)
  for(const side of [-1,1])for(const frame of frames)for(let j=8;j<=12;j++){
    ray.ray.origin.set(side*eyes[face]+frame.getX(j),frame.getY(j)-.001,.15)
    const hit=ray.intersectObject(head)[0]
    assert(!hit || hit.point.z<frame.getZ(j),'Hidden lash line on face '+face)
  }
  head.material.dispose()
}
for(let i=0;i<=20;i++){
  const gaps=frames.map(frame=>frame.getY(i)-frame.getY(i+105))
  assert(gaps[0]>=gaps[1] && gaps[1]>=gaps[2])
  assert(Math.abs(gaps[2])<1e-8)
  assert.equal(frames[2].getZ(i),frames[2].getZ(i+105))
}
for(const attr of [...frames,...lids.morphAttributes.normal])assert(attr.array.every(Number.isFinite))
// Check the roots in the open, intermediate and closed morphs.
for(const frame of frames){
  assert.equal(frame.count,210+48*3)
  for(let i=0;i<48;i++){
    const t=1.4+17.2*(i+.5)/48,j=Math.floor(t),k=210+i*3
    const point=n=>new T.Vector3().fromBufferAttribute(frame,n)
    const rim=point(j).lerp(point(j+1),t-j)
    const root=point(k).lerp(point(k+1),.5)
    assert(root.distanceTo(rim)<1e-7)
    assert(point(k+2).z>root.z)
  }
}
console.log('Both eyelid rims meet and all 48 lashes stay attached through each blink')

// Measure the outside of the ribbon against the folded shoulder on both
// sides, including the longest and shortest coat hems.
const fitted=shoulderStraps(fieldCoat())
const ribbon=fitted.attributes.position
// Front-face culling should expose the grain side to the camera. Check
// both surfaces and both straps through the shoulder turn and on the pack.
for(const geometry of [fitted,shoulderStraps()]){
  const {position,normal,leatherPoint}=geometry.attributes
  const vertex=(i,attr=position)=>new T.Vector3().fromBufferAttribute(attr,i)
  assert.equal(leatherPoint.count,position.count)
  for(let i=0;i<position.count;i+=13){
    for(const attr of [position,normal,leatherPoint])
      assert(vertex(i,attr).distanceTo(vertex(i+12,attr))<1e-7,'Open strap seam')
    for(const side of [3,9]){
      const outward=vertex(i+side).sub(vertex(i+12-side)).normalize()
      assert(outward.dot(vertex(i+side,normal))>.75,'Inside-out pack strap')
    }
  }
}
for(const drop of [0,.082]){
  const jacket=new T.Mesh(fieldCoat(),new T.MeshBasicMaterial({side:T.DoubleSide}))
  jacket.position.y=1.117-drop/2
  jacket.scale.set(.474,.713+drop,.326)
  jacket.updateMatrixWorld()
  let min=Infinity,max=-Infinity,samples=0
  for(let i=0;i<ribbon.count;i+=13){
    const p=new T.Vector3().fromBufferAttribute(ribbon,i+3)
    if(p.y<1.405 || Math.abs(p.z)>.055)continue
    const ray=new T.Raycaster(new T.Vector3(p.x,1.6,p.z),new T.Vector3(0,-1,0))
    const gap=p.y-ray.intersectObject(jacket)[0].point.y
    min=Math.min(min,gap)
    max=Math.max(max,gap)
    samples++
  }
  console.log({drop,min,max,samples})
  assert(samples>=8 && min>.001 && max<.025)
}

// Sample the actual triangles, including positions between the ring vertices.
const {bedroll,bedrollBands}=await import('../parent-pwa/battles/garment.js')
const roll=new T.Mesh(bedroll()),bands=new T.Mesh(bedrollBands())
const ray=new T.Raycaster(),axis=new T.Vector3()
let clearance=Infinity,largestGap=0
for(const center of [-.106,.106]){
  for(const offset of [-.012,-.007,0,.007,.012]){
    for(let i=0;i<96;i++){
      const angle=(i+.5)*Math.PI/48
      axis.set(Math.sin(angle),0,Math.cos(angle))
      ray.ray.origin.set(0,center+offset,0).addScaledVector(axis,.1)
      ray.ray.direction.copy(axis).negate()
      const cloth=ray.intersectObject(roll)[0],leather=ray.intersectObject(bands)[0]
      assert(cloth && leather,'Missing bedroll or band')
      const gap=cloth.distance-leather.distance
      clearance=Math.min(clearance,gap)
      largestGap=Math.max(largestGap,gap)
    }
  }
}
console.log('Bedroll band clearance in mm',1000*clearance,1000*largestGap)
assert(clearance>.0005 && largestGap<.008)
