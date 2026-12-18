// Approximate location of the Warren monument. Local X points east, Z south.
// Outcrops and figures are illustrative, not a survey of individual rocks.
export const summit={name:'Little Round Top',lat:39.792528,lon:-77.236694}
export const outcrops=[
  [-3,-3.4,4.6,2.9,3.8],[-4.1,1.2,3.7,1.8,2.8],[-3,7,5,3.4,4],
  [3,-7,3.2,2,3],[6,6,4.1,2.6,4],[-9,-10,6,4,4],[-12,5,6,3,4]
]
// Reserve space for boots and equipment along each entire stride path.
// Test the nearest point on the segment in the obstacle's scaled frame.
function clear(x,z,dx,dz,rocks){
  return rocks.every(([a,b,w,d])=>{
    const u=(a-x)/w,v=(b-z)/d,s=dx/w,t=dz/d
    const k=Math.max(0,Math.min(1,(u*s+v*t)/(s*s+t*t)))
    return (u-k*s)**2+(v-k*t)**2>1
  })
}

const westernGroups=[[-25,3],[-31,14],[-29,-4],[-42,5],[-44,21],[-33,30]]
const easternGroups=[[0,-19],[-11,-22],[11,-22],[1,-31],[-10,-34],[12,-35]]
export function ascentRoutes(rocks,eastern=false){
  const paths=[],lanes=[]
  // The woodland obstacle list uses the pedestrian clearance. Leave
  // another 25 mm for the coat as the upper body leans into the hill.
  const routeBounds=eastern?rocks.map(([x,z,w,d])=>[x,z,w+.025,d+.025]):rocks
  // The Culp’s Hill frame has local +Z pointing west, up the slope.
  // These illustrative starts stop short of the crest at both sites.
  for(const [x,z] of eastern?easternGroups:westernGroups){
    for(let i=0;i<6;i++){
      for(let attempt=0;attempt<96;attempt++){
        const n=attempt+71*i+13*z
        const depth=2.7*Math.sin(n*5.391),across=2.04*(i-2.5)+.89*Math.cos(n*1.37)
        const a=x+(eastern?across:depth),b=z+(eastern?depth:across)
        const yaw=eastern?.37*Math.sin(n*3.79):1.87+.19*Math.sin(n*3.79)
        const steps=19+Math.round(3*Math.cos(n*7.22)),length=.36+.025*Math.sin(n*2.97)
        const dx=steps*length*Math.sin(yaw),dz=steps*length*Math.cos(yaw)
        if(!clear(a,b,dx,dz,routeBounds))continue
        // Check the full corridor, even when a neighbor is still waiting
        // to move. A 20 cm sample interval leaves a metre of separation.
        if(!clear(a,b,dx,dz,lanes))continue
        const samples=Math.ceil(steps*length/.2)
        for(let k=0;k<=samples;k++)lanes.push([a+k*dx/samples,b+k*dz/samples,1.1,1.1])
        // Reserve the available side clearance for weight transfer.
        // Convert the normalized gap back using the smaller ellipse axis
        // to bound travel in either direction without changing the route.
        const nearby=[]
        for(const [rx,rz,w,d] of rocks){
          const u=(rx-a)/w,v=(rz-b)/d,s=dx/w,t=dz/d
          const k=Math.max(0,Math.min(1,(u*s+v*t)/(s*s+t*t)))
          const gap=(Math.hypot(u-k*s,v-k*t)-1)*Math.min(w,d)
          if(gap<.12)nearby.push({u,v,s:s/(steps*length),t:t/(steps*length),radius:Math.min(w,d)})
        }
        function swayLimit(distance){
          let room=.12
          for(const {u,v,s,t,radius} of nearby)
            room=Math.min(room,(Math.hypot(u-s*distance,v-t*distance)-1)*radius)
          const f=Math.max(0,(room-.021)/.099)
          return .04*f*f*(3-2*f)
        }
        paths.push({x:a,z:b,dx,dz,yaw,steps,length,swayLimit,delay:.48+.46*Math.sin(n*8.3)})
        break
      }
    }
  }
  return paths
}

