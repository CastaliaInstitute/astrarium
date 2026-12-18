// Historic American Buildings Survey PA-341, sheets 3–5. Local X points east,
// Z south. Work in feet from the centre of the first floor, then convert to m.
export const leister={
  lat:39.814438,lon:-77.232103,name:'Lydia Leister House',
  story:'Lydia Leister and her family left home on July 1. For the next two days, George Meade used their two-room farmhouse as Union headquarters. The kitchen and bedroom together occupied less than 390 square feet.'
}
export function buildLeister(part,height){
  const ft=.3048, width=24+10/12, depth=15+7/12, porch=5.75
  const half=width/2,side=depth/2,front=side+porch
  const level=height(0,0)+.56
  const paint=0xe8e4d5,trim=0xf8f2df,glass=0x3b4b4c,iron=0x443d33
  function box(color,x,y,z,w,h,d,rx=0,ry=0,rz=0,shape='block'){
    part(shape,color,x*ft,level+y*ft,z*ft,w*ft,h*ft,d*ft,rx,ry,rz)
  }
  const ground=(x,z)=>(height(x*ft,z*ft)-level)/ft
  function fieldstone(x,z,w,d,top){
    const bottom=ground(x,z)-.7
    box(0x837e73,x,(top+bottom)/2,z,w,top-bottom,d)
    for(let j=0;j<3;j++) for(let i=0;i<Math.floor(w/1.22);i++){
      const a=x-w/2+.65+i*1.22+(j%2)*.23
      box(j%2?0xaba596:0xb6b1a8,a,top-.32-j*.68,z+d/2,1.58,.87,.48,.17*i,.06*j,.08*Math.sin(i),'stone')
    }
  }
  fieldstone(0,0,width-.2,depth-.2,.04)
  const eave=10.29
  box(0xa6a194,0,eave/2,0,width-.15,eave,depth-.15)
  // Horizontal overlapping boards and gable ends.
  for(let row=0;row<23;row++){
    const y=(row+.5)*eave/23
    for(const sign of [-1,1]){
      box(row%5?paint:0xd8d5c9,0,y,sign*side,width,.473,.087,-sign*.089,0,0,'clapboard')
      box(paint,sign*half,y,0,.087,.473,depth,0,0,sign*.089,'clapboard')
    }
  }
  for(const sign of [-1,1]){
    for(let row=0;row<11;row++){
      const span=depth*(1-row/11)
      box(paint,sign*half,eave+.22+row*.43,0,.107,.459,span,0,0,sign*.084)
    }
    for(const corner of [-1,1]) box(trim,sign*half,5.15,corner*side,.31,10.3,.31)
  }
  function sash(x,y,z,w,h,angle,rows){
    const c=Math.cos(angle),s=Math.sin(angle)
    function piece(color,u,v,r,a,b,d,shape){
      box(color,x+c*u+s*r,y+v,z-s*u+c*r,a,b,d,0,angle,0,shape)
    }
    piece(trim,0,0,.093,w+.38,h+.34,.17)
    piece(iron,0,0,.19,w+.055,h+.06,.056)
    piece(glass,0,0,.22,w,h,.031,'pane')
    for(let j=1;j<rows;j++) piece(trim,0,h*(j/rows-.5),.252,w,.05,.045)
    for(let i=1;i<3;i++) piece(trim,w*(i/3-.5),0,.25,.043,h,.046)
    piece(trim,0,-h*.5-.18,.18,w+.58,.14,.49)
    piece(trim,0,h*.5+.19,.14,w+.55,.12,.28)
  }
  for(const sign of [-1,1]){
    sash(sign*6.87,4.35,-side,2.38,3.75,Math.PI,4)
    sash(sign*5.55,4.35,side,2.38,3.75,0,4)
  }
  sash(half,4.35,-2.53,2.25,3.75,Math.PI/2,4)
  sash(half,11.35,0,2.25,3.75,Math.PI/2,4)
  sash(-half,11.6,1.2,1.62,1.87,-Math.PI/2,2)
  // Offset kitchen entrance, overhanging porch and enclosed west bay.
  const door=-2.45
  box(iron,door,3.16,side+.14,3.09,6.58,.19)
  for(let j=0;j<5;j++) box(paint,door-1.15+j*.575,3.16,side+.27,.556,6.39,.109)
  for(const sign of [-1,1]) box(trim,door+sign*1.58,3.17,side+.146,.22,6.64,.36)
  box(trim,door,6.55,side+.15,3.38,.24,.36)
  box(iron,door+1.02,2.95,side+.4,.19,.18,.22,0,0,0,'oval')
  for(let j=0;j<10;j++) box(0xb2a99a,0,-.55,side+.288+j*.575,width,.26,.557)
  box(0x877e6c,0,-.72,front,width,.45,.21)
  for(const x of [-11.99,-4.22,-.74,5.56,12]){
    box(trim,x,3.12,front-.29,.31,7.33,.31)
    box(trim,x,6.62,front-.29,.46,.32,.46)
    box(trim,x,-.16,front-.29,.41,.66,.41)
  }
  for(const x of [-8.3,5.7]) for(const h of [.03,1.8])
    box(paint,x,h,front-.28,x<0?7.68:12.82,.18,.19)
  for(const x of [-11.93,11.93,-4,5.52]) fieldstone(x,front-.34,.83,.85,-.74)
  for(let k=0;k<3;k++){
    const z=front+.5+k*.93,top=-.59-k*.46
    const bottom=Math.min(ground(door,z)-.28,top-.21)
    box(0x9e9685,door,(top+bottom)/2,z,3.68,top-bottom,1.01)
  }
  box(paint,-half,2.99,side+2.875,.18,7.28,5.75)
  sash(-half,3.59,side+2.97,2.36,1.76,-Math.PI/2,2)
  // Roof pitch 7½ in 12. Additional narrow courses cast shingle shadows.
  const pitch=Math.atan(7.5/12)
  // Keep the surveyed roof outline. Stagger joints across alternate
  // courses and vary the board finish without changing the pitch.
  let grainSeed=341
  function course(row,span,y,z,length,angle){
    const n=42,step=span/n,start=-span/2
    for(let j=0;j<n+(row%2);j++){
      const offset=j-.5*(row%2)
      const left=Math.max(0,offset),right=Math.min(n,offset+1)
      grainSeed=(Math.imul(grainSeed,1664525)+1013904223)>>>0
      const tone=[0x937659,0x987b60,0xa3866b,0x8d7058,0xa38364][Math.floor(5*grainSeed/4294967296)]
      box(tone,start+(left+right)*step/2,y,z,(right-left)*step-.009,.068,
        length+.014*Math.sin(37*j+13*row),angle,0,0,'shingle')
    }
  }
  for(const sign of [-1,1]){
    box(0xb39a80,0,12.53,sign*4.2,width+1.04,.21,9.95,sign*pitch,0,0,'slate')
    for(let i=0;i<21;i++){
      const offset=(i+.5)*9.95/21-4.975
      course(i,width+1.04,12.68-offset*Math.sin(pitch),sign*(4.2+offset*Math.cos(pitch)),
        .51,sign*(pitch+.085))
    }
    box(trim,0,9.8,sign*8.39,width+.97,.29,.18)
    for(const end of [-1,1]) box(trim,end*(half+.5),12.46,sign*4.18,.14,.35,9.93,sign*pitch)
  }
  box(0x645443,0,15.18,0,width+1.13,.23,.48)
  box(0xbca590,0,7.95,10.94,width+.73,.21,6.91,.344,0,0,'slate')
  for(let i=0;i<15;i++){
    const offset=(i-7)*6.91/15
    course(i,width+.73,8.09-offset*Math.sin(.344),10.94+offset*Math.cos(.344),.494,.426)
  }
  box(trim,0,6.73,14.15,width+.76,.32,.19)
  for(let i=-11;i<=11;i+=2) box(paint,i,7.74,10.92,.16,.21,6.77,.344)
  box(0xf2d6be,-11.4,14,.59,1.75,5.75,2.17,0,0,0,'brick')
  box(0xffebd4,-11.4,16.79,.59,2.17,.46,2.5,0,0,0,'brick')
  box(0x61594f,-11.4,17.04,.59,1.55,.1,1.87)
  const wellX=-8.05,wellZ=front+9.25
  // Picket pattern and gate drawn on sheet 3. Extents are illustrative.
  for(let i=-40;i<=40;i++){
    const x=i*.68,z=front+10.2,y=ground(x,z)
    if(Math.abs(x-door)<2.27 || Math.abs(x-wellX)<2.35) continue
    box(paint,x,y+1.955,z,.305,4,.107,0,0,0,i%3?'paling':'roundPaling')
  }
  for(const sign of [-1,1]){
    const x=sign<0?-18.97:13.5
    const w=sign<0?16.7:27
    for(const h of [.7,2.7]){
      const a=ground(x-w/2,front+10.2),b=ground(x+w/2,front+10.2)
      box(paint,x,(a+b)/2+h,front+10.1,w,.265,.15,0,0,Math.atan2(b-a,w))
    }
  }
  // Inside elevation on PA-341 sheet 3. The rectangular frame and
  // diagonal brace sit on the yard side of the gate.
  const gateZ=front+10.2,gateBase=ground(door,gateZ)
  for(const sign of [-1,1]){
    const x=door+sign*2.12
    box(trim,x,gateBase+1.85,gateZ-.13,.38,4.14,.39)
    box(trim,x,gateBase+4.03,gateZ-.13,.45,.21,.46)
    box(paint,door+sign*1.72,gateBase+1.84,gateZ-.18,.225,2.85,.16)
  }
  for(const y of [.59,3.12]){
    box(paint,door,gateBase+y,gateZ-.18,3.68,.23,.16)
    box(iron,door+1.51,gateBase+y,gateZ-.3,1.03,.101,.049)
  }
  box(paint,door,gateBase+1.85,gateZ-.17,4.06,.23,.15,0,0,-.61)
  for(let j=-3;j<=3;j++){
    box(paint,door+j*.545,gateBase+2.07,gateZ,.292,3.76,.107,0,0,0,'paling')
  }
  box(iron,door-1.92,gateBase+2.83,gateZ+.08,.54,.093,.07)
  // Survey sheet 1 provides the layout of the garden. Its plantings, the
  // appearance of the well and the tree crowns are interpretive.
  const base=ground(wellX,wellZ)
  box(0x191e19,wellX,base+.33,wellZ,3.5,.28,3.5,0,0,0,'pole')
  for(let j=0;j<4;j++) for(let k=0;k<13;k++){
    const angle=(k+j*.5)*2*Math.PI/13
    box(k%2?0xc9b59d:0xa59c92,wellX+1.66*Math.sin(angle),base+j*.54+.24,
      wellZ+1.66*Math.cos(angle),1.16,.78,.81,0,angle,0,'stone')
  }
  for(const sign of [-1,1]){
    box(0xd8b88f,wellX+sign*1.96,base+2.13,wellZ,.34,4.8,.34,0,0,0,'planks')
  }
  box(0xc29d79,wellX,base+4.13,wellZ,.39,4.9,.39,0,0,Math.PI/2,'bark')
  box(0x977451,wellX,base+2.4,wellZ,.061,3.65,.061,0,0,0,'pole')
  // Boundary rails step with the ground. Leave an opening into the yard.
  function fence(x,z,count,angle){
    const dx=6.4*Math.cos(angle),dz=-6.4*Math.sin(angle)
    for(let j=0;j<=count;j++){
      const a=x+j*dx,b=z+j*dz,h=ground(a,b)
      box(0xd0ba94,a,h+1.93,b,.42,4.24,.42,0,0,0,'bark')
      if(j===count) break
      const next=ground(a+dx,b+dz)
      for(const rise of [1.04,2.16,3.28]){
        box(0xe2c7a6,a+dx/2,(h+next)/2+rise,b+dz/2,6.48,.26,.24,
          0,angle,Math.atan2(next-h,6.4),'planks')
      }
    }
  }
  fence(-2,front+10.2+1.85,6,-Math.PI/2)
  fence(-2,front+10.2+40.25,8,0)
  fence(49.2,front+10.2+40.25,11,Math.PI/2)
  for(let j=0;j<8;j++) for(let k=0;k<24;k++){
    const a=4.7+j*5.2+.22*Math.sin(k),b=29+k*1.32
    const h=ground(a,b)
    box(0x69523a,a,h-.18,b,3.5,.53,1.9,0,0,0,'leaf')
    const span=.81+.23*Math.sin(j*5+k)
    for(let i=0;i<4;i++){
      const angle=i*1.57+j*.56
      box(i%2?0x718442:0x546533,a+.35*Math.sin(angle),h+.47,b+.35*Math.cos(angle),
        span,.27,1.18,-.63,angle,0,'oval')
    }
  }
  // East boundary on the lot plan. The exact courses and stones are inferred.
  for(let row=0;row<4;row++){
    for(let j=0;j<108;j++){
      const z=17+j*1.54+(row%2)*.76
      const x=55+.044*z+.14*Math.sin(j*21+row)
      box(j%3?0xb8ada1:0x988e82,x,ground(x,z)+.29+row*.63,z,
        2.24-row*.19,.92+.08*Math.sin(j),2.17,.08*Math.sin(j*17),.16*Math.sin(j),.13*row,'stone')
    }
  }
}

