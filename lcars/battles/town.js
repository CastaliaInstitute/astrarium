import {depot,buildDepot} from './depot.js'
import * as T from '../vendor/three.module.js'
import {surveyPoint} from './survey.js'

// The square is a control point in survey.js. Street edges and runs of
// buildings are read from the Hopkins 1858 Gettysburg inset, not a cadastre.
// Pixel origin: (13030,2113) in LOC la000697.jp2, copy 1.
export const square=surveyPoint(2299,1617)
export const town={name:'Town square',lat:39.82-square.z/111030,lon:-77.24+square.x/85590}
const scale=.42
const east=u=>(u-488)*scale,south=v=>(v-326)*scale
// Frontage intervals [start,end] along each street. Individual divisions
// within continuous dark runs and all depths are approximate.
const rows=[
  ['south',305,[[48,119],[140,387],[589,696],[711,742],[752,867],[902,930]]],
  ['north',350,[[51,66],[73,110],[134,182],[242,387],[611,625],[628,641],[650,668],[679,695],[704,723],[740,758],[808,824],[831,858],[900,936]]],
  ['east',462,[[33,150],[163,225]]],
  ['west',513,[[99,114],[131,148],[187,228],[429,452],[500,549]]],
  ['east',467,[[425,476],[490,540],[560,604]]],
  ['south',151,[[155,182],[206,230],[273,290],[301,327],[577,687],[833,899]]],
  ['north',164,[[48,95],[113,151],[189,212],[240,262],[283,299],[312,330],[355,414],[535,548],[599,613],[623,672],[712,758],[767,787],[802,850],[863,902]]],
  ['south',478,[[52,70],[149,193],[258,281],[295,314],[327,346],[368,387],[419,445],[595,611],[684,702],[711,724],[733,750],[758,774]]],
  ['north',492,[[54,96],[117,147],[180,193],[203,235],[255,280],[305,319],[361,376],[404,440],[575,594],[655,670],[759,775],[803,818],[861,876],[896,938]]],
  ['north',35,[[126,148],[169,201],[281,297],[311,328],[794,829],[890,908]]]
]
export function streetPlan(){
  const houses=[]
  let seed=1858
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  function add(x,z,side,w,d,stories,landmark=false){
    houses.push({x,z,side,w,d,stories,landmark,style:Math.floor(rand()*127)})
  }
  // Face the four corners toward the square. Wills house has its entrance on York Street.
  add(40.7,17.7,'north',20,16,3,true)
  add(-34.4,21,'east',21.5,11.2,3)
  add(-35.2,-21,'east',22,10.6,2)
  add(35.6,-21,'west',22,10.5,3)
  add(-19.7,-37,'south',17.4,8.6,2)
  add(19.6,-37,'south',17.2,8.6,2)
  add(-19.7,37,'north',17.4,9.2,2)
  add(19.6,37,'north',17.2,9.2,2)
  for(const [side,line,runs] of rows) for(const [start,end] of runs){
    const span=(end-start)*scale,n=Math.max(1,Math.round(span/9.2))
    for(let i=0;i<n;i++){
      const along=start+(i+.5)*(end-start)/n
      const w=span/n-.42,d=6.7+rand()*2.8
      const horizontal=side==='south'||side==='north'
      const direction=side==='south'||side==='east'?-1:1
      const x=horizontal?east(along):east(line)+direction*d/2
      const z=horizontal?south(line)+direction*d/2:south(along)
      const stories=rand()<.15?3:w<6?1:2
      add(x,z,side,w,d,stories)
    }
  }
  // The west edge of the continuous southeast block runs to row 403
  // on the Hopkins inset. Keep the inferred division separate from the
  // landmark footprint and append it after all seeded building variations.
  const start=25.71,end=south(403),depth=19*scale
  add(30.7+depth/2,(start+end)/2,'west',end-start,depth,2)
  houses.at(-1).party=true
  houses.push(depot)
  return houses
}

