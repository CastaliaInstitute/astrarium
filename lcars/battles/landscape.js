import {summitBed,hillsidePlants} from './summit.js'
import {railYard} from './depot.js'
import {yardPlants} from './mcclean.js'
import {brian,brianBarn,groveTrees} from './brian.js'
import {streetPlan} from './town.js'
import {surveyPoint} from './survey.js'
import {barn} from './leister.js'
import {copse,wallEast,angleRuns,woodEdges,roadLines,northernEdges,orchardEdges,southernEdges,southernOpen,southernOrchards} from './parcels.js'
import * as T from '../vendor/three.module.js'

// Cross sections run from below grade to the leader. Curvature is in
// trunk diameters so branches use the same offsets at any tree scale.
const rings=[0,.038,.078,.16,.29,.41,.52,.61,.73,.82,.93,1]
const radii=[.83,.69,.55,.504,.47,.434,.398,.365,.32,.26,.2,.12]
function axisAt(i,form){
  const t=rings[i],bend=t*t/(.28+t)
  return [bend*(.86+.49*Math.sin(t*8+form*3)),
    bend*(.58*Math.sin(t*5.4+form*1.7)+.22*Math.cos(t*13))]
}
export function trunkPoint(t,form,yaw){
  let i=1
  while(i<rings.length-1 && rings[i]<t)i++
  const f=(t-rings[i-1])/(rings[i]-rings[i-1])
  const [a,b]=axisAt(i-1,form),[c,d]=axisAt(i,form)
  const x=a+(c-a)*f,z=b+(d-b)*f
  return [x*Math.cos(yaw)+z*Math.sin(yaw),z*Math.cos(yaw)-x*Math.sin(yaw)]
}
export function trunkShape(form){
  const sides=12
  const g=new T.CylinderGeometry(1,1,1,sides,rings.length-1, true)
  const {position,uv}=g.attributes
  for(let i=0;i<rings.length;i++){
    const t=rings[i],[x,z]=axisAt(i,form)
    for(let j=0;j<=sides;j++){
      const k=(rings.length-1-i)*(sides+1)+j,a=2*Math.PI*j/sides
      const flute=Math.sin(5*a+form+t*3)*(.045+.15*Math.exp(-t*24))
      const r=radii[i]*(1+flute+.053*Math.cos(3*a+t*6))
      position.setXYZ(k,x+Math.sin(a)*r,t,z+Math.cos(a)*r)
      uv.setY(k,t)
    }
  }
  g.computeVertexNormals()
  const n=g.attributes.normal,v=new T.Vector3(),w=new T.Vector3()
  for(let i=0;i<n.count;i+=sides+1){
    v.fromBufferAttribute(n,i).add(w.fromBufferAttribute(n,i+sides)).normalize()
    for(const k of [i,i+sides])n.setXYZ(k,v.x,v.y,v.z)
  }
  return g
}

// Approximate traces from the 3840 × 4258 Warren reproduction. These are
// vegetation zones, not individual trees. Coordinates are local to 500px
// extracts centred on the projected visitor stops in the source sheet.
const traces=[
  {center:[1885,999], woods:[
    [[187,0],[237,0],[240,77],[223,91]],
    [[224,100],[242,111],[238,194],[219,174]],
    [[166,362],[221,390],[208,445],[236,500],[125,500]],
    [[0,0],[49,0],[61,40],[0,115]]
  ],orchards:[[[265,255],[315,282],[318,329],[270,300]]]},
  {center:[2720,2136],woods:[
    [[91,278],[114,201],[154,170],[232,150],[315,180],[290,96],[295,0],[356,0],
     [395,144],[430,181],[500,227],[500,500],[374,500],[330,421],[273,411],
     [222,325],[197,300],[152,290]]
  ],orchards:[]},
  {center:[2198,2746],woods:[
    [[283,339],[299,333],[352,350],[345,409],[283,377]],
    [[385,94],[500,60],[500,157],[441,199]],
    [[175,144],[196,140],[193,189],[158,204]]
  ],orchards:[[[298,190],[359,203],[365,231],[289,228]]]},
  {center:[2285,2414],woods:[
    [[329,295],[388,282],[430,363],[500,440],[500,500],[430,500],[348,404]],
    [[419,0],[500,0],[500,52],[411,68]]
  ],orchards:[[[210,196],[245,191],[249,219],[212,227]]]}
]

// Invert the same registration as terrain.js. Cemetery Ridge's local -Z is west.
// Culp’s Hill faces the east slope. Cemetery Ridge faces west. Local
// negative Z points out across the works in both scenes.
export const siteYaw=index=>index===1?-Math.PI/2:index===2?Math.PI/2:0
export function siteHeight(index,origin,height){
  if(index===1)return (x,z)=>height(origin.x-z,origin.z+x)
  if(index===2)return (x,z)=>height(origin.x+z,origin.z-x)
  return (x,z)=>height(origin.x+x,origin.z+z)
}

function localPoint(day,[u,v],origin){
  const [cx,cy]=traces[day-1].center
  const {x:east,z:south}=surveyPoint(u+cx-250,v+cy-250)
  const [ex,sz]=origin
  return day===2?[south-sz,ex-east]:day===3?[sz-south,east-ex]:[east-ex,south-sz]
}
function inside(x,z,polygon){
  let enclosed=false
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const [a,b]=polygon[i],[c,d]=polygon[j]
    if((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a) enclosed=!enclosed
  }
  return enclosed
}

const size=512,extent=140
const layerSize=size*size*4
export const groundCover=new T.DataArrayTexture(new Uint8Array(layerSize*8),size,size,8)
groundCover.magFilter=T.LinearFilter
groundCover.minFilter=T.LinearMipmapLinearFilter
groundCover.generateMipmaps=true
export function coverLayer(location){
  return groundCover.image.data.subarray((location-1)*layerSize,location*layerSize)
}

function shade(pixels,x,z,r,ambient){
  const u=(x/extent+.5)*size,v=(z/extent+.5)*size,range=r*size/extent
  for(let j=Math.max(0,Math.floor(v-range));j<Math.min(size,v+range);j++)
    for(let i=Math.max(0,Math.floor(u-range));i<Math.min(size,u+range);i++){
      const f=Math.max(0,1-((i-u)**2+(j-v)**2)/range**2)
      const k=4*(j*size+i)
      pixels[k+3]=Math.min(pixels[k+3],255-ambient*f*f)
      pixels[k]=Math.max(pixels[k],f*195)
    }
}

// Local coordinates relative to the Brian house. Shift the texture north
// and east so the whole grove fits, including the far canopy edges.
export const groveCenter={x:30,z:-46}
export function groveFloor(part,height){
  const pixels=coverLayer(6)
  new Uint32Array(pixels.buffer,pixels.byteOffset,pixels.byteLength/4).fill(0)
  for(let k=3;k<pixels.length;k+=4)pixels[k]=255
  const rand=randomStream(186307)
  for(const {u,v,x,z,w,h} of groveTrees){
    const a=u-groveCenter.x,b=v-groveCenter.z
    shade(pixels,a,b,h*.63,84)
    shade(pixels,a,b,w*2.6,185)
    for(let i=0;i<6;i++){
      const angle=rand()*Math.PI*2,r=h*(.1+rand()*.23)
      const dx=Math.cos(angle)*r,dz=Math.sin(angle)*r
      shade(pixels,a+dx,b+dz,h*(.12+rand()*.19),48)
    }
    const count=Math.hypot(u,v)<42?225:55
    for(let i=0;i<count;i++){
      const angle=rand()*Math.PI*2,r=.38+rand()**.75*h*.39
      const px=x+r*Math.cos(angle),pz=z+r*Math.sin(angle)
      if(pz>brian.z-3.4 || patch(px,pz)<.33)continue
      const y=height(px,pz),yaw=rand()*Math.PI*2,length=.059+rand()*.109
      const slope=height(px+length*Math.cos(yaw),pz-length*Math.sin(yaw))-y
      part('litter',[0x967448,0x756036,0xb99760,0x806138,0x674222][i%5],
        px,y+.006,pz,length,length,length,0,yaw,Math.atan2(slope,length))
    }
  }
  groundCover.needsUpdate=true
}

