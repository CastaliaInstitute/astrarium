import {leister} from './leister.js'

// Approximate roof centres measured in the 512 px PASDA NAIP 2024 export
// west -77.2363, north 39.8165, spanning .002 degrees on each axis.
// Ground dimensions and details are illustrative, not survey measurements.
function roof(u,v,width,depth){
  const lat=39.8165-v*.002/512,lon=-77.2363+u*.002/512
  return {lat,lon,x:(lon-leister.lon)*85590,z:(leister.lat-lat)*111030,width,depth}
}
export const brian=roof(285,236,8.8,5.4)
export const brianBarn=roof(192,261,13.6,8.2)

// The small pitched roof in the left of LOC cwpb.01860 is visible
// beyond the porch. Its function, depth and position are uncertain.
export const brianShed={x:brian.x-2.63,z:brian.z+8.89,width:2.55,depth:2.72}
export const yardTrees=[[6.12,-2.37,5.53,.146],[2.84,5.22,5.02,.132],[-6.4,5.08,7.49,.24],[-6.48,12.24,9.36,.31]]
  .map(([u,v,h,w])=>({x:brian.x+u,z:brian.z+v,h,w}))

function outbuilding(part,height){
  const {x,z,width:w,depth:d}=brianShed
  const y=height(x,z)+.11,wall=1.86,rise=.61
  const angle=Math.atan2(rise,w/2),slope=Math.hypot(w/2,rise)+.19
  const paint=0xbaa78b
  function board(shape,color,u,h,v,a,b,c,rz=0){
    part(shape,color,x+u,y+h,z+v,a,b,c,0,0,rz)
  }
  board('block',0x675744,0,-.21,0,w,.43,d)
  board('planks',0x615240,0,wall/2,0,w,wall,d)
  for(const sign of [-1,1]){
    for(let i=0;i<9;i++){
      const coat=[0xa6947a,paint,0xb09d85,0x96816b][(i+1+sign)%4]
      const h=wall*(i+.5)/9
      board('clapboard',coat,sign*(w/2+.014),h,0,.046,wall/9+.008,d,sign*.076)
      board('clapboard',coat,0,h,sign*(d/2+.016),w,wall/9+.008,.044)
    }
    for(let i=0;i<12;i++)
      board('clapboard',paint,0,wall+rise*(i+.5)/12,sign*(d/2-.015),w*(1-(i+.75)/12),rise/12,.039)
    for(let i=0;i<9;i++){
      const length=(i+.5)*slope/9
      board('shingle',i%2?0x796452:0x927860,sign*length*Math.cos(angle),
        wall+rise-length*Math.sin(angle),0,slope/9+.03,.065,d+.28,-sign*(angle+.08))
    }
    board('planks',0x756049,sign*w/2,wall-.036,0,.105,.111,d+.23)
    for(const edge of [-1,1])
      board('planks',0x90816b,sign*w/2,wall/2,edge*d/2,.1,wall,.1)
  }
  board('planks',0x594636,0,wall+rise+.02,0,.119,.086,d+.31)
  // The unphotographed end and its door are conjectural.
  for(let i=-2;i<=2;i++)board('planks',0x785e45,i*.173,.81,-d/2-.06,.168,1.62,.062)
  for(const h of [.22,1.4])board('planks',paint,0,h,-d/2-.107,.88,.092,.036)
}

// The park documents losses on return, without an hour or a damage map.
// Use the late July 3 chapter as a narrative transition across all stops.
export const brianLosses=(day,minute)=>day===3 && minute>=20*60+15