// Relative roof centres on the NAIP image are about 26.4 pixels west and
// 2.9 south. The later PA-341 lot plan gives an independent scale check.
// The barn's eave heights, openings, timbers and finish are interpretations.
export const barn={x:-58.85,z:8.38,width:6.7,length:11.45}
export function buildBarn(part,height){
  const {x,z,width,length}=barn
  const level=height(x,z)+.25
  const half=width/2,north=-length/2,south=length/2,end=2.12
  const eave=4.22,pitch=.62,ridge=eave+half*pitch
  function piece(shape,color,a,b,c,w,h,d,rx=0,ry=0,rz=0){
    part(shape,color,x+a,level+b,z+c,w,h,d,rx,ry,rz)
  }
  const board=(...args)=>piece('planks',...args)
  const wood=[0xffedcd,0xe4cdad,0xfce0bd,0xd3bfa7,0xedd8b5]
  const tone=i=>wood[Math.abs(i*7)%wood.length]
  const ground=(a,c)=>height(x+a,z+c)-level
  function masonry(a,c,w,d){
    const low=ground(a,c)-.29
    piece('block',0x675d50,a,low/2,c,w,-low,d)
    for(let k=0;k<2;k++){
      piece('stone',k?0xad9e87:0x8b8479,a,-.106-.19*k,c,w*1.22,.31,d*1.25,.11,.08,.06)
    }
  }
  for(const sign of [-1,1]){
    for(let j=0;j<22;j++) masonry(sign*(half-.17),north+(j+.5)*length/22,.35,length/22)
    for(let j=0;j<12;j++) masonry(-half+(j+.5)*width/12,sign*(south-.15),width/12,.33)
  }
  board(0x9f8766,0,-.015,0,width,.13,length)
  // Northern stable, exposed logs recessed under the projecting loft.
  const inset=half-.95,division=-1.54
  for(let j=0;j<18;j++){
    const y=.125+j*.218
    const a=j<11?inset:half-.1
    if(j<10) piece('block',0xab9473,a-.04,y,(north+division)/2,.13,.23,division-north)
    piece('bark',tone(j),a,y,(north+division)/2,.232,division-north+.16,.22,Math.PI/2)
  }
  for(const c of [north+.13,division]){
    board(0xc69e76,half-.12,1.17,c,.21,2.34,.21)
    board(0x987450,half-.57,2.25,c,1.4,.18,.18)
  }
  board(0xb69469,half-.08,2.33,(north+division)/2,.21,.27,division-north+.34)
  board(0x6a573f,half-.5,2.34,(north+division)/2,1,.15,division-north)
  // The long west side and both gables have vertical boards with battens.
  for(let j=0;j<27;j++){
    const c=north+(j+.5)*(end-north)/27
    board(tone(j),-half,eave/2,c,.092,eave,(end-north)/27+.009)
    board(0xc39d74,-half-.057,eave/2,c-.14,.047,eave,.047)
  }
  for(const c of [north,end]){
    const side=c===north?-1:1
    for(let j=0;j<24;j++){
      const a=(j-11.5)*width/24,h=ridge-Math.abs(a)*pitch
      board(tone(j),a,h/2,c,width/24+.008,h,.095)
      board(0xbe9d79,a-.13,h/2,c+side*.06,.045,h,.052)
    }
    board(0xd4bb8a,0,eave-.11,c+side*.08,width,.16,.13)
  }
  for(const c of [.29,(south+end)/2]){
    const lip=ground(half+1.4,c)
    const rise=.045-lip
    board(0xb09a7a,half+.72,.045-rise/2,c,Math.hypot(1.5,rise),.085,3.19,
      0,0,-Math.atan2(rise,1.5))
    for(let k=0;k<9;k++){
      const u=(k+.5)/9
      board(0xc9b28e,half+1.46*u,.098-rise*u,c,.048,.039,3.2,0,0,-Math.atan2(rise,1.5))
    }
  }
  // Wood roof courses and verge boards follow the same ridge.
  for(const side of [-1,1]){
    const angle=-side*Math.atan(pitch)
    const run=half+.32,span=run/Math.cos(angle)
    piece('slate',0xb59572,side*run/2,ridge-run*pitch/2,(north+end)/2,span,.14,end-north+.62,0,0,angle)
    for(const c of [north-.32,end+.32])
      board(0xb99871,side*run/2,ridge-run*pitch/2-.06,c,span,.21,.09,0,0,angle)
    for(let i=1;i<16;i++){
      const u=i*run/16
      board(0x9b8064,side*u,ridge-u*pitch+.082,(north+end)/2,.052,.03,end-north+.57,0,0,angle)
    }
  }
  board(0xc6a577,0,ridge+.064,(north+end)/2,.24,.17,end-north+.79)
  function doors(a,c,w,h){
    board(0x44362d,a-.065,h/2,c,.11,h,w)
    for(let j=0;j<14;j++)
      board(tone(j+2),a,h/2,c+(j-6.5)*w/14,.08,h-.04,w/14-.009)
    for(const side of [-1,1]){
      const center=c+side*w/4
      for(const b of [.32,h-.32]){
        board(0xc7a679,a+.061,b,center,.059,.145,w/2-.06)
        piece('block',0x322c26,a+.104,b,c+side*(w/2-.31),.036,.061,.62)
      }
      const dz=w/2-.23,dy=h-.72
      board(0xba9466,a+.055,h/2,center,.055,Math.hypot(dy,dz),.145,-side*Math.atan2(dz,dy))
      board(0xc1a27b,a+.08,h/2,c+side*w/2,.16,h,.15)
    }
    board(0xd8b58b,a+.06,h,c,.21,.19,w+.35)
  }
  doors(half, .29,end-division,3.48)
  board(0xac916a,half,3.86,.29,.15,.73,end-division)
  // The 1863 photograph discussed in the NPS report shows a lean-to.
  const run=south-end,fall=.33,top=3.57
  for(let j=0;j<13;j++){
    const u=(j+.5)*run/13,h=top-u*fall
    board(tone(j),-half,h/2,end+u,.09,h,run/13+.01)
  }
  for(let j=0;j<24;j++)
    board(tone(j),width*(j-11.5)/24,(top-run*fall)/2,south,width/24+.01,top-run*fall,.09)
  doors(half,(end+south)/2,run-.14,top-run*fall-.055)
  piece('slate',0xb09a7a,0,top-(run+.32)*fall/2,end+(run+.32)/2,width+.63,.16,
    (run+.38)*Math.hypot(1,fall),Math.atan(fall))
  board(0xc49e74,0,top-(run+.32)*fall-.05,south+.32,width+.7,.2,.14)
  for(const side of [-1,1])
    board(0xb89567,side*(half+.29),top-(run+.32)*fall/2-.08,end+(run+.32)/2,.14,.16,
      (run+.36)*Math.hypot(1,fall),Math.atan(fall))
}