function randomStream(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}

// Three independent scales keep ground colour, height and clump density linked.
const noiseRand=randomStream(8081)
const samples=Float32Array.from({length:65536},noiseRand)
function noise(x,z){
  const i=Math.floor(x),j=Math.floor(z)
  const u=T.MathUtils.smoothstep(x-i,0,1),v=T.MathUtils.smoothstep(z-j,0,1)
  const a=(i&255),b=(i+1)&255,c=(j&255)*256,d=((j+1)&255)*256
  return T.MathUtils.lerp(T.MathUtils.lerp(samples[c+a],samples[c+b],u),
    T.MathUtils.lerp(samples[d+a],samples[d+b],u),v)
}
export function patch(x,z){
  return .48*noise(x*.15,z*.15)+.33*noise(x*.59,z*.59)+.19*noise(x*2.3,z*2.3)
}
// A separate north/east window spans the bend and both sides of the
// wall beyond the 140 m stop texture. Keep the 3D pasture's patch seed.
export const ridgeWindow=[-112,-112,288,208]
function paintRidge(){
  const pixels=coverLayer(7)
  for(let i=0;i<size;i++){
    const x=ridgeWindow[0]+(i+.5)*ridgeWindow[2]/size
    const wall=wallEast(x)
    for(let j=0;j<size;j++){
      const z=ridgeWindow[1]+(j+.5)*ridgeWindow[3]/size
      const k=4*(j*size+i),growth=patch(x,z)
      const distance=Math.min(wall===null?Infinity:Math.abs(z-wall),
        Math.hypot(x-150,z-T.MathUtils.clamp(z,-4,76)))
      pixels[k]=Math.round(255*growth)
      pixels[k+1]=Math.round(255*noise(x*.041,z*.041))
      pixels[k+2]=Math.round(255*T.MathUtils.smoothstep(distance,.13,.95+growth*.64))
      pixels[k+3]=Math.round(255*noise(x*.92,z*.92))
    }
  }
  groundCover.needsUpdate=true
}
paintRidge()
// Little Round Top. A shifted 140 m tile includes the western rock field.
// R is bare earth, G is grass density and A is contact darkening.
export const slopeCenter=-30
const slopePixels=coverLayer(8)
function paintSlope(){
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=slopeCenter+((i+.5)/size-.5)*extent,z=((j+.5)/size-.5)*extent
    const k=(j*size+i)*4
    const growth=noise(x*.118,z*.118)*.58+noise(x*.49,z*.49)*.29+noise(x*1.3,z*1.3)*.13
    slopePixels[k]=160*(1-T.MathUtils.smoothstep(growth,.17,.54))
    slopePixels[k+1]=255*T.MathUtils.smoothstep(growth,.13,.83)
    slopePixels[k+3]=255
  }
  summitBed((shape,color,x,y,z,w,h,d)=>{
    const cx=(.5+(x-slopeCenter)/extent)*size-.5,cz=(.5+z/extent)*size-.5
    const rx=(.78*w+.17)*size/extent,rz=(.78*d+.17)*size/extent
    for(let j=Math.max(0,Math.ceil(cz-rz));j<=Math.min(size-1,cz+rz);j++)
      for(let i=Math.max(0,Math.ceil(cx-rx));i<=Math.min(size-1,cx+rx);i++){
        const weight=1-((i-cx)/rx)**2-((j-cz)/rz)**2
        if(weight<=0)continue
        const k=(j*size+i)*4
        slopePixels[k]=Math.max(slopePixels[k],weight*235)
        slopePixels[k+1]=Math.min(slopePixels[k+1],255*(1-weight))
        slopePixels[k+3]=Math.min(slopePixels[k+3],255-196*weight**1.5*Math.min(1,w/.74))
      }
  },()=>0)
  // Store root shade in the unused blue channel. The same scatter
  // drives the meshes, including where clumps overlap near boulders.
  hillsidePlants(summitGrowth,(_kind,_color,x,z,width,h)=>{
    const cx=(.5+(x-slopeCenter)/extent)*size-.5,cz=(.5+z/extent)*size-.5
    const r=(.23+1.23*width)*size/extent
    for(let j=Math.ceil(cz-r);j<=cz+r;j++){
      for(let i=Math.ceil(cx-r);i<=cx+r;i++){
        const f=1-((i-cx)**2+(j-cz)**2)/(r*r)
        if(f<=0)continue
        const k=4*(j*size+i)+2
        slopePixels[k]+=(255-slopePixels[k])*f*f*(.52+.77*h)
      }
    }
  })
  groundCover.needsUpdate=true
}
paintSlope()
export function summitGrowth(x,z){
  const i=Math.floor((.5+(x-slopeCenter)/extent)*size),j=Math.floor((.5+z/extent)*size)
  return slopePixels[4*(j*size+i)+1]/255
}
export function pathDistance(day,x,z){
  if(day===2) return Math.abs(z-.36)-.8
  if(day===4) return Math.min(Math.abs(x-20.73-.044*z)-2.65,
    Math.hypot(x-T.MathUtils.clamp(x,barn.x+2,-3),z-(4.9-.071*x+.42*Math.sin(.25*x)))-.91,
    Math.max(Math.abs(x-barn.x-3.6)-2.5,Math.abs(z-barn.z)-5),
    Math.hypot(x+.76,z-Math.max(4,Math.min(19,z)))-.52)
  return Math.abs(x+8+.27*Math.sin(z*.21))-1.19
}

// A continuous, uneven bed for each course. Adjacent courses break
// at different points so the wall reads as dry stone from either side.
export function ridgeWall(part,height,runs=angleRuns){
  const rand=randomStream(7031863)
  const palette=[0xaca69d,0xc9bba5,0xa09383,0x867f74,0xae9f8d,0x999b9b]
  for(const [x0,z0,x1,z1] of runs){
    const span=Math.hypot(x1-x0,z1-z0)
    const dx=(x1-x0)/span,dz=(z1-z0)/span
    const yaw=-Math.atan2(dz,dx)
    const stone=new T.Euler()
    const bed=(x,row)=>height(x0+dx*x,z0+dz*x)-.09+row*.178+
      .043*Math.sin(x*1.7+row*2.4)+.028*Math.sin(x*3.1+row*.76)
    const start=0,end=span
    for(let row=0;row<5;row++){
      for(let a=start;a<end;){
        let b=Math.min(end,a+.29+rand()*(.63-.055*row))
        if(end-b<.25)b=end
        const x=(a+b)/2,width=b-a
        const low=bed(x,row),high=bed(x,row+1)
        const tilt=Math.atan2((bed(b,row)-bed(a,row)+bed(b,row+1)-bed(a,row+1))*.5,width)
        const drift=.065*Math.sin(x*1.48)+.098*(rand()-.5)
        const color=palette[Math.floor(rand()*palette.length)]
        stone.set(.17*(rand()-.5),yaw+.26*(rand()-.5),tilt,'YXZ').reorder('XYZ')
        part('fieldstone'+Math.floor(rand()*5),color,x0+x*dx-drift*dz,(low+high)/2,z0+x*dz+drift*dx,
          width+.036,high-low+.033,.68-.049*row+.11*rand(),stone.x,stone.y,stone.z)
        a=b
      }
    }
    for(let i=0;i<(end-start)*21;i++){
      const t=rand()*span,side=(rand()<.5?-1:1)*(.3+rand()**2*.38)
      const x=x0+t*dx-side*dz,z=z0+t*dz+side*dx
      const size=.046+.21*rand()**2
      if(i%3===0)part('verge',i%2?0x80883b:0xa89f55,x,height(x,z)-.02,z,.33,.12+rand()*.27,.33,0,rand()*6.28)
      else part('shale',palette[i%palette.length],x,height(x,z)+size*.08,z,size,.69*size,size,.24*rand(),rand()*6.28)
    }
  }
}