export function brianFarm(part,height,damaged=false){
  outbuilding(part,height)
  for(const lot of [brian,brianBarn]){
    const {x,z,width:w,depth:d}=lot
    const house=lot===brian,level=height(x,z)+.26
    const paint=house?0xf4eedc:0x945336
    const eave=house?3.86:4.15,rise=house?1.59:2.86
    function box(shape,tint,u,y,v,a,b,c,rx=0,ry=0,rz=0){
      part(shape,tint,x+u,level+y,z+v,a,b,c,rx,ry,rz)
    }
    box('block',0x847665,0,-.52,0,w,1.05,d)
    box('planks',paint,0,eave/2,0,w,eave,d)
    if(damaged){
      // Thin backing only under the lost courses. Keep the end walls intact.
      if(house){
        box('block',0x917960,w/2+.002,10*eave/17,-.46,.003,4*eave/17,1.61)
        box('block',0x917960,3.32,6.5*eave/17,d/2+.002,1.05,3*eave/17,.003)
      }else box('block',0x684933,11*w/40,eave/2,d/2+.002,4*w/40,eave,.003)
    }
    box('plankGable',paint,0,eave+rise/2,0,w,rise,d)
    for(const sign of [-1,1]){
      const pitch=Math.atan2(rise,d/2),length=Math.hypot(rise,d/2)+.21
      box('slate',0x827164,0,eave+rise-Math.sin(pitch)*length/2,sign*length*Math.cos(pitch)/2,w+.32,.105,length,sign*pitch)
      for(let i=0;i<20;i++){
        const along=(i+.5)*length/20
        box('shingle',i%3?0x987f69:0x8e7560,0,eave+rise+.079-Math.sin(pitch)*along,
          sign*along*Math.cos(pitch),w+.34,.036,length/20+.026,sign*(pitch+.065))
      }
      box('block',paint,0,eave-.104,sign*(d/2+.09),w+.28,.19,.15)
      if(!house){
        for(let i=0;i<40;i++){
          const u=w*((i+.5)/40-.5),face=sign*(d/2+.025)
          const split=damaged && sign===1 && i>=29 && i<=32
          const h=split?[2.78,1.69,1.25,2.26][i-29]:eave
          box('planks',i%2?paint:0x83492f,u,h/2,face,w/40-.011,h,.055)
          if(split)box('planks',paint,u,eave-.42,face+.067,w/40-.013,.89,.055,-.15,0,.05*(i-30))
        }
        for(const side of [-1,1]){
          box('planks',0x603f2c,side*1.03,1.69,sign*(d/2+.11),2.04,3.38,.12)
          for(const h of [.27,2.98])box('planks',0xab855d,side*1.03,h,sign*(d/2+.19),2,.14,.07)
        }
        continue
      }
      for(let j=0;j<17;j++){
        const y=eave*(j+.5)/17
        // Dust and rain splash darken the bottom courses.
        const coat=[0xb0a58e,0xcfc5ae,0xdfd7c6][j]??[paint,0xeee9dd,0xe7e2d6,0xf5efdf,0xece5d8][(j*3+sign+1)%5]
        const course=eave/17+.008
        // Stagger the broken ends and expose the timber behind the siding.
        const front=damaged && sign===1 && j>=5 && j<=6
        const east=damaged && sign===1 && j>=8 && j<=10
        const a=front?[3.31,3.01][j-5]:0,b=front?[3.62,3.54][j-5]:0
        const c=east?[-.76,-.98,-.84][j-8]:0,f=east?[-.51,-.13,-.37][j-8]:0
        for(const [lo,hi] of front?[[-w/2,a],[b,w/2]]:[[-w/2,w/2]])
          box('clapboard',coat,(lo+hi)/2,y,sign*(d/2+.012),hi-lo,course,.03,-sign*.071)
        for(const [lo,hi] of east?[[-d/2,c],[f,d/2]]:[[-d/2,d/2]])
          box('clapboard',coat,sign*(w/2+.018),y,(lo+hi)/2,.041,course,hi-lo,0,0,sign*.071)
        if(east || front){
          for(let i=0;i<7;i++){
            const edge=i%2?1:-1
            const length=.032+.15*Math.pow(Math.sin(i*4.1+j),2)
            const tint=[coat,0xbda789,0xd2c2a5][i%3]
            const dy=y+(i-3)*.032
            if(east)box('block',tint,w/2+.021,dy,(edge>0?f:c)-edge*length/2,.03,.032,length,.13*edge)
            if(front)box('block',tint,(edge>0?b:a)-edge*length/2,dy,d/2+.019,length,.032,.027,0,0,.15*edge)
          }
        }
      }
      for(const side of [-1,1])box('block',paint,side*w/2,eave/2,sign*d/2,.14,eave,.14)
      const a=sign*2.2,f=d/2
      box('block',paint,a,1.52,f+.043,.97,1.52,.087)
      box('pane',0x383834,a,1.52,f+.098,.814,1.37,.036)
      for(const i of [-1,1])box('block',paint,a+i*.136,1.52,f+.122,.027,1.37,.025)
      for(const i of [-1,0,1])box('block',paint,a,1.52+i*.343,f+.125,.82,i?.024:.052,.031)
      box('block',paint,a,.78,f+.095,1.01,.077,.18)
    }
    if(damaged){
      for(let i=0;i<8;i++){
        const u=house?4.86+.28*Math.sin(i*5):3.5+.22*i
        const v=house?-.9+i*.21:d/2+.45+.36*Math.cos(i)
        box('planks',i%2?paint:0xa68155,u,height(x+u,z+v)-level+.043,v,
          .29+.071*i,.047,.08+.023*(i%3),.09,i*1.71,.035)
      }
    }
    if(!house)continue
    // The east end in LOC cwpb.01860 has two loft openings. The depth
    // of the covered extension is obscured and remains an estimate.
    for(const side of [-1,1]){
      const v=side*1.24
      box('block',paint,w/2+.045,4.06,v,.14,.89,.77)
      box('pane',0x242627,w/2+.127,4.06,v,.038,.74,.63)
      box('block',paint,w/2+.12,3.64,v,.22,.07,.79)
    }
    for(let j=0;j<8;j++){
      const span=d*(1-(j+.5)/8)
      box('clapboard',paint,w/2+.015,eave+(j+.5)*rise/8,0,.038,rise/8+.006,span)
    }
    box('slate',0x806a56,0,2.86,d/2+.83,w+.22,.09,1.98,.34)
    for(let i=0;i<12;i++){
      const length=(i+.5)*1.98/12-.99
      box('shingle',i%2?0x947659:0x88725e,0,2.938-length*Math.sin(.34),
        d/2+.83+length*Math.cos(.34),w+.24,.033,.183,.39)
    }
    box('block',paint,0,2.49,d/2+1.73,w+.24,.13,.13)
    // Rafters meet the underside of the sloping porch roof.
    for(let i=-6;i<=6;i++)
      box('planks',0x907c60,i*.705,2.763,d/2+.85,.078,.108,1.919,.34)
    for(const dx of [-4.1,-1.31,1.31,4.1]){
      const bottom=height(x+dx,z+d/2+1.69)-level-.08
      box('planks',0x9e8667,dx,(2.5+bottom)/2,d/2+1.69,.105,2.5-bottom,.105)
    }
    box('block',0xece6d4,0,1.095,d/2+.06,1.15,2.19,.13)
    box('planks',0x786954,0,1.034,d/2+.139,.98,2.06,.052)
    for(let i=0;i<6;i++)
      box('planks',i%2?0xd5cbb0:0xc8bca2,(i-2.5)*.162,1.034,d/2+.17,.158,2.056,.024)
    for(const h of [.27,1.81]){
      box('block',0x51493b,.352,h,d/2+.186,.263,.034,.014)
      for(const u of [.25,.34,.45])box('oval',0x392f26,u,h,d/2+.195,.017,.017,.011)
    }
    box('block',0x635847,-.403,1.025,d/2+.188,.057,.153,.016)
    box('oval',0x544330,-.403,1.05,d/2+.205,.092,.092,.099)
    box('block',0x907e68,0,-.095,d/2+.28,1.31,.18,.61)
    box('brick',0xe8ae92,3.02,5.23,0,.62,1.67,.65)
    box('brick',0xcda68a,3.02,6.08,0,.71,.14,.74)
    box('block',paint,0,5.48,0,w+.42,.105,.15)
  }
}