// A ground mask follows the terrain triangulation, including at the joins
// between the broad square, main streets and narrow service alleys.
export function streetTexture(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1536
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='black'
  ctx.fillRect(0,0,1536,1536)
  ctx.translate(768,768)
  ctx.scale(3,3)
  ctx.fillStyle='#ff0000'
  ctx.fillRect(-31,-33,62,66)
  for(const [z,w] of [[0,19],[-71,5],[67,5],[125,14],[-134,11]])
    ctx.fillRect(-245,z-w/2,490,w)
  for(const [x,w] of [[0,21],[-195,13],[194,13],[-117,4],[110,4]])
    ctx.fillRect(x-w/2,-225,w,450)
  ctx.fillRect(8,-129,48,31)
  ctx.fillStyle='#ffff00'
  for(const sign of [-1,1]){
    ctx.fillRect(sign*29.3-1.05,-33,2.1,66)
    ctx.fillRect(-29,sign*31.5-1.1,58,2.2)
    for(const end of [-1,1]){
      ctx.fillRect(end<0?-215:30,sign*8.35-1,185,2)
      ctx.fillRect(sign*9.2-1,end<0?-205:33,2,172)
    }
  }
  const texture=new T.CanvasTexture(canvas)
  texture.flipY=false
  return texture
}

// Illustrative roadside dressing, kept outside the walking routes.
// Work in metres along each street and sample both ends of every stone.
export function roadside(part,height){
  let seed=242
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  function curb(start,end,offset,vertical){
    const ground=u=>vertical?height(offset,u):height(u,offset)
    for(let a=start;a<end-.24;){
      const b=Math.min(end,a+.66+rand()*.72)
      const u=(a+b)/2,v=offset+.032*rand()
      const tilt=Math.atan2(ground(b)-ground(a),b-a)
      const color=[0x958779,0xb9ab96,0xa49b8e,0x928a81][Math.floor(rand()*4)]
      part('block',color,vertical?v:u,ground(u)-.018,vertical?u:v,
        vertical?.23:b-a-.014,.23+.04*rand(),vertical?b-a-.014:.23,
        vertical?-tilt:0,0,vertical?0:tilt)
      a=b
    }
  }
  for(const sign of [-1,1]){
    for(const [a,b] of [[-112,-27],[27,106],[114,165]]) curb(a,b,sign*6.56,false)
    for(const [a,b] of [[-63,-30],[30,61]]) curb(a,b,sign*6.85,true)
    for(const [a,b] of [[-30,-7],[7,30]]) curb(a,b,sign*26.85,true)
    for(const [a,b] of [[-27,-7],[7,27]]) curb(a,b,sign*29.9,false)
  }
  function rail(x,z){
    const y=height(x,z)
    for(const s of [-1,1]){
      const u=x+s*1.12
      part('planks',0x967553,u,y+.5,z,.144,1.24,.144)
      part('block',0x473f38,u,y+1.03,z,.153,.057,.153)
      part('wheel',0x403932,u,y+.89,z-Math.sign(z)*.126,.145,.145,.145)
    }
    part('planks',0xa3835f,x,y+.94,z,2.63,.132,.128)
  }
  function barrel(x,z){
    const y=height(x,z)
    const tiers=[[0,.29],[.21,.335],[.46,.35],[.71,.335],[.92,.29]]
    for(let i=0;i<18;i++){
      const a=i*Math.PI/9,s=Math.sin(a),c=Math.cos(a)
      const color=[0xb68a5c,0x936540,0xab7c53,0x9b7047][Math.floor(rand()*4)]
      for(let j=1;j<tiers.length;j++){
        const [lo,r]=tiers[j-1],[hi,t]=tiers[j],d=(r+t)/2
        const rot=new T.Euler(Math.atan2(t-r,hi-lo),a,0,'YXZ').reorder('XYZ')
        part('planks',color,x+d*s,y+(hi+lo)/2,z+d*c,d*.35,Math.hypot(hi-lo,t-r),.032,rot.x,rot.y,rot.z)
      }
    }
    for(const [h,r] of [[.06,.326],[.235,.36],[.685,.36],[.86,.326]])
      part('wheel',0x433e36,x,y+h,z,r*2.18,r*2.18,.66,Math.PI/2)
    part('pole',0x855938,x,y+.872,z,.59,.042,.59)
  }
  function crate(x,z,base){
    const y=height(x,z)+base
    for(let j=0;j<4;j++) part('planks',0xc59968,x,y+.076+j*.15,z,.89,.144,.63)
    for(const s of [-1,1]) for(const t of [-1,1])
      part('planks',0x987750,x+.386*s,y+.3,z+.326*t,.087,.61,.046)
    for(let j=0;j<4;j++) part('planks',0xb38a60,x,y+.618,z+(j-1.5)*.158,.89,.036,.152)
  }
  for(const [x,z] of [[34,-6.05],[46,6.05],[68,-6.05],[86,6.05],[-39,-6.05],[-70,6.05]]) rail(x,z)
  for(const [x,z] of [[32,7.08],[55,-7.08],[70,7.08],[-45,-7.08],[-61,7.08],[-26,16],[26,-18]]){
    barrel(x,z)
    crate(x+1,z,0)
    if(x>45 || x<0) crate(x+1.05,z,.636)
    else barrel(x-.8,z+.12)
  }
}