export function landscape(day,anchor,height,part,limb){
  const random=randomStream(31863+day)
  const origin=[anchor.x,anchor.z]
  const pixels=coverLayer(day)
  const {woods,orchards}=day===5?{woods:[],orchards:[]}:traces[day-1]
  const project=polygon=>polygon.map(p=>localPoint(day,p,origin))
  const polygons=woods.map(project)
  const wooded=(x,z)=>polygons.some(poly=>inside(x,z,poly))
  const trees=[]
  function tree(x,z,h,fruit=false){
    if(day===4 && [brian,brianBarn].some(l=>Math.hypot(x-l.x,z-l.z)<12))return
    if(day===4 && Math.abs(x-barn.x)<8 && Math.abs(z-barn.z)<10) return
    if(day===4 && Math.abs(x-20.73-z*.044)<4.1) return
    if(Math.abs(z)<5 && Math.abs(x)<18) return
    // Leave room for the camera to travel down to the scene.
    if(x>-4 && z>0 && x<33 && z<38 && Math.abs(x-z)<18) return
    if(day===2 && Math.hypot(x,z)<10) return
    if(trees.some(t=>(t.x-x)**2+(t.z-z)**2<14)) return
    trees.push({x,z,h,fruit})
  }
  for(const polygon of orchards.map(project)){
    const xs=polygon.map(p=>p[0]),zs=polygon.map(p=>p[1])
    for(let x=Math.min(...xs);x<Math.max(...xs);x+=9)
      for(let z=Math.min(...zs);z<Math.max(...zs);z+=9)
        if(inside(x,z,polygon)) tree(x+random(),z+random(),4.5+random()*2,true)
  }
  const extentTrees=day===2?160:360
  for(let i=0;day!==5 && i<5600 && trees.length<425;i++){
    const x=(random()*2-1)*extentTrees,z=(random()*2-1)*extentTrees
    if(wooded(x,z)) tree(x,z,9+random()*12)
  }
  if(day===5){
    const lots=streetPlan()
    for(let i=0;i<850;i++){
      const x=440*random()-220,z=260*random()-130
      if(railYard(x,z) || Math.abs(x)<18 || Math.abs(z)<18 || Math.abs(x)<36 && Math.abs(z)<40) continue
      if([110,-117,194,-195].some(u=>Math.abs(x-u)<10)) continue
      if([-134,-71,67,125].some(v=>Math.abs(z-v)<10)) continue
      if(lots.some(h=>Math.abs(h.x-x)<h.w/2+6 && Math.abs(h.z-z)<h.d/2+6 ||
        Math.abs(h.x-x)<h.d/2+6 && Math.abs(h.z-z)<h.w/2+6)) continue
      tree(x,z,6+random()*8)
    }
    // Broken groups beyond the railway. Leave the north road open.
    const edge=randomStream(1859)
    for(const center of [-206,-149,-69,57,140,195]){
      const depth=-175-edge()*57
      for(let i=0;i<13;i++)tree(center+edge()*60-30,depth+edge()*32-16,9+edge()*11)
    }
    // A distant canopy beyond the mapped town blocks.
    for(const sign of [-1,1]) for(let i=0;i<48;i++){
      const far=sign*(258+random()*86),across=random()*160-80
      tree(far,across,10+random()*14)
      tree(across,far,10+random()*14)
    }
  }else if(day===2){
    // The 1863 plate shows mature trunks close to the earthworks.
    // These positions are illustrative and clear of the moving figures.
    for(const [x,z,h] of [[1.2,-2.85,15.7],[-3.7,-2.47,11.4],[-6.8,.1,17.8],
        [6.85,1.4,14.6],[-4.1,6.4,12.4],[1.5,7.25,16.2],[4.2,9.4,12.8],
        [-.25,-6.6,14.8],[5.8,-5.6,10.2]]){
      trees.push({x,z,h})
    }
    for(let i=0;i<135;i++){
      const x=random()*76-38,z=random()*76-38
      if(Math.hypot(x,z)>8) tree(x,z,10+random()*10)
    }
  }else{
    const landmarks={
      1:[[-21,-15],[-19,-29],[21,-36],[11,-23],[-31,9]],
      // Small trees and brush near the Copse. The individual stems
      // and heights are illustrative, not the modern mature canopy.
      3:copse.trees,
      4:[[-15,3],[-18,6],[-6.1,8],[14,-5],[16,20]]
    }
    for(const [x,z] of landmarks[day]){
      const h=9+random()*6
      // Constrain the foreground silhouettes in the Leister print view.
      tree(x,z,day===3?2.7+random()*3:day===4 && x===-6.1?7.35:day===4 && x===14?8.4:h)
    }
  }

  if(day===1){
    yardPlants(part,height)
    for(const [x,z,h] of [[106,-243,13],[101,-234,10],[132,-239,11],[125,-252,14],
      [89,-173,15],[102,-169,12],[83,-188,14],[103,-212,10],[130,-218,9]])tree(x,z,h)
    for(let i=0;i<19;i++)tree(78+8*Math.sin(i*2.5),-167-i*5.7,11+5*Math.cos(i*1.8))
  }
  // RGB stores woodland, worn ground and herbaceous cover. Alpha stores
  // contact shade. Painting it locally avoids a screen-space postprocess.
  for(let j=0;j<size;j++) for(let i=0;i<size;i++){
    const x=((i+.5)/size-.5)*extent,z=((j+.5)/size-.5)*extent
    const k=4*(j*size+i),s=patch(x,z)
    const d=day===5?10:pathDistance(day,x,z)+s*.31
    pixels[k]=day===2?205:wooded(x,z)?147:0
    pixels[k+1]=Math.floor(220*(1-T.MathUtils.smoothstep(d,-.18,.41)))
    pixels[k+2]=Math.round(255*s)
    pixels[k+3]=255
  }
  for(const {x,z,h,fruit} of trees){
    const yardDistance=day===1?Math.hypot(x-109,z+208):Infinity
    const inCopse=day===3 && copse.trees.some(([a,b])=>a===x && b===z)
    const y=height(x,z),distance=Math.hypot(x,z),near=distance<49 || yardDistance<54 || inCopse
    if(day===5 && distance>250){
      // Low scrub under the distant crowns closes gaps at the horizon.
      for(let j=0;j<2;j++) part('branch'+(j+1),0x566231,x,y+.8,z,14,9,12,0,j*1.45)
    }
    if(distance>275){
      const tint=[0x5c7435,0x85944a,0x5b6931][Math.floor(random()*3)]
      // Seat the curved sheets on the trunk. Positioning their centers
      // alone left their stems offset by the depth of the curvature.
      limb(x,y-.32,z,x+.12,y+h*.68,z-.18,h*.029,0x958875)
      for(let j=0;j<3;j++){
        const angle=new T.Euler(0,j*1.04,random()*.32-.16)
        const v=-.5+8/512
        const root=new T.Vector3(0,v*h*.84,.25*(.54+v*.51)*h*.7).applyEuler(angle)
        part('branch'+((j+Math.floor(distance))%4),tint,x+.04-root.x,y+h*.21-root.y,z-.06-root.z,
          h*.89,h*.84,h*.7,angle.x,angle.y,angle.z)
      }
      continue
    }
    const yard=day===4 && (x===-6.1 || x===14)
    const w=h*(fruit?.056:yard?.046:.032)
    const bark=fruit?0xb1a28c:0xc2b7a5
    shade(pixels,x,z,h*.46,75)
    shade(pixels,x,z,w*2.8,178)
    const form=Math.floor((Math.abs(x*7+z*11)%1)*4)
    const breadth=yard?1.41:[1.05,.89,1.22,.98][form]
    const yaw=(x*1.93+z*.47)%6.283185307
    const trunkHeight=h*.74+.32
    part('bole'+form,bark,x,y-.32,z,w,trunkHeight,w,0,yaw)
    function stem(base){
      const [dx,dz]=trunkPoint((base+.32)/trunkHeight,form,yaw)
      return new T.Vector3(x+dx*w,y+base,z+dz*w)
    }
    const branches=near?12:6
    // Independent shape seed so changing a tree does not move the grass,
    // adjacent groves or any of the historical scene subjects.
    const formSeed=randomStream(Math.floor(2393*x-7961*z))
    const azimuth=formSeed()*Math.PI*2
    const skirt=fruit?.17:.14+.15*formSeed()
    const reach=.84+.31*formSeed()
    for(let j=0;j<branches;j++){
      const a=azimuth+j*2.4+random()*.42
      const layer=j/branches
      const base=h*(skirt+(.63-skirt)*layer+.045*(formSeed()-.5))
      const rise=h*(.093+.123*layer+.14*random())
      const spread=h*breadth*reach*(.15+random()*.16)*(1-.55*layer)
      const bx=x+Math.cos(a)*spread,bz=z+Math.sin(a)*spread
      const by=y+base+rise
      const start=stem(base)
      const end=new T.Vector3(bx,by,bz)
      const elbow=start.clone().lerp(end,.48)
      const fork=elbow.clone()
      if(near){
        // Bend each bough across its radial plane. Alternate the side
        // shoot so adjacent whorls don't form a regular fan.
        const side=j%2?1:-1
        const cross=new T.Vector3(-Math.sin(a),0,Math.cos(a))
        elbow.addScaledVector(cross,side*spread*.19)
        elbow.y-=rise*(.12+.07*Math.sin(a))
        fork.copy(elbow).lerp(end,.61).addScaledVector(cross,side*spread*.54)
        fork.y-=rise*.13
        const thick=w*(.31+.14*random())
        limb(...start,...elbow,thick,bark)
        limb(...elbow,...end,thick*.59,bark)
        limb(...elbow,...fork,thick*.46,bark)
        // Carry shorter sprays from the lower forks as well. Their
        // outward inclination breaks up the straight underside of the crown.
        if(j<5){
          const tip=elbow.clone().lerp(fork,.44)
          const direction=a+side*.71
          const v=-.5+8/512,scale=h*(.19+.093*formSeed())
          for(const sideAngle of [-.46,.46]){
            const angle=new T.Euler(.59+.17*formSeed(),Math.PI/2-direction+sideAngle,
              side*.23+sideAngle*.82,'YXZ')
            const root=new T.Vector3(0,v*scale,.25*(.54+v*.51)*scale).applyEuler(angle)
            const at=tip.clone().sub(root)
            angle.reorder('XYZ')
            const tile=(form+j+(sideAngle<0?3:1))%4
            part('branch'+tile,sideAngle<0?0x73813d:0x60753b,
              at.x,at.y,at.z,scale,scale,scale,angle.x,angle.y,angle.z)
          }
        }
        // Painted stems continue from both ends. Extending a straight
        // cylinder farther can leave a bare spike outside the canopy.
      }
      if(!near){
        const attachment=start.clone().lerp(end,.68)
        const joint=start.clone().lerp(attachment,.46)
        joint.x+=.12*spread*Math.sin(a)
        joint.z-=.12*spread*Math.cos(a)
        joint.y-=rise*.092
        const diameter=w*(.34+.065*Math.sin(a*3))
        limb(...start,...joint,diameter,bark)
        limb(...joint,...attachment,diameter*.58,bark)
      }
      const tint=[0x708535,0x98a645,0x81953c,0x526b31][Math.floor(random()*4)]
      const width=h*breadth*(yard?.284:near?.398:.60)
      for(let k=0;k<(near?3:2);k++){
        const tile=(form+j+k)%4,angle=new T.Euler(random()*.76-.38,a+k*1.57,random()*.89-.44)
        const tall=width*(fruit?.83:1.06)
        // Anchor the first painted twig to a point on the actual limb.
        // Texture rows start 8 pixels inside each 512-pixel tile.
        const v=-.5+8/512
        const root=new T.Vector3(0,v*tall,.25*(.54+v*.51)*width*.76).applyEuler(angle)
        const at=near ? (k===0?fork:elbow.clone().lerp(end,k===1?.47:1))
          : start.clone().lerp(end,.68)
        at.sub(root)
        part('branch'+tile,tint,at.x,at.y,at.z,width,tall,width*.76,angle.x,angle.y,angle.z)
        if((distance<18 || inCopse) && (yard || (j<6 && k!==1))) part('spray'+tile,tint,at.x,at.y,at.z,width,tall,width*.76,angle.x,angle.y,angle.z)
      }
    }
    if(near) for(let j=0;j<5;j++){
      const a=j*1.26
      const ex=x+w*1.8*Math.cos(a),ez=z+w*1.8*Math.sin(a)
      limb(...stem(w*.66),ex,height(ex,ez)-.06,ez,w*.48,bark)
    }
  }
  if(day===4){
    shade(pixels,barn.x,barn.z,8,148)
    const scatter=randomStream(1807)
    for(let i=0;i<16500;i++){
      const x=-23-scatter()*62,z=barn.z+(scatter()-.5)*53
      const r=Math.hypot(x-barn.x,z-barn.z)
      if(Math.hypot(x,z)<42 || Math.abs(x-barn.x)<3.55 && Math.abs(z-barn.z)<5.93) continue
      if(pathDistance(day,x,z)<.1 || scatter()<T.MathUtils.smoothstep(r,18,32)) continue
      const h=(.1+.27*patch(x,z))*(.58+scatter()*.84)
      part('blade',i%2?0x94a94b:0xabac61,x,height(x,z)-.021,z,.48,h,.48,0,scatter()*6.28)
    }
  }
  groundCover.needsUpdate=true
  if(day===5) return
  understory(day,height,part)
  const count=day===2?6800:23100
  for(let i=0;i<count;i++){
    const angle=random()*Math.PI*2,r=42*Math.pow(random(),.71)
    const x=r*Math.cos(angle),z=r*Math.sin(angle)
    if(day===4 && (Math.abs(x)<4 && Math.abs(z)<4.5 || x>0 && x<16 && z>8 && z<20)) continue
    const d=pathDistance(day,x,z)
    if(d<.1 || (day===2 && Math.abs(z)<2.4)) continue
    const s=patch(x,z)
    let h=(.075+s*.39)*(.73+random()*.69)
    if(day===2) h*=.58
    if(day===4 && r<10 || day!==4 && Math.abs(x)<6 && Math.abs(z)<4) h*=.32
    const tint=day===2?[0x71863d,0x748444,0x536834]:day===4?[0x899d45,0x808937,0xb6b766]:
      s>.63?[0xc4aa56,0xb4a34d,0xd3bd75]:[0x858a3f,0x9e9643,0x80883b]
    part('blade',tint[i%3],x,height(x,z)-.022,z,.49,h,.49,0,random()*6.28)
  }
  return trees
}

