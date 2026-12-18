import * as T from '../vendor/three.module.js'

// Metres east and south of the town square. The 1858 Hopkins inset
// locates the depot lot, not the outline of the completed headhouse.
// The four-bay elevation and rear shelter follow the model pictured at
// https://www.gettysburgdaily.com/940/ . Dimensions and finishes inferred.
export const depot={x:14.6,z:-115,w:11.6,d:8.4,side:'west',stories:2,station:true}
const posts=Array.from({length:8},(_,i)=>5+i*4)
const pallets=[7,11,15,23]
export function depotObstacles(){
  const obstacles=[]
  for(const u of posts)for(const side of [-1,1])
    obstacles.push({x:depot.x+u,z:depot.z+side*1.72,w:.17,d:.17})
  for(const u of pallets)obstacles.push({x:depot.x+u,z:depot.z+1.09,w:2.17,d:.75})
  obstacles.push({x:depot.x+7,z:depot.z-1.12,w:2.28,d:.69})
  return obstacles
}
// Walk over the raised platform, easing the eye height across the steps.
export function platformLift(x,z){
  const u=x-depot.x,v=z-depot.z
  return .22*T.MathUtils.smoothstep(u,3.92,4.56)*(1-T.MathUtils.smoothstep(u,33.18,34.08))*
    (1-T.MathUtils.smoothstep(Math.abs(v),1.75,2.21))
}
const main=-132
const siding=x=>-118-14*T.MathUtils.smoothstep(x,53,151)
export function railYard(x,z){
  return Math.abs(z-main)<4.5 ||
    x>17 && x<153 && Math.abs(z-siding(x))<4 ||
    x>17 && x<56 && Math.abs(z-depot.z)<5
}

function tracks(part,height){
  // Separate passenger siding east of the building. Each segment follows
  // the local grade, including where the two runs converge.
  for(const [start,end,center] of [[-210,230,()=>main],[20,151,siding]]){
    for(let x=start;x<end;x+=.8){
      const z=center(x)
      if(center===siding && z<main+2.45)continue
      const turn=-Math.atan2(center(x+.4)-center(x-.4),.8)
      const pitch=Math.atan2(height(x,z-1.23)-height(x,z+1.23),2.46)
      const rot=new T.Euler(pitch,turn,0,'YXZ').reorder('XYZ')
      part('planks',0x74533b,x,height(x,z)+.039,z,.203,.114,2.46,rot.x,rot.y,rot.z)
    }
    for(const side of [-1,1]){
      for(let x=start;x<end;x+=2){
        const next=Math.min(x+2,end),dx=next-x
        const a=center(x)+.723*side,b=center(next)+.723*side
        const y=height(x,a),dy=height(next,b)-y
        const tilt=Math.atan2(dy,Math.hypot(dx,b-a)),yaw=-Math.atan2(b-a,dx)
        const length=Math.hypot(dx,b-a,dy)
        for(const [h,w,t,color] of [[.14,.058,.105,0x523e30],[.207,.081,.038,0x837769]]){
          part('block',color,x+dx/2,y+dy/2+h,(a+b)/2,length+.009,w,t,0,yaw,tilt)
        }
      }
    }
  }
}