// Rock positions also drive the local soil mask. Keep this stream separate
// from new plants so changing their density never reroutes the climbers.
export function summitBed(part,height,grass){
  let seed=18630702
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  const colors=[0x928b7c,0x87837b,0xa39d8f,0x787467,0x958f85]
  const rocks=[]
  function rock(x,z,w,h,d){
    if(w>.25)rocks.push([x,z,.62*w+.52,.62*d+.52])
    const large=w>=1.9 && Math.hypot(x,z)<45
    part((large?'fieldstoneLarge':'fieldstone')+Math.floor(rand()*5),colors[Math.floor(rand()*5)],
      x,height(x,z)+.055*h,z,w,h,d,.26*rand()-.13,.56*rand()-.28,.32*rand()-.06)
  }
  for(const block of outcrops)rock(...block)
  for(let i=0;i<180;i++){
    const x=-6-80*rand()**2,z=110*(rand()-.5),w=.5+rand()*3
    rock(x,z,w,w*.81,w*.94)
    for(let j=0;j<6;j++){
      const s=w*(.09+.34*rand())
      rock(x-w*rand(),z+w*(rand()-.5),s,s*.9,s*1.24)
    }
  }
  for(let i=0;i<4600;i++){
    const x=12-39*rand(),z=32*(rand()-.5)
    const h=.08+.24*rand()*(.6+.4*Math.sin(x*1.2+z))
    const turn=rand()*6
    if(grass)grass(x,z,.48,h,turn)
    if(i%8===0)rock(x,z,.21,.12,.16)
  }
  return {rocks,rand,colors}
}

export function hillsidePlants(cover,rooted){
  // Tufts follow the same bare-earth and boulder mask as the ground.
  // Scatter in loose ribbons across the grade, with shorter dry fringes.
  // A separate stream keeps the routes, stonework and figures unchanged.
  let seed=782301
  const grain=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  const sage=[0x808642,0x707634,0x96974d],hay=[0xc0a257,0xb6a562,0xa8954b]
  for(let i=0;i<1900;i++){
    const cx=13-94*grain(),cz=80*(grain()-.5)
    const fade=Math.min(1,(cx+81)/12,(40-Math.abs(cz))/9,(13-cx)/7)
    if(grain()>fade)continue
    const tilt=grain()*1.4-.7,scale=.65+grain()*.75
    const n=4+Math.floor(8*grain())
    for(let j=0;j<n;j++){
      const d=(grain()-.5)*3.4
      const x=cx+d*tilt+(grain()-.5)*1.15,z=cz+d
      const growth=cover(x,z)
      if(growth<.24 || grain()>1.42*growth)continue
      const leaf=j===0 && growth>.59 && grain()<.56
      const palette=growth>.43+.23*grain()?sage:hay
      const color=leaf?0x697634:palette[Math.floor(3*grain())]
      const h=scale*(.11+.24*growth)*(.57+.79*grain())
      rooted(leaf?'woodHerb':'woodGrass',color,x,z,.12+.21*grain(),h,grain()*6.28,.012)
    }
  }
}