const angles={south:0,north:Math.PI,west:-Math.PI/2,east:Math.PI/2}
export function buildTown(part,height){
  roadside(part,height)
  buildDepot(part,height)
  for(const {x,z,side,w,d,stories,landmark,style,party,station} of streetPlan()){
    if(station)continue
    const angle=angles[side],s=Math.sin(angle),c=Math.cos(angle)
    const level=height(x,z)+.29
    const near=Math.hypot(x,z)<98
    // Illustrative finishes and shop windows. The plan provides frontage
    // runs only, so leave the separately modeled Wills House unchanged.
    const shop=near && !landmark && !party && w>5 && (style%7<3 || style%11===0)
    const paint=[0x304841,0x354250,0x644335,0x5a3029,0x515032][Math.floor(style/3)%5]
    const wood=[0xe1d8bf,0xa5afa9,0xe6d8b1,0xd2bd9d][Math.floor(style/4)%4]
    const wall=landmark?0xffc1a3:[0xe3af91,0xffdfbc,0xd6a584,0xffcc9e,0xf5eddb][style%5]
    const roof=[0x93877b,0x6b6968,0xa8937c,0x84766c][style%4]
    const shutter=landmark?0x203629:[0x27372e,0x324043,0x513a32,0x2e332d][style%4]
    const trim=landmark?0xf9eedb:style%3?0xeee2cb:0xd2c3a5
    const eave=stories*3.14+.47,pitch=.43+.035*(style%5)
    function box(shape,color,a,b,f,width,h,depth,tilt=0){
      // The roof slopes in the local YZ plane. Rotating the box about Y
      // before X requires YXZ order for east and west facades.
      const rot=new T.Euler(tilt,angle,0,'YXZ').reorder('XYZ')
      part(shape,color,x+c*a+s*f,level+b,z-s*a+c*f,width,h,depth,rot.x,rot.y,rot.z)
    }
    const half=d*.5
    const finish=style%4===1 && !landmark?'planks':'brick'
    box('block',0x766b5d,0,-.61,0,w,1.24,d)
    box(finish,wall,0,eave/2,0,w,eave,d)
    if(near && finish==='planks'){
      const courses=Math.ceil(eave/.183)
      for(let i=0;i<courses;i++){
        const y=(i+.5)*eave/courses
        box('clapboard',wood,0,y,half+.011,w,eave/courses+.008,.025,-.066)
      }
      for(const sign of [-1,1])box('block',trim,sign*(w/2-.081),eave/2,half+.04,.162,eave,.072)
    }
    if(near && !landmark){
      // The cornice casts a thin shadow that separates the street fronts.
      box('block',style%3?trim:paint,0,eave-.34,half+.082,w,.115,.19)
      if(style%3===0)for(let i=0,n=Math.ceil(w/.59);i<n;i++)
        box('block',trim,w*((i+.5)/n-.5),eave-.28,half+.13,.113,.19,.171)
    }
    if(shop){
      box('block',paint,0,2.925,half+.078,w-.085,.411,.126)
      for(const y of [2.707,3.144])box('block',trim,0,y,half+.119,w,.062,.19)
      for(const sign of [-1,1]){
        const u=sign*(w/2-.14)
        box('planks',paint,u,1.33,half+.072,.226,2.66,.166)
        for(const y of [.113,2.559])box('block',trim,u,y,half+.103,.275,.179,.194)
      }
    }
    if(near && !landmark && (style%3===1 || w>14 || (shop && style%2===0))){
      const awning=shop?paint:style%2?0xa98a67:0x827559
      const count=Math.ceil(w/.48)
      for(let j=0;j<count;j++){
        const u=w*((j+.5)/count-.5)
        box('awning',j%2?awning:0xd1bea0,u,2.70,half+.01,w/count,1,1)
      }
      box('planks',0x795239,0,2.636,half+1.595,w,.078,.06)
      for(const side of [-1,1]){
        const post=side*(w*.5-.24)
        box('planks',0x967852,post,1.12,half+1.55,.073,3.15,.073)
        box('planks',0x775039,post,2.804,half+.77,.062,.067,1.65,.31)
        box('planks',0x795239,post,2.36,half+1.30,.055,.059,.68,.94)
      }
    }
    const rise=half*pitch
    box(finish==='brick'?'brickGable':'plankGable',wall,0,eave+rise/2,0,w,rise,d)
    for(const sign of [-1,1]){
      const span=half+.24
      box('slate',roof,0,eave+rise-span*pitch/2,sign*span/2,w+.19,.15,span*Math.hypot(1,pitch),sign*Math.atan(pitch))
      box('block',trim,0,eave-.15,sign*(half+.14),w+.16,.23,.26)
    }
    box('brick',wall,w*.34,eave+rise-.13,-.44,.73,2.28,.74)
    box('block',0x64534a,w*.34,eave+rise+1.02,-.44,.85,.17,.86)
    const cols=landmark?6:Math.max(2,Math.round(w/2.86))
    const entry=landmark?2:style%cols
    for(let j=0;j<cols;j++) for(let k=0;k<stories;k++){
      const a=w*((j+.5)/cols-.5)
      const door=k===0 && j===entry
      if(shop && k===0 && !door){
        const span=Math.min(2.21,w/cols-.68)
        box('block',paint,a,1.32,half+.054,span+.23,2.61,.124)
        // Project the display beyond the opaque building shell. The glass
        // and the goods have different depths as the visitor walks past.
        const front=half+.48
        box('shopGlass',0xffffff,a,1.594,front,span,1.88,1)
        box('planks',0x72503c,a,1.594,half+.13,span,1.88,.022)
        for(const n of [0,1,2,3,4]){
          const face=n===0 || n===4
          box('block',trim,a+span*(n/4-.5),1.594,front+.021,face?.061:.032,1.88,.047)
          box('block',trim,a,.654+n*.47,front+.021,span,.033,.047)
        }
        for(const n of [0,1,2,4])
          box('planks',n===4?paint:0xb48e61,a,.629+n*.47,half+.306,span,.05,.35)
        box('block',trim,a,.609,half+.326,span+.19,.09,.46)
        box('block',paint,a,.304,half+.29,span,.594,.37)
        for(const sign of [-1,1]){
          box('block',paint,a+sign*(span*.5+.03),1.32,half+.297,.066,2.61,.37)
          box('block',trim,a+sign*span*.25,.322,front+.008,span*.46,.39,.038)
          box('block',paint,a+sign*span*.25,.322,front+.036,span*.41,.31,.025)
        }
        // Anonymous stock, varied by window without changing the street seed.
        const cloth=[0x985e51,0xb7a076,0x697964,0xb9b4a0,0x455878]
        for(let shelf=0;shelf<3;shelf++){
          const y=.654+shelf*.47
          for(let bay=0;bay<4;bay++){
            const id=style+7*j+11*shelf+bay*(5+shelf)+bay*bay
            if(id%7===0)continue
            const u=a+span*((bay+.5)/4-.5+.013*Math.sin(id*3.7))
            if(id%3===0 || (shelf===2 && id%2===0)){
              for(const sign of [-1,1]){
                const h=.216+.055*((id+sign)%4)
                const axis=u+sign*span*.045
                box('pole',cloth[(id+sign)%5],axis,y+h/2,half+.32,.137,h,.137)
                box('pole',0xcca370,axis,y+h+.009,half+.32,.15,.018,.15)
              }
            }else{
              const width=span*(.158+.012*(id%4))
              for(let k=0;k<1+id%3;k++){
                const v=y+.056+.115*k,shift=.016*Math.cos(k*2.3+id)
                box('block',cloth[(id+k)%5],u+shift,v,half+.309+shift,width,.111,.225)
                box('block',0xd9c29a,u+.032+shift,v,half+.309+shift,.015,.114,.231)
              }
            }
          }
        }
        continue
      }
      const b=door?1.18:1.71+3.14*k
      const h=door?2.36:1.64
      box('block',trim,a,b,half+.035,1.33,h+.21,.12)
      box(door?'block':'pane',door?shutter:0x263439,a,b,half+.11,1.08,h,.05)
      if(!near) continue
      box('block',trim,a,b+h*.5+.11,half+.115,1.52,.14,.22)
      if(door){
        if(landmark){
          // Fanlight and painted surround above the York Street entrance.
          for(let n=-15;n<=15;n++){
            const u=n*.043,arc=.46*Math.sqrt(1-(u/.68)**2)
            box('block',trim,a+u,2.39+arc/2,half+.12,.044,arc+.09,.13)
            if(n%5)box('block',0x2d322d,a+u,2.39+arc*.45,half+.193,.044,arc*.84,.022)
          }
          for(const sign of [-1,1]){
            box('block',trim,a+sign*.72,1.18,half+.14,.16,2.38,.21)
            box('block',trim,a+sign*.72,2.35,half+.14,.25,.11,.26)
          }
        }
        for(let r=0;r<3;r++) for(const sign of [-1,1])
          box('block',landmark?0x435148:paint,a+sign*.239,b+.7*(r-1),half+.15,.4,.56,.044)
        box('oval',0xb58741,a+.42,b,half+.21,.08,.08,.08)
        for(let r=0;r<3;r++){
          const front=half+.22+r*.32
          const floor=height(x+c*a+s*front,z-s*a+c*front)-level-.17
          const top=-.14*r
          if(floor<top) box('block',0x988d79,a,(floor+top)/2,front,1.56,top-floor,.4)
        }
      }else{
        for(let u=-1;u<=1;u+=2) box('block',trim,a+.18*u,b,half+.149,.034,h,.037)
        for(let r=-1;r<=1;r++) box('block',trim,a,b+r*.41,half+.148,1.08,r===0?.07:.037,.042)
        box('block',trim,a,b-h/2-.08,half+.115,1.44,.14,.27)
        if(w/cols>2.35 && (!landmark || k===0)) for(const sign of [-1,1]){
          box('block',shutter,a+sign*.913,b,half+.086,.51,h,.09)
          if(landmark)for(let slat=-8;slat<=8;slat++)
            box('block',0x314938,a+sign*.913,b+slat*.087,half+.141,.43,.03,.025,.28)
          for(let r=-1;r<=1;r++) box('block',0x202924,a+sign*.913,b+r*.59,half+.142,.49,.055,.036)
        }
      }
    }
    if(landmark){
      // Later restoration reference (circa 1889). The 1863 configuration
      // of the openings and shutters remains an interpretation.
      for(const sign of [-1,1]){
        box('block',trim,0,eave-.32,sign*(half+.076),w+.14,.096,.19)
        box('pole',0x483c33,sign*(w/2-.29),eave*.5,half+.20,.105,eave,.105)
      }
      // Recessed upper opening with vertical divisions and an arched
      // casing. Coordinates on this gable run along local Z.
      const base=eave+.32
      for(let j=-30;j<=30;j++){
        const u=j*.05,h=1.44*Math.sqrt(1-(u/1.53)**2)
        box('block',trim,w/2+.055,base+h/2,u,.11,h,.051)
        if(Math.abs(j)>11)box('block',0x334249,w/2+.12,base+h*.5,u,.035,h,.051)
      }
      for(let j=0;j<32;j++){
        const a=Math.PI*(j+.5)/32
        box('block',trim,w/2+.134,base+1.44*Math.sin(a),1.53*Math.cos(a),
          .11,.115,.16,Math.atan2(1.44*Math.cos(a),1.53*Math.sin(a)))
      }
      for(const sign of [-1,1]){
        box('block',trim,w/2+.14,base+.665,sign*.57,.11,1.33,.09)
        box('block',trim,w/2+.14,base+.52,sign*1.035,.09,1.04,.041)
        for(const y of [.38,.77])
          box('block',trim,w/2+.14,base+y,sign*.94,.08,.039,.75)
      }
      box('block',trim,w/2+.14,base-.02,0,.16,.15,3.29)
      for(const sign of [-1,1]){
        box('block',trim,w/2+.093,eave+rise*.5,sign*half*.5,.17,.31,
          (half+.54)*Math.hypot(1,pitch),sign*Math.atan(pitch))
      }
      for(let j=0;j<5;j++) for(let k=0;k<3;k++){
        const f=(j-2)*3.02,b=1.7+3.14*k,edge=w/2
        if(k===0 && j===0){
          box('block',trim,edge+.057,1.23,f,.145,2.46,1.52)
          box('block',0x4d3627,edge+.146,1.14,f,.06,2.28,1.19)
          for(const side of [-1,1]) for(let i=0;i<3;i++)
            box('block',0x624334,edge+.19,.42+i*.71,f+side*.28,.042,.57,.456)
          box('oval',0xbe9454,edge+.242,1.14,f-.46,.083,.083,.083)
          continue
        }
        if(k===0)for(const side of [-1,1]){
          const center=f+side*1.045
          box('block',shutter,edge+.09,b,center,.106,1.81,.62)
          for(const offset of [-.81,0,.81])
            box('block',0x17271f,edge+.16,b+offset,center,.044,.074,.61)
          for(let slat=-8;slat<=8;slat++)
            box('block',0x314938,edge+.15,b+slat*.09,center,.025,.033,.52)
        }
        box('block',trim,edge+.04,b,f,.13,1.94,1.42)
        box('pane',0x2e4047,edge+.126,b,f,.05,1.76,1.24)
        for(const sign of [-1,1]) box('block',trim,edge+.16,b,f+.205*sign,.03,1.76,.04)
        for(let i=-1;i<=1;i++) box('block',trim,edge+.163,b+i*.435,f,.032,.05,1.23)
        box('block',trim,edge+.12,b-.97,f,.22,.13,1.55)
      }
    }
    if(near){
      for(const sign of [-1,1]) for(let r=0;r<stories;r++){
        if(landmark && sign===1 || party && sign===-1) continue
        for(const v of [-.25,.25]){
          box('block',trim,sign*(w/2+.03),1.71+r*3.14,d*v,.08,1.83,1.19)
          const b=1.71+r*3.14
          box('pane',0x303837,sign*(w/2+.08),b,d*v,.05,1.61,1)
          for(const offset of [-.17,.17])
            box('block',trim,sign*(w/2+.12),b,d*v+offset,.04,1.61,.035)
          for(const offset of [-.4,0,.4])
            box('block',trim,sign*(w/2+.12),b+offset,d*v,.04,.045,1)
          box('block',trim,sign*(w/2+.1),b-.89,d*v,.22,.12,1.36)
        }
      }
    }
  }
}

