import {dressMasonry} from './atlas-masonry.js'
import * as T from '../../vendor/three.module.js'

export const rings=[[112,36,23],[196,66,15],[285,96,8]]
const tau=2*Math.PI
export const bridges=[[55,83,33,23],[141,167,23,15],[225,256,15,8]]

// A single topographic description drives both the stonework and walking.
export function streetHeight(x,z){
  const r=Math.hypot(x,z), a=Math.atan2(x,z)
  const spoke=Math.round(a*6/tau)*tau/6
  if(r<=55){
    if(r<8)return null
    const col=Math.round(a*24/tau)*tau/24+tau/48
    if(Math.hypot(x-43*Math.sin(col),z-43*Math.cos(col))<3.3 ||
       Math.hypot(x-43*Math.sin(col-tau/24),z-43*Math.cos(col-tau/24))<3.3)return null
    return 33
  }
  for(const [radius,count,level] of rings){
    if(Math.abs(r-radius)>29)continue
    const i=Math.round(a*count/tau), delta=a-i*tau/count
    if(i%(count/6)!==0 && Math.abs(r*Math.sin(delta))<9.1 &&
      Math.abs(r*Math.cos(delta)-radius)<12)return null
    if(i%(count/6)!==0 && Math.abs(r*Math.sin(delta))<1.55 &&
      Math.abs(Math.abs(r*Math.cos(delta)-radius)-26)<1.6)return null
    return level
  }
  if(Math.abs(r*Math.sin(a-spoke))>5.3)return null
  for(const [start,end,high,low] of bridges){
    if(r>=start && r<=end)return high+(low-high)*(r-start)/(end-start)
  }
  return null
}

