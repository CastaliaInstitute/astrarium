// GLES cubemap for the existing Reality View. Source CC0 Kloofendal 48d
// Partly Cloudy (Pure Sky), Greg Zaal and Jarod Guest, Poly Haven.
// https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky
import fs from 'node:fs'
import {HDRLoader} from '../parent-pwa/vendor/HDRLoader.js'
import {FloatType} from '../parent-pwa/vendor/three.module.js'
const bytes=fs.readFileSync('scripts/assets/partly-cloudy-live.hdr')
const {data,width:w,height:h}=new HDRLoader().setDataType(FloatType).parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
const side=512, packed=Buffer.alloc(6*side*side*4)
const clamp=x=>Math.min(1,Math.max(0,x))
const mix=(a,b,t)=>a+t*(b-a)
const hazeColor=[.74,.82,.89]
let at=0
// Order and handedness follow GL_TEXTURE_CUBE_MAP_POSITIVE_X through NEGATIVE_Z.
const axes=[(u,v)=>[1,-v,-u],(u,v)=>[-1,-v,u],(u,v)=>[u,1,v],
            (u,v)=>[u,-1,-v],(u,v)=>[u,-v,1],(u,v)=>[-u,-v,-1]]
for(const axis of axes)for(let j=0;j<side;j++)for(let i=0;i<side;i++){
  const [x,y,z]=axis((2*i+1)/side-1,(2*j+1)/side-1)
  const altitude=y/Math.hypot(x,y,z)
  const u=(1.5+(Math.atan2(z,x)-1.85)/(2*Math.PI))%1*w
  const v=clamp(.5-Math.asin(altitude)/Math.PI)*(h-1)
  const ix=Math.floor(u),iy=Math.floor(v)
  const pixel=(dx,dy,c)=>data[4*(Math.min(iy+dy,h-1)*w+(ix+dx)%w)+c]
  const t=clamp(altitude/.078)
  for(let c=0;c<3;c++){
    const radiance=mix(mix(pixel(0,0,c),pixel(1,0,c),u-ix),mix(pixel(0,1,c),pixel(1,1,c),u-ix),v-iy)
    const mapped=Math.pow(1-Math.exp(-radiance*2.35),.5)
    packed[at++]=Math.round(255*mix(hazeColor[c],mapped,t*t*(3-2*t)))
  }
  packed[at++]=255
}
fs.writeFileSync('player/projectorlauncher/src/main/assets/scene/daylight.rgba',packed)
