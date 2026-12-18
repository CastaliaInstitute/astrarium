import * as T from '../vendor/three.module.js'

// Approximate roof centers read in the first PASDA inset (1024 × 1024).
// The NPS historical report describes the original house core and barn in
// feet. Keep the later brick L out of the historical scene.
function footprint(u,v,w,d){
  return {x:(u-512)*513.54/1024,z:(v-512)*666.18/1024,w:w*.3048,d:d*.3048,yaw:-.14}
}
export const mcHouse=footprint(747,143,25,20)
export const mcBarn=footprint(704,229,40,55)

export function buildMcClean(part,height){
  const angles=new T.Euler()
  for(const lot of [mcHouse,mcBarn]){
    const house=lot===mcHouse
    const {x,z,w,d,yaw}=lot,c=Math.cos(yaw),s=Math.sin(yaw)
    const level=height(x,z)
    function box(key,color,a,b,f,width,h,depth,rx=0,ry=0,rz=0){
      angles.set(rx,yaw+ry,rz,'YXZ').reorder('XYZ')
      part(key,color,x+c*a+s*f,level+b,z-s*a+c*f,width,h,depth,angles.x,angles.y,angles.z)
    }
    const paint=0xece6d7,trim=house?0xf1ebd6:0x9c7156
    const red=[0xa44835,0x953e2e,0x903c2c,0x9e4938,0xac503b]
    const end=house?w:d,span=house?d:w,turn=house?0:Math.PI/2
    const eaves=house?5.96:6.1,rise=span*(house?.36:.31)
    box('block',0x696253,0,-.5,0,w+.06,1.94,d+.06)
    box('block',house?paint:0x462823,0,(eaves+.43)/2,0,w,eaves-.43,d)
    box('plankGable',house?paint:0xa24532,0,eaves+rise/2,0,end,rise,span,0,turn)
    const slope=Math.atan2(rise,span/2),run=span/2+.27
    for(const side of [-1,1]){
      const mid=side*run/2
      box('slate',0x867969,house?0:mid,eaves+rise-run*.5*Math.tan(slope),house?mid:0,
        end+.58,.135,run/Math.cos(slope),side*slope,turn)
      for(let row=0;row<Math.ceil(run/.24);row++){
        const a=.11+row*.24
        box('shingle',row%3?0x99846b:0x897862,house?0:side*a,eaves+rise-a*Math.tan(slope)+.095,
          house?side*a:0,end+.59,.048,.31,side*(slope+.055),turn)
      }
      for(const edge of [-1,1])box('block',trim,side*w/2,3.2,edge*d/2,.14,5.65,.14)
      if(house){
        for(let row=0;row<39;row++){
          const y=.5+row*.142
          box('clapboard',paint,0,y,side*(d/2+.027),w,.152,.062,-side*.08)
          box('clapboard',paint,side*(w/2+.027),y,0,.062,.152,d,0,0,side*.08)
        }
        box('brick',0xc48d73,side*(w/2-.43),7.74,0,.59,2.58,.66)
        box('block',0x755441,side*(w/2-.43),9.05,0,.67,.15,.74)
        for(let j=-1;j<=1;j++)for(let floor=0;floor<2;floor++){
          const a=j*2.24,y=1.94+2.54*floor,b=side*(d/2+.09)
          if(!floor && !j && side===1){
            box('block',trim,0,1.58,b,1.24,2.3,.14)
            box('planks',0x31473a,0,1.53,b+side*.079,1.04,2.18,.075)
            for(const edge of [-1,1])for(let k=0;k<3;k++)
              box('block',0x49614e,edge*.217,.84+.69*k,b+.123,.36,.57,.03)
            box('oval',0xba9259,.405,1.5,b+.156,.072,.072,.11)
            for(let k=0;k<3;k++)box('block',0x837c6c,0,.35-.15*k,b+side*(.26+.31*k),1.53,.19,.36)
            continue
          }
          box('block',trim,a,y,b,1.01,1.64,.14)
          box('block',0x273334,a,y,b+side*.08,.87,1.47,.044)
          for(const sign of [-1,1]){
            box('block',trim,a+sign*.144,y,b+side*.11,.029,1.47,.025)
            box('planks',0x354537,a+sign*.72,y,b,.415,1.64,.084)
          }
          for(let k=-1;k<=1;k++)box('block',trim,a,y+k*.365,b+side*.11,.87,.037,.03)
          box('block',trim,a,y-.84,b,1.14,.084,.32)
        }
      }else{
        for(let i=0;i<48;i++){
          const a=w*((i+.5)/48-.5),top=eaves+rise*(1-2*Math.abs(a)/w)
          box('planks',red[(i*7+3)%5],a,(top+.43)/2,side*(d/2+.024),w/48-.01,top-.43,.066)
        }
        for(let i=0;i<66;i++){
          const b=d*((i+.5)/66-.5)
          box('planks',red[(i*13+2)%5],side*(w/2+.024),(eaves+.43)/2,b,.066,eaves-.43,d/66-.01)
        }
        for(const sign of [-1,1]){
          const a=side*(w/2+.11)
          box('planks',0x8f4233,a,2.36,sign*1.24,.13,4.6,2.45)
          // Fit each half of the entrance apron to the sampled grade.
          const approach=3.42,b=sign*1.24,outer=a+side*approach
          const ground=height(x+c*outer+s*b,z-s*outer+c*b)-level
          const rise=ground-.05,tilt=Math.atan2(side*rise,approach)
          box('planks',0x8a7056,a+side*approach/2,.05+rise/2-.095,b,
            Math.hypot(approach,rise)+.16,.19,2.49,0,0,tilt)
          for(let i=0;i<8;i++){
            const t=(i+.5)/8,top=.05+t*rise
            box('block',0x736750,a+side*t*approach,top-.64,b,.44,1.08,2.43)
          }
          for(let j=0;j<9;j++)box('planks',red[(j+2)%5],a+side*.067,2.36,sign*(.147+j*.274),.033,4.56,.265)
          box('block',trim,a+side*.093,2.36,sign*2.51,.15,4.69,.19)
          for(const h of [.71,4.38])box('block',trim,a+side*.11,h,sign*1.24,.065,.14,2.44)
          box('block',trim,a+side*.11,2.55,sign*1.24,.065,.135,4.44,sign*.985)
          for(let slot=-1;slot<=1;slot++)
            box('block',0x312622,sign*3.3+slot*.38,4.4,side*(d/2+.067),.105,1.28,.028)
        }
      }
    }
  }
}