// Scatter neighbouring plants in loose drifts. The seed belongs to the
// tree or patch center, independent of camera order and other vegetation.
function lowPlants(x,z,emit){
  const random=randomStream(Math.floor(x*3941-z*6473))
  const green=[0x71803b,0x576b33,0x8b9442,0x75863e,0x657f3d]
  const straw=[0x98944e,0x92934e,0x949c54,0x7b893b,0x93804a]
  for(let j=0;j<9;j++){
    const a=j*2.4+random(),r=.92+random()*2.9
    const u=x+Math.cos(a)*r,v=z+Math.sin(a)*r
    const density=patch(u,v)
    if(density<.35)continue
    const broad=random()<.46,tints=broad?green:straw
    const size=(.16+.22*random())*(.62+density)
    for(let i=0;i<4+10*density;i++){
      const turn=random()*Math.PI*2,t=random()**.75
      const dx=Math.cos(turn)*t*1.17,dz=Math.sin(turn)*t*.72
      const px=u+dx*Math.cos(a)-dz*Math.sin(a),pz=v+dx*Math.sin(a)+dz*Math.cos(a)
      const scale=size*(1-.43*t)*(.67+.65*random())
      const width=scale*(broad?1.37:1.13)
      const tint=tints[Math.floor(random()*tints.length)]
      emit(broad?'woodHerb':'woodGrass',tint,px,pz,width,scale,random()*6.28)
    }
  }
}