export function addStreets(put,box,drum,bead,stone,basalt,brass,light){
  const mat=color=>new T.MeshStandardMaterial({color,roughness:.82})
  const timber=mat(0x83432e), ivory=mat(0xfff3cf), leaf=mat(0x337b58)
  dressMasonry(ivory,'carved')
  const shade=mat(0x123e4c), paving=mat(0xc99868)
  const banners=[0xa74b38,0x186b79,0xd88637,0x417a66,0x495288,0xa14258].map(mat)
  const crown=new T.IcosahedronGeometry(1,1)
  const pillar=new T.CylinderGeometry(.8,1,1,10)
  const arch=new T.TorusGeometry(1.35,.18,6,20,Math.PI)
  for(const [r,n,y] of rings){
    for(const offset of [-27,-15,15,27]){
      put(new T.RingGeometry(r+offset-.25,r+offset+.25,256),paving,0,0,y+.03,1,1,1,-Math.PI/2)
    }
    for(let i=0;i<n;i++){
      const a=tau*i/n
      const gate=i%(n/6)
      // The end houses flanking each avenue open onto it with shaded loggias.
      if(gate===1 || gate===n/6-1){
        const sign=gate===1?-1:1
        const side=(shape,m,x,y0,z,w,h,d)=>{
          put(shape,m,Math.hypot(r+z,x),a+Math.atan2(x*sign,r+z),y+y0,w,h,d,0,a)
        }
        side(box,basalt,6.55,2.1,0,.14,4.2,17)
        side(box,brass,7.5,4.6,0,3,.36,20)
        for(let j=-8;j<=8;j+=4){
          side(pillar,ivory,8.6,2.2,j,.28,4.4,.28)
          side(box,brass,8.6,4,j,.77,.38,.77)
          side(box,paving,8.6,.3,j,.88,.6,.88)
        }
        for(const z of [-6,-2,2,6]){
          side(box,timber,6.7,1.7,z,.18,3.4,2.1)
          side(box,shade,6.6,7.8,z,.2,3.5,2)
          side(box,brass,6.73,7.8,z,.1,3.5,.12)
          side(box,ivory,6.8,6,z,.9,.32,2.6)
          side(box,banners[Math.floor(i/(n/6))],6.8,5.25,z,.2,1.25,1.7)
        }
      }
      const fabric=banners[Math.floor(i/(n/6))]
      const h=i%(n/6)===1?49:10+(i*17+r)%19
      // A local orthogonal frame on each facade, facing either quay.
      for(const side of [-1,1]){
        const face=(shape,m,x,dy,d,w,height,depth=w,tilt=0)=>{
          const along=r+side*d
          put(shape,m,Math.hypot(along,x),a+Math.atan2(x,along),y+dy,w,height,depth,tilt,a+(side<0?Math.PI:0))
        }
        if(i%(n/6)!==0){
          face(box,shade,0,1.95,10.57,2.55,3.9,.15)
          face(arch,ivory,0,3.9,10.78,1,1,1)
          face(box,timber,0,1.85,10.68,2.25,3.7,.12)
          for(const x of [-1.35,1.35])face(box,ivory,x,2,10.84,.32,4,.6)
          for(const x of [-5.7,5.7])face(pillar,ivory,x,2.55,11,.39,5.1)
          for(let floor=0;floor<Math.min(6,Math.floor(h/5));floor++){
            const dy=2.7+floor*4.7
            for(const x of [-3.8,3.8]){
              face(box,shade,x,dy,10.63,2.3,2.65,.19)
              face(box,brass,x,dy,10.77,.1,2.6,.1)
              face(box,ivory,x,dy-1.3,10.84,2.65,.21,.68)
            }
            face(box,paving,0,dy+1.9,10.68,13.4,.27,.74)
          }
          face(box,fabric,0,4.45,12.3,10,.18,3.5,.21)
          face(box,fabric,0,4,14,10,.5,.1)
          if(i%3===0){
            face(box,timber,0,.56,13,6,1.12,1)
            for(let j=0;j<7;j++)face(crown,j%2?fabric:brass,j*.76-2.3,1.35,13,.33,.32)
          }
        }
        if(i%(n/6)===0)continue
        face(box,basalt,0,.24,26,2.3,.48,2.3)
        if(i%2){
          face(pillar,timber,0,2.2,26,.24,4.4)
          face(crown,leaf,0,5,26,1.65,3.15,1.65)
        }else{
          face(pillar,basalt,0,2,26,.15,4)
          face(bead,light,0,4.2,26,.45,.65)
          face(box,fabric,1,3,26,1.6,1.9,.1)
        }
        for(let j=0;j<10;j++){
          const angle=a+(j-4.5)*tau/n/10
          put(box,paving,r+side*20,angle,y+.025,.055,.05,13)
        }
      }
    }
  }
  for(let i=0;i<6;i++){
    const a=tau*i/6
    for(const [start,end,high,low] of bridges){
      const length=end-start, slope=Math.atan2(high-low,length), mid=(end+start)/2
      const span=Math.hypot(length,high-low)
      put(box,stone,mid,a,(high+low)/2-1,12,2,span+1.4,slope)
      for(const side of [-1,1]){
        const x=5.85*side
        put(box,brass,Math.hypot(mid,x),a+Math.atan2(x,mid),(high+low)/2+1.1,.18,.21,span,slope,a)
        for(let j=0;j<=12;j++){
          const d=start+length*j/12
          put(box,basalt,Math.hypot(d,x),a+Math.atan2(x,d),high+(low-high)*j/12+.4,.21,1.45,.24,0,a)
        }
      }
    }
  }
  for(let i=0;i<24;i++){
    const a=(i+.5)*tau/24
    for(const y of [33.5,71])put(drum,brass,43,a,y,3.1,1)
    for(let j=0;j<12;j++){
      const x=43*Math.sin(a)+2.59*Math.sin(j*tau/12)
      const z=43*Math.cos(a)+2.59*Math.cos(j*tau/12)
      put(pillar,ivory,Math.hypot(x,z),Math.atan2(x,z),52,.19,37)
    }
    put(box,brass,27,a,33.03,.15,.06,36)
  }
  put(drum,basalt,0,0,33.6,8,1.2)
  put(drum,light,0,0,34.25,7.4,.15)
  put(drum,light,0,0,53,1.5,38)
}