export function westernSlope(part,height,person,day,moment,climb,cover=()=>.65,defend){
  let seed=57611
  const grain=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  const straw=[0xaa984f,0xc2ad69,0xa89c56],green=[0x79863c,0x859342,0x657537]
  function rooted(kind,color,x,z,width,h,turn,sink){
    const c=Math.cos(turn)*width*.45,s=Math.sin(turn)*width*.45
    const rise=(height(x+c,z-s)-height(x-c,z+s))/(width*.9)
    const fall=(height(x+s,z+c)-height(x-s,z-c))/(width*.9)
    part(kind,color,x,height(x,z)-sink,z,width,h,width,
      -Math.atan(fall),turn,Math.atan(rise/Math.hypot(1,fall)),'YXZ')
  }
  function grass(x,z,width,h,turn){
    const growth=cover(x,z)
    if(grain()>growth*1.53)return
    // Rotate a turf clump into the local tangent plane. YXZ keeps the
    // random yaw independent of the two slopes in the clump's frame.
    const color=(growth>.46+grain()*.27?green:straw)[Math.floor(3*grain())]
    rooted('blade',color,x,z,width,h*(.48+.86*growth),turn,.018)
  }
  const {rocks,rand,colors}=summitBed(part,height,grass)
  // Broken groups on the west slope taper away from the crest.
  for(let i=0;i<560;i++){
    const a=grain()*Math.PI*2,r=Math.sqrt(grain())
    const cx=-17+42*r*Math.cos(a),cz=35*r*Math.sin(a)
    const growth=cover(cx,cz)
    if(growth<.32)continue
    const count=9+grain()*13
    for(let k=0;k<count;k++){
      const b=grain()*Math.PI*2,d=grain()*2.2
      const x=cx+d*Math.cos(b),z=cz+d*Math.sin(b)
      grass(x,z,.38+.36*grain(),.12+grain()*.26,grain()*6.28)
      if(k===0 && growth>.58){
        const h=.31+.23*grain()
        part('culm',0xc7b77b,x,height(x,z)-.022,z,.32,h,.32,0,b)
      }
    }
  }
  hillsidePlants(cover,rooted)
  if(day===1 || moment?.id==='morning')return
  if(day===3){
    for(let i=-45;i<=45;i++){
      const z=i*.40
      for(let row=0;row<4;row++){
        const x=-1.31+.24*Math.sin(z)+.16*rand()
        part('fieldstone'+Math.floor(rand()*5),colors[Math.floor(rand()*5)],
          x,height(x,z)+.08+.19*row,z+.17*(row%2),.77-row*.09,.32,.54,rand()*.31,rand()*.4)
      }
    }
  }
  // Stagger small groups behind the outcrops. Keep the summit walk
  // entry clear and draw the foremost figures back behind the later wall.
  // Optional third coordinate is a scene-clock cue in seconds.
  const guards=[
    [1.3,-17],[.3,-15.7],[2.5,-15],[-.8,-12.1,6.7],[.3,-11.5],
    [3.1,-9.9],[-.6,-8.3,3.19],[-.3,-7.1],[.5,-4.2],[1.7,-3.6],
    [3.8,-1.9],[-1.3,-.62,2.48],[-1.52,1.02,9.72],[.4,1.87],
    [2.7,3.6],[.88,5.18],[.3,7],[1.65,7.4],[-.8,10,8.14],
    [.55,10.66],[2.4,14.4],[.5,15.84,4.05]
  ]
  for(const [a,z,time] of guards){
    const x=day===3?Math.max(a,-.29):a
    const active=day===2 && moment?.id==='featured'
    // Keep the same random draw order for the terrain and ascent routes.
    const lean=active?(a<1?.13+rand()*.08:.07+.035*Math.cos(z)):0
    person(x,z,true,-1,false,false,false,1.26+rand()*.91,undefined,lean,false,false,active)
    if(active)defend?.(time)
  }
  if(day===2 && moment?.id==='featured'){
    for(const path of ascentRoutes(rocks))climb(path)
  }
}

// Illustrative groups farther down the cleared western face. Use the
// same outcrop footprints as the foreground climb and keep the whole
// corridor inside the open area around the summit. These paths do not
// identify individual units or estimate the historical troop count.
let lowerPaths
export function lowerSlopeRoutes(){
  if(lowerPaths)return lowerPaths
  const {rocks}=summitBed(()=>{},()=>0)
  let seed=7201863
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const paths=[],reserved=[]
  for(let band=0;band<3;band++){
    const center=band*32-29
    for(let i=0;i<36;i++){
      for(let attempt=0;attempt<240;attempt++){
        const x=-53-rand()*30
        const z=center+((i%3)-1)*10+(rand()-.5)*(attempt<36?9:25)
        const yaw=1.73+(rand()-.5)*.67
        const steps=13+Math.floor(rand()*9)
        const length=.326+rand()*.058
        const dx=Math.sin(yaw)*steps*length,dz=Math.cos(yaw)*steps*length
        if(Math.hypot(x,z)>87 || x+dx> -48)continue
        if(!clear(x,z,dx,dz,rocks) || !clear(x,z,dx,dz,reserved))continue
        const samples=Math.ceil(steps*length/.32)
        for(let k=0;k<=samples;k++)reserved.push([x+dx*k/samples,z+dz*k/samples,1.26,1.26])
        const delay=.38*(i%3)+.085*(-x-53)+rand()*1.5
        paths.push({x,z,yaw,steps,length,dx,dz,delay,duration:.46+rand()*.108})
        break
      }
    }
  }
  lowerPaths=paths
  return paths
}