// An independent stream keeps tree positions stable as the herb layer changes.
function understory(day,height,part){
  const rand=randomStream(7845+day),circle=2*Math.PI
  const forest=day===2
  const shades=forest?[0x728d36,0x536f2e,0x869840]:[0xd5bc79,0xb3a05c,0xb9b373]
  for(let i=0;i<(forest?213:480);i++){
    const a=rand()*circle,r=2+29*rand()**.81
    const cx=Math.cos(a)*r,cz=Math.sin(a)*r
    const n=forest?3+rand()*6:7+rand()*16
    for(let j=0;j<n;j++){
      const angle=circle*rand(),spread=rand()*(forest?1.3:2.8)
      const x=cx+Math.cos(angle)*spread,z=cz+Math.sin(angle)*spread
      if(pathDistance(day,x,z)<.22 || day===4 && Math.abs(x)<18 && Math.abs(z)<21) continue
      if(forest && (Math.abs(z)<2.42 || Math.abs(x)<6.7 && z>0 && z<5.5)) continue
      if(!forest && (Math.abs(x)<6 && z>-2 && z<9 || Math.abs(z+1)<.46 || patch(x,z)<.43)) continue
      const scale=forest?.21+rand()*.42:.37+rand()*.41
      const w=scale*(forest?.83:.62)
      part(forest?'fern':'culm',shades[j%3],x,height(x,z)-.019,z,w,scale,w,0,rand()*circle)
    }
  }
  if(day===1){
    // Extend the grass beyond the farm-road patch into the open field.
    for(let i=0;i<23500;i++){
      const x=-11-rand()*103,z=10+rand()*102
      const d=Math.min(Math.abs(x+20),Math.hypot(x+67,z-40))
      if(Math.hypot(x,z)<37 || pathDistance(day,x,z)<.25)continue
      if(d>11 && rand()<.6)continue
      const h=(.09+.36*patch(x,z))*(.74+.5*rand())
      const width=d<11?.62:.99
      part('blade',[0xb6a45d,0x8d8a46,0xbeb460][i%3],x,height(x,z)-.023,z,width,h,width,0,rand()*circle)
      if(i%5===0 && h>.25)part('culm',0xbca96f,x,height(x,z)-.014,z,.25,h+.16,.25,0,rand()*circle)
    }
  }
  if(day===3){
    // Taper into the pasture texture around the distant walkers.
    for(let i=0;i<12900;i++){
      const x=(rand()-.5)*124,z=-20-65*rand()
      const r=Math.hypot(x,z)
      if(r<42 || pathDistance(day,x,z)<.14 || rand()<T.MathUtils.smoothstep(r,54,86)) continue
      const h=(.18+.43*patch(x,z))*(.76+rand()*.41)
      part('blade',i%2?0xb6a45d:0x8d8a46,x,height(x,z)-.026,z,.85,h,.85,0,rand()*circle)
    }
  }
  if(!forest) return
  for(let i=0;i<60;i++){
    const a=i*2.4,r=3+Math.sqrt(i)*4.6
    lowPlants(r*Math.cos(a),r*Math.sin(a),(shape,tint,x,z,w,h,turn)=>{
      if(Math.abs(z)<2.5 || (Math.abs(x)<6.7 && z>0 && z<5.5))return
      part(shape,tint,x,height(x,z)-.013,z,w,h,w,0,turn)
    })
  }
  const browns=[0xa07e49,0x89663a,0x69492a,0xc39f64,0x674222]
  for(let i=0;i<8700;i++){
    const a=circle*rand(),r=2+rand()*20
    const x=r*Math.cos(a),z=r*Math.sin(a)
    if(Math.abs(z)<2.42 || patch(x,z)<.28) continue
    const w=.055+rand()*.117,y=height(x,z)
    const yaw=rand()*circle,ex=x+w*Math.cos(yaw),ez=z-w*Math.sin(yaw)
    const pitch=Math.atan2(height(ex,ez)-y,w)
    part('litter',browns[i%5],x,y+.004,z,w,w,w,0,yaw,pitch)
  }
}

// The same surveyed outlines drive both the regional tint and this canopy.
// Generate once in map space. Keep a lane clear along each traced road.
export function woodlandSites(stops,height){
  const random=randomStream(1876)
  const world=([u,v])=>{
    const {x,z}=surveyPoint(u,v)
    return [x,z]
  }
  const routes=roadLines().flatMap(line=>{
    const points=line.map(world)
    return points.slice(1).map(([x,z],i)=>{
      const [a,b]=points[i],dx=x-a,dz=z-b
      return {a,b,dx,dz,lengthSq:dx*dx+dz*dz}
    })
  })
  const out=[]
  const localWoods=[...traces[0].woods,...traces[0].orchards].map(poly=>poly.map(([u,v])=>world([u+1635,v+749])))
  // The valley trace overlaps the older half-resolution woodland.
  // Clip the old tree population after sampling so the random stream
  // for all other groves, including the northern farms, stays stable.
  const central=woodEdges().concat(orchardEdges)
  const priority=southernEdges.map(line=>{
    const polygon=line.map(world)
    const xs=polygon.map(p=>p[0]),zs=polygon.map(p=>p[1])
    return {polygon,x0:Math.min(...xs)-3,x1:Math.max(...xs)+3,z0:Math.min(...zs)-3,z1:Math.max(...zs)+3}
  })
  for(const [block,line] of central.concat(southernEdges).entries()){
    const fruit=orchardEdges.includes(line) || southernOrchards.includes(line)
    const north=orchardEdges.includes(line) || northernEdges.includes(line)
    const polygon=line.map(world)
    const xs=polygon.map(p=>p[0]),zs=polygon.map(p=>p[1])
    const east=Math.max(...xs),south=Math.max(...zs)
    const open=southernOpen.includes(line)
    const spacing=open?17:fruit?9:10
    // Scatter the sparse hillside trees across the full cell, with a
    // clearance check across cell edges. Keep planted orchard rows.
    const scattered=[]
    for(let i=Math.min(...xs);i<east;i+=spacing) for(let j=Math.min(...zs);j<south;j+=spacing){
      const jitter=open?spacing:fruit?1:8
      const x=i+random()*jitter,z=j+random()*jitter
      if(open && scattered.some(p=>(p.x-x)**2+(p.z-z)**2<81))continue
      if(!inside(x,z,polygon)) continue
      // The near scene already supplies full branch geometry inside
      // its sampled woods. Avoid two populations at the same location.
      if(north && Math.abs(x-stops[0].x)<360 && Math.abs(z-stops[0].z)<360 &&
        localWoods.some(poly=>inside(x,z,poly)))continue
      if(stops.some((s,k)=>(s.x-x)**2+(s.z-z)**2<(k===1?150:90)**2)) continue
      if([brian,brianBarn].some(l=>Math.hypot(x-stops[3].x-l.x,z-stops[3].z-l.z)<12))continue
      if(routes.some(({a,b,dx,dz,lengthSq})=>{
        const t=T.MathUtils.clamp(((x-a)*dx+(z-b)*dz)/lengthSq,0,1)
        return (x-a-t*dx)**2+(z-b-t*dz)**2<100
      })) continue
      const vigor=noise(x*.017,z*.017)
      if(vigor<.13 || random()<.045) continue
      if(open)scattered.push({x,z})
      const h=fruit?4.5+random()*2:8+vigor*9+random()*7
      out.push({x,z,y:height(x,z),h,w:h*(.65+.34*random()),angle:random()*Math.PI*2,block,fruit,
        tint:[0x647f39,0x567031,0x8a924b,0x697e42,0x4c682f][Math.floor(5*random())]})
    }
  }
  return out.filter(({x,z,block})=>block>=central.length || !priority.some(({polygon,x0,x1,z0,z1})=>{
    if(x<x0 || x>x1 || z<z0 || z>z1)return false
    if(inside(x,z,polygon))return true
    return polygon.some(([a,b],i)=>{
      const [c,d]=polygon[(i+1)%polygon.length],dx=c-a,dz=d-b
      const t=T.MathUtils.clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1)
      return (x-a-t*dx)**2+(z-b-t*dz)**2<9
    })
  }))
}