export function buildDepot(part,height){
  tracks(part,height)
  const {x,z,w,d}=depot
  const base=height(x,z)+.34,edge=d/2
  const stone=0x968573,paint=0xe8d7b6,trim=0x68513a,iron=0x393732,roof=0x62574b
  function box(key,color,u,h,v,a,b,c,rx=0,ry=0,rz=0){
    part(key,color,x+u,base+h,z+v,a,b,c,rx,ry,rz)
  }
  box('block',stone,0,-.49,0,d,1,w)
  box('brick',0xffd4ad,0,4.34,0,d,8.68,w)
  // Work along each face so windows, cornice blocks and brackets share
  // one frame. The west entrance faces Carlisle Street.
  function facade(angle,span,depth,bays){
    const c=Math.cos(angle),s=Math.sin(angle)
    function piece(key,color,u,y,r,a,b,t,roll=0){
      const v=r+depth/2
      box(key,color,u*c+v*s,y,-u*s+v*c,a,b,t,0,angle,roll)
    }
    for(const y of [.16,4.16,8.29,8.59])
      piece('block',y===.16?stone:paint,0,y,.08,span+.32,.17,.24)
    const count=Math.ceil(span/.58)
    for(let j=0;j<count;j++){
      const a=span*((j+.5)/count-.5)
      piece('planks',trim,a,8.14,.197,.108,.46,.42)
      piece('block',trim,a,7.94,.115,.13,.29,.21)
    }
    for(const a of [-1,1]){
      piece('block',paint,a*(span/2-.24),4.25,.051,.47,8.4,.165)
      piece('block',trim,a*(span/2-.24),7.79,.104,.55,.12,.22)
    }
    for(const u of bays){
      const door=angle===-Math.PI/2?Math.abs(u)>3:angle===Math.PI/2 && u===0
      for(const level of [0,1]){
        const entrance=door && !level
        const y=level?5.84:entrance?1.52:1.86
        const h=level?1.94:entrance?3.04:2.38
        piece('planks',trim,u,y,.067,1.38,h+.18,.14)
        piece(entrance?'planks':'pane',entrance?0x71513d:0x35454a,u,y,.149,1.13,h,.05)
        if(entrance){
          for(const a of [-1,1])for(const b of [.72,1.91])
            piece('block',0x573d30,u+.26*a,b,.181,.425,.94,.036)
          piece('pane',0x404a47,u,2.793,.19,1.09,.38,.035)
          piece('oval',0xbd9152,u+.42,1.15,.241,.088,.088,.095)
          for(let j=0;j<2;j++)piece('block',stone,u,-.075-.155*j,.31+.29*j,1.69,.16,.57)
        }else{
          piece('block',paint,u,y,.194,.054,h,.043)
          for(const b of [-.25,0,.25])piece('block',paint,u,y+h*b,.198,1.155,.048,.046)
          piece('block',stone,u,y-h/2-.07,.147,1.5,.136,.305)
        }
        if(!level){
          piece('planks',trim,u,3.21,.154,1.61,.21,.29)
          continue
        }
        // Radial brick arch, keystone and divided semicircular transom.
        for(let j=0;j<21;j++){
          const a=(j+.5)*Math.PI/21
          piece('block',j===10?paint:trim,u+.643*Math.cos(a),6.81+.643*Math.sin(a),.102,
            j===10?.31:.183,.111,.164,a)
          const offset=(j-10)*.053,high=Math.sqrt(.56**2-offset**2)
          piece('block',j===10?paint:0x34403c,u+offset,6.804+high/2,.132,.054,high,.068)
        }
      }
    }
  }
  facade(-Math.PI/2,w,d,[-3.97,-1.04,1.04,3.97])
  facade(Math.PI/2,w,d,[-4,0,4])
  for(const a of [0,Math.PI])facade(a,d,w,[-1.95,1.95])
  // Shallow roof and open bell tower.
  box('brickGable',paint,0,9.34,0,d,1.32,w)
  for(const sign of [-1,1]){
    box('slate',roof,0,9.31,sign*3.12,d+1.08,.148,6.46,sign*.224)
    box('brick',0xad6f52,1.89,9.58,sign*3.61,.62,2.21,.61)
    box('block',stone,1.89,10.71,sign*3.61,.76,.16,.75)
  }
  box('block',paint,0,9.87,0,2.65,.73,2.65)
  box('block',trim,0,10.25,0,2.82,.142,2.82)
  for(const i of [-1,1])for(const j of [-1,1]){
    box('planks',paint,i*1.07,11.25,j*1.07,.23,2.06,.23)
    box('block',trim,i*1.07,12.13,j*1.07,.34,.2,.34)
  }
  box('oval',iron,0,11.54,0,.8,.94,.8)
  box('pole',iron,0,11.2,0,1,.13,1)
  box('block',trim,0,12.3,0,2.98,.18,2.98)
  for(let i=0;i<6;i++)box('slate',roof,0,12.44+.082*i,0,3.16-i*.51,.096,3.16-i*.51)
  box('oval',0xbf9d55,0,13,0,.22,.23,.22)
  // Timber passenger canopy with open ends, posts and cross-bracing.
  for(const u of posts){
    const delta=height(x+u,z)-base
    for(const sign of [-1,1]){
      box('planks',trim,u,(4.03+delta)/2,sign*1.72,.164,4.03-delta,.164)
      box('planks',trim,u,3.52,sign*1.17,.136,.125,1.54,sign*.785)
    }
    box('planks',trim,u,4,0,.19,.215,3.94)
  }
  for(const side of [-1,1]){
    box('slate',roof,19,4.39,side*1.09,29.56,.113,2.38,side*.362)
    box('planks',trim,19,3.97,side*1.94,29.55,.25,.14)
  }
  for(const u of posts){
    box('planks',trim,u,4.38,0,.13,.73,.13)
    for(const side of [-1,1])
      box('planks',trim,u,4.305,side*.94,.136,.158,2.07,side*.362)
  }
  const deck=u=>height(x+u,z)-base+.22
  for(let i=0;i<72;i++){
    const u=4.47+i*.407
    const tilt=Math.atan2(deck(u+.2)-deck(u-.2),.4)
    box('planks',i%3?0x8a7153:0x786149,u,deck(u)-.05,0,.401,.1,3.95,0,0,tilt)
    for(const side of [-1,1])box('planks',trim,u,deck(u)-.21,side*1.86,.41,.267,.14,0,0,tilt)
  }
  // Illustrative canvas litters, folded blankets and supply cases.
  // Keep the middle of the platform open to the visitor.
  for(const [i,u] of pallets.entries()){
    const v=1.09,y=deck(u)
    for(const side of [-1,1]){
      box('pole',0x8d6442,u,y+.265,v+side*.333,.051,2.18,.051,0,0,Math.PI/2)
      for(const end of [-1,1])
        box('planks',trim,u+end*.707,y+.13,v+side*.312,.063,.31,.06)
      box('planks',trim,u+side*.707,y+.192,v,.069,.081,.69)
    }
    box('pack',0xbfb099,u,y+.269,v,1.77,.078,.664)
    box('pack',0xe2d7be,u-.66,y+.363,v,.337,.167,.537)
    if(i!==1){
      const cloth=[0x716354,0xa99880,0x625e58,0x887359][i]
      for(let j=0;j<3;j++)box('pack',cloth,u+.5,y+.35+.079*j,v,.528,.105,.6,0,.04*j)
    }
  }
  for(const u of [6.36,7.47]){
    const y=deck(u)
    box('planks',0xa67d52,u,y+.247,-1.12,.886,.51,.61)
    for(const sign of [-1,1])box('block',iron,u+.309*sign,y+.249,-1.12,.042,.524,.633)
    for(let j=0;j<3;j++)box('pack',0xd6c6a7,u,y+.558+.091*j,-1.12,.638,.107,.518,0,-j*.06)
  }
}