// Interpretive edge of Ziegler's Grove, with its own stable random stream.
// A repeatable stand shared by the scene and walking collision checks.
// Leave a clearing around the house and vary spacing with tree size.
export const groveTrees=(()=>{
  let seed=1857
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const trees=[]
  for(let i=0;i<600 && trees.length<82;i++){
    const u=rand()*91-15,v=-5-rand()*89
    const h=9+rand()*13,w=h*(.027+.019*rand())
    if(Math.hypot(u,v)<11 || trees.some(t=>Math.hypot(t.u-u,t.v-v)<.16*(h+t.h)))continue
    trees.push({u,v,x:brian.x+u,z:brian.z+v,h,w})
  }
  return trees
})()

export function brianGrove(part,height,limb){
  let seed=1861
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  for(const [i,{u,v,x,z,h,w}] of groveTrees.entries()){
    const y=height(x,z),near=Math.hypot(u,v)<40
    const leanX=(rand()-.5)*h*.19,leanZ=(rand()-.5)*h*.19
    const bark=[0xa19783,0xc5b9a3,0x958673,0xb09d88][i%4]
    const trunk=t=>[x+t*leanX,y-.12+t*(h*.78+.12),z+t*leanZ]
    limb(...trunk(0),...trunk(1),w,bark)
    if(near){
      for(let j=0;j<6;j++){
        const a=j*1.047+rand()*.63,r=w*(1.1+rand()*1.4)
        const rx=x+Math.cos(a)*r,rz=z+Math.sin(a)*r
        limb(x,y+w*.57,z,rx,height(rx,rz)-.08,rz,w*.53,bark)
      }
    }
    const phase=rand()*6.28,base=.23+rand()*.18
    for(let k=0;k<7;k++){
      const a=phase+2.4*k+rand()*.53
      const [sx,sy,sz]=trunk((base+(.65-base)*k/6)/.78)
      const spread=h*(.18+.092*rand())*(1-.069*k)
      const dx=spread*Math.cos(a),dz=spread*Math.sin(a),dy=h*(.14+.084*rand())
      const end=[sx+dx,sy+dy,sz+dz]
      if(near){
        const bend=(k%2?1:-1)*.19
        const elbow=[sx+dx*.46-dz*bend,sy+dy*.32,sz+dz*.46+dx*bend]
        limb(sx,sy,sz,...elbow,w*.41,bark)
        limb(...elbow,...end,w*.22,bark)
        limb(...elbow,end[0]-dz*bend*2,end[1]-.38,end[2]+dx*bend*2,w*.17,bark)
      }else limb(sx,sy,sz,...end,w*.36,bark)
      for(let r=0;r<2;r++){
        const size=h*(.4+.15*rand())
        part('branch'+((k+r+i)%4),[0x76893a,0x597235,0x899648,0x54642d][(r+i+k)%4],
          end[0],end[1]+size*.34,end[2],size,size*.88,size*.71,.32*rand(),a+r*1.57,.46*rand()-.23)
      }
    }
    if(!near)continue
    for(let j=0;j<5;j++){
      const a=rand()*6.28,r=1+rand()*4
      const cx=x+Math.cos(a)*r,cz=z+Math.sin(a)*r
      if(cz>brian.z-4 || Math.hypot(cx-brian.x,cz-brian.z)<8)continue
      const tall=rand()<.36
      for(let k=0;k<9;k++){
        const px=cx+rand()*2-1,pz=cz+rand()*2-1
        const size=tall?.67+rand()*1.59:.21+rand()*.43
        const tint=[0x55672f,0x788b3c,0x445828,0x6b8034][k%4]
        part(tall?'branch'+k%4:'fern',tint,px,height(px,pz)+(tall?.41*size:-.02),pz,
          size*.98,size,size*.84,0,rand()*6.28)
      }
    }
  }
  // Smaller, open crowns frame the porch in the archival photograph.
  for(const [i,{x,z,h,w}] of yardTrees.entries()){
    const y=height(x,z),bark=0x918276
    const fork=[x+.12*i,y+h*(.18+.064*i),z-.093]
    limb(x,y-.12,z,...fork,w,bark)
    for(let j=0;j<6;j++){
      const a=2.4*j+1.8*i,r=h*(.27-.028*j)
      const u=Math.cos(a)*r,v=Math.sin(a)*r
      const base=[fork[0]+.037*j,y+h*(.18+.064*i+.045*j),fork[2]-.035*j]
      if(j)limb(base[0]-.037,base[1]-.045*h,base[2]+.035,...base,w*(.74-.073*j),bark)
      const elbow=[base[0]+u*.57,y+h*(.43+.055*j),base[2]+v*.39]
      const end=[fork[0]+u,y+h*(.58+.064*j),fork[2]+v]
      limb(...base,...elbow,w*.48,bark)
      limb(...elbow,...end,w*.27,bark)
      for(let k=0;k<4;k++){
        const t=k*2.4+j,span=h*(.18+.032*Math.sin(t*5))
        const tip=[end[0]+span*.42*Math.cos(t),end[1]+span*.35*Math.sin(t*.6),end[2]+span*.52*Math.sin(t)]
        const twig=[elbow[0]*.66+tip[0]*.34,elbow[1]*.66+tip[1]*.34,elbow[2]*.66+tip[2]*.34]
        limb(...elbow,...tip,w*.114,bark)
        part('branch'+(j+k+1)%4,0x75823c,...twig,span*.8,span*.71,span*.69,.14,t,.29)
        part('branch'+(j+k)%4,[0x778648,0x697d34,0x899548,0x526334][(k+i)%4],
          ...tip,span*1.27,span*.95,span,.3,t,.19)
      }
    }
  }
  // Keep the door and path clear. Irregular patches soften the boundary
  // between the foundation and meadow without hiding the loft openings.
  for(const [u,v,r] of [[4.9,-2.4,1.35],[4.86,1.65,.75],[-4.85,3.85,1.6],[3.8,5.4,.82],[-6,7,1.9],[7,-5,2.2]]){
    for(let i=0;i<27;i++){
      const a=rand()*Math.PI*2,t=Math.sqrt(rand())
      const x=brian.x+u+Math.cos(a)*r*t,z=brian.z+v+Math.sin(a)*r*t
      if(Math.abs(x-brian.x)<4.56 && Math.abs(z-brian.z)<2.97)continue
      const h=r*(.49+rand()*.63)*(1-.61*t)
      part('branch'+i%4,[0x849047,0x54642d,0x75883e,0x657932][i%4],
        x,height(x,z)+h*.38,z,h*1.18,h,h*.89,.16,a,.22*rand())
    }
  }
  for(let i=0;i<5900;i++){
    const u=rand()*42-18,v=rand()*39-17
    if(Math.abs(u)<4.6 && Math.abs(v)<2.91 || Math.abs(u)<.83 && v>0 && v<9)continue
    const x=brian.x+u,z=brian.z+v
    const shed=Math.abs(x-brianShed.x)<brianShed.width/2+.12 && Math.abs(z-brianShed.z)<brianShed.depth/2+.12
    const h=.09+rand()*.23,turn=6.28*rand()
    if(!shed)part('verge',i%2?0xb9ae61:0x919742,x,height(x,z)-.016,z,.45,h,.45,0,turn)
  }
}