// Crossed, inclined sprays retain a canopy profile when seen from above.
// The sprays meet above the trunk and use different atlas tiles.
function groveGeometry(form){
  const points=[],uv=[],colors=[],index=[]
  for(let j=0;j<5;j++){
    const theta=j*2.4+.23*Math.sin(form*3.7+j),c=Math.cos(theta),s=Math.sin(theta),tile=(j+form)%4
    const tilt=j<3?.16+.14*Math.cos(form+j*4):.51+.16*Math.sin(form*3+j)
    const spread=.87+.18*Math.cos(j*4.11+form)
    const rise=.89+.15*Math.sin(j*5.47+form*2.3)
    const base=j<3?.18+.08*Math.sin(j*3+form):.38
    for(let row=0;row<3;row++)for(let col=0;col<3;col++){
      const u=col/2,v=row/2,x=(u-.5)*spread,z=v*tilt+.07*Math.sin(u*Math.PI)*v
      const y=base+(j<3?.78:.52)*v*rise
      points.push(c*x-s*z,y,s*x+c*z)
      uv.push((tile%2+u)*.5,(1-Math.floor(tile/2)+v)*.5)
      const shade=.44+.56*v
      colors.push(shade,shade,shade)
      if(row && col){
        const k=points.length/3-1
        index.push(k-4,k-3,k,k-4,k,k-1)
      }
    }
  }
  // The upright sprays become edge-on in North up. Arch two opposing
  // fans over the central branches so their leafy tips overlap above
  // the trunk. Keep the same atlas, wind and draw call as the side limbs.
  for(let j=0;j<2;j++){
    const theta=form*1.73+j*2.86,c=Math.cos(theta),s=Math.sin(theta)
    const tile=(form+2*j)%4
    const span=.89+.12*Math.sin(form+j*3)
    for(let row=0;row<=3;row++)for(let col=0;col<=4;col++){
      const u=col/4,v=row/3
      const x=(u-.5)*span,z=(v-.48)*.79
      const y=.93-.94*x*x-1.25*z*z+.042*Math.sin(form+5*u+3*v+j*2)
      points.push(c*x-s*z,y,s*x+c*z)
      uv.push((tile%2+u)*.5,(1-Math.floor(tile/2)+v)*.5)
      const shade=.95-.65*(x*x+z*z)
      colors.push(shade,shade,shade*.96)
      if(row && col){
        const k=points.length/3-1
        index.push(k-6,k-1,k,k-6,k,k-5)
      }
    }
  }
  // Peripheral shoots start inside the upright fans and fan out toward
  // open sky. Stagger their heights and cant so the tree line has small
  // breaks in addition to the larger gaps between whole trees.
  for(let j=0;j<4;j++){
    const theta=2.4*j+form*1.67,c=Math.cos(theta),s=Math.sin(theta)
    const tile=(form+3*j)%4,k=points.length/3
    const start=.31+.11*j+.054*Math.sin(theta*3)
    const reach=.52+.075*Math.sin(j*3.8+form)
    const width=.18+.045*Math.cos(theta*4)
    const rise=.24+.071*Math.cos(j+form)
    for(const [u,v] of [[0,0],[1,0],[0,1],[1,1]]){
      const along=.14+v*(reach-.14)
      const side=(2*u-1)*width+.048*v*Math.sin(theta)
      points.push(c*along-s*side,start+v*rise+side*.39*Math.cos(theta),s*along+c*side)
      uv.push((tile%2+u)*.5,(1-Math.floor(tile/2)+v)*.5)
      const light=.45+.33*v+.064*j
      colors.push(light,light*1.03,light*.88)
    }
    index.push(k,k+1,k+2,k+2,k+1,k+3)
  }
  const g=new T.BufferGeometry()
  g.setIndex(index)
  for(const [key,array,size] of [['position',points,3],['uv',uv,2],['color',colors,3]])
    g.setAttribute(key,new T.Float32BufferAttribute(array,size))
  g.computeVertexNormals()
  return g
}