// Transform the same procedural footprints back into the uncropped inset.
export function outlineTown(svg){
  for(const h of streetPlan()){
    const horiz=h.side==='north'||h.side==='south'
    const w=(horiz?h.w:h.d)/scale,d=(horiz?h.d:h.w)/scale
    const rect=document.createElementNS('http://www.w3.org/2000/svg','rect')
    const x=h.x/scale+488+760-w/2,y=h.z/scale+326+473-d/2
    for(const [key,value] of Object.entries({x,y,width:w,height:d}))
      rect.setAttribute(key,value)
    if(h.landmark) rect.classList.add('wills')
    if(h.station) rect.classList.add('depot')
    svg.append(rect)
  }
}

// One cloth stripe. Keep the outer columns coincident across instances,
// including the transition around the support rail and the hanging hem.
export function awningPanel(){
  const geometry=new T.BufferGeometry()
  const points=[],colors=[],indices=[],uv=[]
  const columns=12
  const rows=[]
  for(let i=0;i<=8;i++){
    const t=i/8
    rows.push([.518*(1-t)-.09*Math.sin(t*Math.PI),1.64*t,0,.72+.24*t])
  }
  rows.push([-.009,1.658,0,1],[-.028,1.667,0,.85])
  for(const t of [.18,.44,.69,.88,.93,.97,1])
    rows.push([-.028-.175*t,1.667+.026*t,t,t===.93?.45:t===.97?1.1:.88])
  for(const [j,[y,z,free,shade]] of rows.entries()){
    for(let i=0;i<=columns;i++){
      const u=i/columns,span=Math.sin(Math.PI*u)
      const ripple=Math.sin(4*Math.PI*u+.64*z)*span
      const sag=.016*span*Math.sin(Math.PI*Math.min(z/1.64,1))
      points.push(u-.5,y-sag-.078*free*span**.64,z+free*free*.021*ripple)
      const light=shade*(i===0 || i===columns?.75:1)*(.97+.05*ripple)
      colors.push(light,light,light*.97)
      uv.push(u,1.7-z+free*.24)
      if(i && j){
        const a=j*(columns+1)+i
        indices.push(a-columns-2,a-1,a,a-columns-2,a,a-columns-1)
      }
    }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export const awningClock={value:0}
export function awningFinish(cloth){
  const material=cloth.clone()
  material.side=T.DoubleSide
  material.shadowSide=T.DoubleSide
  material.onBeforeCompile=shader=>{
    shader.uniforms.awningClock=awningClock
    shader.vertexShader='uniform float awningClock; varying vec2 weave;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 site=(instanceMatrix*vec4(position,1.)).xyz;
      float gust=awningClock*2.1-dot(site.xz,vec2(.84,.68));
      float edge=max(0.,-position.y-.028);
      float flutter=.23*sin(gust)+.105*sin(gust*2.41+site.x*1.6-site.z*2.8);
      transformed.z+=edge*flutter;
      transformed.y+=.5*edge*flutter*flutter;
      weave=vec2(uv.x,edge);
    `)
    shader.fragmentShader='varying vec2 weave;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float seam=min(weave.x,1.-weave.x);
      float fade=1.-smoothstep(.006,.055,fwidth(weave.x));
      float stitch=(1.-smoothstep(.001,.004,abs(seam-.016)))*(.55+.45*cos(weave.y*530.));
      diffuseColor.rgb*=1.+fade*(.42*stitch-.27*(1.-smoothstep(.0,.012,seam)));
      if(!gl_FrontFacing)diffuseColor.rgb*=.64;
    `)
  }
  return material
}