// An inferred yard and access lane. Use the same centerline to wear down
// the grass mesh and color the ground from walking distance to overview.
const lane=[[mcHouse.x-.6,mcHouse.z+3.6],[mcHouse.x-2,mcHouse.z+11],
  [mcBarn.x+10,mcBarn.z-6],[mcBarn.x+10,mcBarn.z+6],
  [114,-142],[133,-86],[141,-57],[146,-30]]
const spur=[[mcBarn.x+5.8,mcBarn.z+1],[mcBarn.x+10,mcBarn.z+1]]
const segments=[...lane.slice(1).map((b,i)=>[lane[i],b]),spur]
export function laneDistance(x,z){
  let distance=Infinity
  for(const [[a,b],[u,v]] of segments){
    const dx=u-a,dz=v-b
    const t=T.MathUtils.clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1)
    distance=Math.min(distance,Math.hypot(x-a-t*dx,z-b-t*dz))
  }
  return distance
}
function vec(point){return 'vec2('+point.map(n=>n.toFixed(4)).join(',')+')'}
export const yardGLSL=`
  if(stopIndex==0 && abs(field.x-115.)<80. && abs(field.y+155.)<145.){
    float trail=500.;
    ${segments.map(([a,b])=>`{
      vec2 relative=field-${vec(a)},leg=${vec(b)}-${vec(a)};
      trail=min(trail,length(relative-leg*clamp(dot(relative,leg)/dot(leg,leg),0.,1.)));
    }`).join('\n')}
    float scuff=1.-smoothstep(.51,1.68,trail+.42*(detail.g-.34));
    float edge=1.-smoothstep(30.,64.,length((field-vec2(108.,-210.))*vec2(1.,.55)));
    meadow*=1.+edge*(broad.g-.31)*.56;
    meadow=mix(meadow,dirt*vec3(1.98,1.54,1.18),scuff);
  }`

export function yardPlants(part,height){
  let seed=5763
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  for(let i=0;i<27800;i++){
    const x=75+rand()*70,z=-264+rand()*109
    if([mcBarn,mcHouse].some(lot=>{
      const a=x-lot.x,b=z-lot.z,c=Math.cos(lot.yaw),s=Math.sin(lot.yaw)
      return Math.abs(c*a-s*b)<lot.w/2+.12 && Math.abs(s*a+c*b)<lot.d/2+.12
    }))continue
    const wear=T.MathUtils.smoothstep(laneDistance(x,z),.84,2.18)
    if(rand()>wear)continue
    const growth=.5+.24*Math.sin(x*.41+z*.39)+.26*Math.cos(x*.82-z*.09)
    const h=(.095+.26*growth)*(.62+rand()*.7)*wear
    part('blade',[0x848643,0xb5ad65,0x747e3e,0x999749][i%4],
      x,height(x,z)-.018,z,.44,h,.44,0,rand()*6.28)
  }
}