// Pack occupied 256 m squares only. Layer zero is a tile index, with
// zero indicating open ground. Adjacent tiles share four metres of border
// for bilinear filtering across seams. RG separates low and high crowns.
const canopySide=132,canopySpan=256
export function canopyMap(trees){
  const size=canopySide,stride=2*size*size
  const pages=[new Uint8Array(stride)]
  for(const {x,z,w,h} of trees){
    const r=Math.max(3.1,w*.59),px=x*.5,pz=z*.5
    const tall=T.MathUtils.smoothstep(h,6,16)
    const extent=r*.5
    for(let y=Math.floor(pz-extent);y<=Math.ceil(pz+extent);y++){
      for(let u=Math.floor(px-extent);u<=Math.ceil(px+extent);u++){
        const f=1-((u+.5-px)**2+(y+.5-pz)**2)/(extent*extent)
        if(f<=0)continue
        const weight=f*f*(3-2*f)*.84
        // Stamp overlapping margins in both neighbors, including corners.
        for(let j=Math.floor((y-2)/128);j<=Math.floor((y+2)/128);j++){
          for(let i=Math.floor((u-2)/128);i<=Math.floor((u+2)/128);i++){
            const slot=2*((j+64)*size+i+64)
            if(!pages[0][slot]){
              if(pages.length>=256)throw Error('Woodland exceeds shade atlas')
              pages[0][slot]=pages.length
              pages.push(new Uint8Array(stride))
            }
            const page=pages[pages[0][slot]],k=2*((y-j*128+2)*size+u-i*128+2)
            page[k]+=(255-page[k])*weight*(1-tall)
            page[k+1]+=(255-page[k+1])*weight*tall
          }
        }
      }
    }
  }
  const pixels=new Uint8Array(stride*pages.length)
  pages.forEach((page,i)=>pixels.set(page,i*stride))
  const map=new T.DataArrayTexture(pixels,size,size,pages.length)
  map.format=T.RGFormat
  map.minFilter=map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

export const canopyGLSL=`
  uniform highp sampler2DArray treeCover;
  uniform vec3 treeSun;
  vec2 treeShade(vec2 ground){
    vec2 tile=floor(ground/${canopySpan}.);
    float page=round(texelFetch(treeCover,ivec3(ivec2(tile)+64,0),0).r*255.);
    if(page==0.)return vec2(0.);
    vec2 uv=((ground-tile*${canopySpan}.)*.5+2.)/${canopySide}.;
    return textureLod(treeCover,vec3(uv,page),0.).rg;
  }
  float outsideShadow(vec3 coord){
    vec3 edge=abs(coord-.5);
    return smoothstep(.42,.50,max(edge.x,max(edge.y,edge.z)));
  }
  float canopyLight(vec2 ground,float outside){
    vec2 cover=treeShade(ground);
    float ambient=1.-(1.-cover.r)*(1.-cover.g);
    // Let the detailed shadow map handle direct light at walking range.
    float day=smoothstep(.08,.33,treeSun.y)*outside;
    float projectedShade=0.;
    if(day>0.){
      vec2 sun=treeSun.xz/max(.23,treeSun.y);
      float low=treeShade(ground+sun*3.7).r;
      float high=treeShade(ground+sun*11.).g;
      projectedShade=1.-(1.-low)*(1.-high);
    }
    return (1.-.27*ambient)*(1.-.51*projectedShade*day);
  }
`

// Distort the shared fans in tree space, using the trunk location as a
// stable seed. The color and depth passes must move the same vertices.
function groveShader(leaves){
  return shader=>{
    leaves.onBeforeCompile(shader)
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 root=instanceMatrix[3].xz;
      vec3 seed=fract(root.xyx*vec3(.1031,.11369,.13787));
      seed+=dot(seed,seed.yzx+19.19);
      vec3 form=fract((seed.xxy+seed.yzz)*seed.zyx)-.5;
      float shoot=smoothstep(.19,.96,position.y);
      float lobe=sin(dot(position.xz,vec2(7.1,-4.3))+6.*form.y+3.*position.y);
      transformed.xz*=1.+shoot*(.31*form.xy+.085*lobe);
      transformed.xz+=shoot*shoot*.22*form.yz;
      // The same seed controls both passes, even across tile boundaries.
      float spur=sin(dot(position.xz,vec2(-11.7,9.2))+form.x*8.+5.*position.y);
      transformed.y+=shoot*(.15*form.z+.066*lobe+.038*spur);
      // crown lighting
    `).replace('float freeWind=1.;','float freeWind=smoothstep(.24,.94,position.y);')
    if(shader.vertexShader.includes('#include <beginnormal_vertex>')){
      // Treat the sprays as a continuous crown for diffuse lighting.
      // The cutout texture still supplies the fine edges of individual leaves.
      shader.vertexShader='varying vec3 crownNormal; varying float leafExposure;\n'+shader.vertexShader.replace(
        '// crown lighting',`
        vec3 dome=vec3(transformed.x,1.35*(transformed.y-.51),transformed.z);
        leafExposure=.76+.29*smoothstep(.29,.92,transformed.y)+.11*lobe+.062*spur;
        crownNormal=mat3(modelViewMatrix)*mat3(instanceMatrix)*dome;`)
      shader.fragmentShader='varying vec3 crownNormal; varying float leafExposure;\n'+shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',`#include <normal_fragment_begin>
        vec3 outerLeaf=normalize(crownNormal);
        normal=normalize(.72*outerLeaf+.28*normal);
        float lowerCrown=max(0.,-inverseTransformDirection(outerLeaf,viewMatrix).y);
        diffuseColor.rgb*=leafExposure*mix(vec3(1.12,1.09,.98),vec3(.78,.87,.96),lowerCrown);`)
    }
  }
}

export function regionalWoods(stops,height,{leaves,fern,sapling,twigFan,meadow,litter,woodHerb,woodGrass,woodLeaf,bark}){
  const group=new T.Group(),tiles=new Map()
  group.name='Survey woodland'
  const population=woodlandSites(stops,height)
  for(const tree of population){
    const key=Math.floor(tree.x/192)+','+Math.floor(tree.z/192)
    if(!tiles.has(key)) tiles.set(key,[])
    tiles.get(key).push(tree)
  }
  const forms=[0,1,2,3].map(groveGeometry),material=leaves.clone(),m=new T.Matrix4(),tone=new T.Color()
  material.vertexColors=true
  // A short, lobed flare tapers into a gently leaning bole. Shared by
  // every tile, with the instance rotation varying the direction of lean.
  const bole=new T.CylinderGeometry(.18,.5,1,10,6)
  const vertices=bole.attributes.position
  for(let i=0;i<vertices.count;i++){
    const t=vertices.getY(i)+.5
    const u=t<.5?t*.5:t*1.5-.5
    const x=vertices.getX(i),z=vertices.getZ(i)
    const a=Math.atan2(z,x)
    const radius=(.5-.32*u)*(1+.052*Math.cos(3*a)+.042*Math.sin(7*a)+
      .68*Math.exp(-u*26)*(.7+.3*Math.cos(5*a)))
    const factor=radius/(.5-.32*t)
    vertices.setXYZ(i,x*factor+u*u*.81,u-.5,z*factor+.21*Math.sin(4*u))
  }
  bole.computeVertexNormals()
  material.onBeforeCompile=groveShader(leaves)
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:leaves.map,alphaTest:.38,side:T.DoubleSide})
  depth.onBeforeCompile=material.onBeforeCompile
  const silhouette=new T.CylinderGeometry(.18,.5,1,4,1,true)
  for(const trees of tiles.values()){
    const g=forms[Math.floor(Math.abs(trees[0].angle*17))%forms.length]
    const batch=new T.InstancedMesh(g,material,trees.length)
    batch.customDepthMaterial=depth
    const trunks=new T.InstancedMesh(bole,bark,trees.length)
    trunks.name='Woodland trunks'
    // A coarse trunk shares the near batch's transforms. Only one of
    // the two is drawn per tile, all the way out to the canopy fog limit.
    const far=new T.InstancedMesh(silhouette,bark,trees.length)
    far.name='Distant trunks'
    batch.add(trunks,far)
    trees.forEach(({x,y,z,w,h,angle,tint},i)=>{
      m.makeRotationY(angle).scale(new T.Vector3(w,h,w)).setPosition(x,y-.28,z)
      batch.setMatrixAt(i,m)
      batch.setColorAt(i,tone.set(tint))
      const diameter=.035*h
      m.makeRotationY(angle).scale(new T.Vector3(diameter,h*.63,diameter)).setPosition(x,y+h*.315-.35,z)
      trunks.setMatrixAt(i,m)
      trunks.setColorAt(i,tone.set(i%2?0x554638:0x635342))
    })
    far.instanceMatrix=trunks.instanceMatrix
    far.instanceColor=trunks.instanceColor
    batch.computeBoundingSphere()
    // Include the largest possible displacement of the upper fans.
    batch.boundingSphere.radius+=6
    batch.userData.trees=trees
    group.add(batch)
  }
  // Refill a bounded pool when the visitor walks beyond the last sample.
  // Re-seed per tree so retracing a path restores the same plants.
  const patch=new T.Group(),last=new T.Vector3(1e5,1e5,1e5)
  const plants=new T.InstancedMesh(fern,meadow,1200)
  const fallen=new T.InstancedMesh(litter,woodLeaf,5000)
  patch.name='Forest floor'
  const limbs=new T.InstancedMesh(new T.CylinderGeometry(.12,.52,1,7),bark,4800)
  limbs.name='Woodland roots and limbs'
  limbs.castShadow=true
  const brush=new T.InstancedMesh(sapling,meadow,560)
  brush.name='Woodland saplings'
  brush.castShadow=true
  const herbs=new T.InstancedMesh(woodHerb,woodLeaf,2700)
  const grass=new T.InstancedMesh(woodGrass,meadow,3200)
  herbs.name='Woodland herbs'
  grass.name='Woodland grasses'
  const twigs=new T.InstancedMesh(twigFan,meadow,1920)
  twigs.name='Woodland branch tips'
  twigs.castShadow=true
  patch.add(plants,fallen,limbs,brush,herbs,grass,twigs)
  for(const mesh of patch.children){
    mesh.frustumCulled=false
    mesh.receiveShadow=true
    mesh.count=0
  }
  function groundPlants(camera){
    if(last.distanceToSquared(camera.position)<100) return
    last.copy(camera.position)
    for(const mesh of patch.children)mesh.count=0
    const up=new T.Vector3(0,1,0),direction=new T.Vector3(),rotation=new T.Quaternion()
    function limb(a,b,diameter,color){
      if(limbs.count>=limbs.instanceMatrix.count)return
      direction.subVectors(b,a)
      const span=direction.length()
      rotation.setFromUnitVectors(up,direction.normalize())
      m.compose(direction.lerpVectors(a,b,.5),rotation,scale.set(diameter,span,diameter))
      limbs.setMatrixAt(limbs.count,m)
      limbs.setColorAt(limbs.count++,tone.set(color))
    }
    const scale=new T.Vector3()
    // Fill the bounded pools from the visitor outward. Dense tiles at
    // the far edge must never exhaust the supply for a nearby trunk.
    const nearby=[]
    for(const batch of group.children){
      const sphere=batch.boundingSphere
      if(last.distanceTo(sphere.center)>sphere.radius+75)continue
      for(const tree of batch.userData.trees){
        const distance=(last.x-tree.x)**2+(last.y-tree.y)**2+(last.z-tree.z)**2
        if(distance<=54**2)nearby.push({tree,distance})
      }
    }
    nearby.sort((a,b)=>a.distance-b.distance)
    for(const {tree,distance} of nearby){
      const {x,y,z,h,angle}=tree
      const growBranches=limbs.count+30<=limbs.instanceMatrix.count
      const shape=randomStream(Math.floor(x*719-z*233))
      const diameter=.035*h
      const point=(u,v,w)=>new T.Vector3(x+u,y+v,z+w)
      for(let j=0;growBranches && j<6;j++){
        const a=angle+j*2.4+shape()*.43
        const dx=Math.cos(a),dz=Math.sin(a)
        const r=diameter*(.95+shape()*1.56)
        const tip=point(dx*r,0,dz*r)
        tip.y=height(tip.x,tip.z)-.057
        const kink=(shape()-.5)*diameter*.45
        const mid=point(dx*r*.52-dz*kink,0,dz*r*.52+dx*kink)
        mid.y=height(mid.x,mid.z)+.023
        limb(point(0,diameter*(.46+.33*shape()),0),mid,diameter*.51,0x544437)
        limb(mid,tip,diameter*.21,0x493a30)
        const u=.37+j*.089
        const lean=.81*u*u*diameter,bend=.21*Math.sin(4*u)*diameter
        const start=point(lean*Math.cos(angle)+bend*Math.sin(angle),h*.63*u-.35,
          -lean*Math.sin(angle)+bend*Math.cos(angle))
        const joint=start.clone().add(new T.Vector3(dx*h*.105,h*(.05+.09*shape()),dz*h*.105))
        limb(start,joint,diameter*.43,0x605043)
        for(const side of [-1,1]){
          const fork=a+side*(.21+shape()*.52)
          const tip=joint.clone().add(new T.Vector3(Math.cos(fork)*h*.115,h*(.06+.13*shape()),
            Math.sin(fork)*h*.115))
          limb(joint,tip,diameter*.19,0x504130)
          // Reuse the same tip in both meshes. Avoid consuming the random
          // stream used for the tree, or the next fork will change shape.
          const size=Math.min(1.57,h*(.076+.019*Math.sin(fork*8+angle)))
          m.makeRotationY(Math.PI/2-fork).scale(scale.setScalar(size)).setPosition(tip)
          twigs.setMatrixAt(twigs.count,m)
          twigs.setColorAt(twigs.count++,tone.set(tree.tint).multiplyScalar(.78+.35*j/5))
        }
      }
      // All sites are at least ten metres off the traced roads. Keep
      // each cluster within five metres of its parent, leaving gaps.
      if(distance<40**2)
        lowPlants(x,z,(kind,tint,u,v,w,h,turn)=>{
          const mesh=kind==='woodHerb'?herbs:grass
          if(mesh.count>=mesh.instanceMatrix.count)return
          m.makeRotationY(turn).scale(scale.set(w,h,w)).setPosition(u,height(u,v)-.013,v)
          mesh.setMatrixAt(mesh.count,m)
          mesh.setColorAt(mesh.count++,tone.set(tint))
        })
      const growth=randomStream(Math.floor(x*973-z*563))
      const abundance=noise(x*.06,z*.06)
      if(abundance>.39){
        const azimuth=growth()*Math.PI*2
        for(let j=0;j<2+abundance*5 && brush.count<brush.instanceMatrix.count;j++){
          const a=azimuth+(growth()-.5)*1.73,r=1.3+3.5*growth()
          const u=x+Math.cos(a)*r,v=z+Math.sin(a)*r
          const h=(.36+growth()**2*1.05)*abundance*1.24
          m.makeRotationY(growth()*Math.PI*2).scale(scale.set(h*.89,h,h*.89))
            .setPosition(u,height(u,v)-.016,v)
          brush.setMatrixAt(brush.count,m)
          brush.setColorAt(brush.count++,tone.set([0x657735,0x819240,0x546d35,0x82994e][j%4]))
        }
      }
      const rand=randomStream(Math.floor(x*173+z*311))
      for(let j=0;j<40;j++){
        const mesh=j<8?plants:fallen
        if(mesh.count>=mesh.instanceMatrix.count) continue
        const a=rand()*6.28,r=.6+rand()*5.4
        const u=x+r*Math.sin(a),v=z+r*Math.cos(a)
        const w=j<8?.19+rand()*.51:.055+rand()*.11
        const floor=height(u,v)
        const yaw=rand()*6.28
        const tilt=Math.atan2(height(u+w*Math.cos(yaw),v-w*Math.sin(yaw))-floor,w)
        m.makeRotationFromEuler(new T.Euler(0,yaw,tilt,'YXZ')).scale(scale.setScalar(w))
        m.setPosition(u,floor+(j<8?-.013:.005),v)
        mesh.setMatrixAt(mesh.count,m)
        mesh.setColorAt(mesh.count++,tone.set(j<8?(j%2?0x718d39:0x53682e):(j%2?0x75532c:0xc6955a)))
      }
    }
    for(const mesh of patch.children){
      mesh.visible=mesh.count>0
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor) mesh.instanceColor.needsUpdate=true
    }
  }
  function update(camera,amount,range){
    group.visible=patch.visible=amount>0
    if(!group.visible) return
    groundPlants(camera)
    if(material.transparent!==(amount<1)){
      material.transparent=amount<1
      material.needsUpdate=true
    }
    material.opacity=amount
    material.alphaTest=.38*amount
    for(const batch of group.children){
      const sphere=batch.boundingSphere
      const d=camera.position.distanceToSquared(sphere.center)
      batch.visible=d<(range+sphere.radius)**2
      const detailed=d<(355+sphere.radius)**2
      batch.children[0].visible=detailed
      batch.children[1].visible=!detailed
      batch.castShadow=batch.children[0].castShadow=amount>.5 && d<(86+sphere.radius)**2
      batch.children[0].receiveShadow=true
    }
  }
  return {group,patch,update,canopy:canopyMap(population)}
}

// Low scrub and shallow rock on the uncultivated patch. Keep the herb
// stream independent of the ridge formation and close-up tree seeds.
export function copseFloor(part,height){
  const rand=randomStream(7031863)
  const {north,east,ledges,rx,rz}=copse
  const rock=[0xb9ada2,0xa69c91,0xb7b1a6,0x968d84]
  for(const [i,[x,z,w,h,d,yaw]] of ledges.entries()){
    part('fieldstone'+i%5,rock[i%4],x,height(x,z)-.05,z,w,h,d,.14,yaw,-.09)
    for(let j=0;j<26;j++){
      const a=rand()*6.28,r=.43+.55*rand()
      const u=x+w*r*Math.cos(a),v=z+d*r*Math.sin(a)
      const scale=.06+.47*rand()**2
      part('shale',rock[j%4],u,height(u,v),v,scale,scale*.51,scale*.82,.23*rand(),yaw+rand())
    }
  }
  for(let i=0;i<15700;i++){
    const x=north+rand()*38-19,z=east+rand()*32-16
    const radius=Math.hypot((x-north)/rx,(z-east)/rz)
    const growth=patch(x,z)
    const edge=1-T.MathUtils.smoothstep(radius-.35*(growth-.5),1.21,1.6)
    if(rand()>edge || ledges.some(([a,b,w,,d])=>Math.hypot((x-a)/w,(z-b)/d)<.52))continue
    const y=height(x,z)
    const yaw=rand()*6.28
    if(i<1280 && radius<1.04 && growth>.43){
      const size=(.52+rand()*1.23)*(.68+.47*growth)
      part('sapling',[0x738435,0x87914a,0x5f733a,0x566335][i%4],
        x,y-.023,z,size*.87,size,size*.87,0,yaw)
    }else if(radius<.9 && i%3){
      const w=.08+rand()*.13
      const pitch=Math.atan2(height(x+w*Math.cos(yaw),z-w*Math.sin(yaw))-y,w)
      part('litter',i%2?0x90744c:0x5f4a2e,x,y+.006,z,w,w,w,0,yaw,pitch)
    }else{
      const w=.28+rand()*.34
      const h=(.09+.29*growth)*(.68+rand()*.77)
      part('blade',radius<1?0x758344:i%2?0xb7a15c:0x919343,x,y-.018,z,w,h,w,0,yaw)
    }
  }
}
