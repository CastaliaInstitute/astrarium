// Hand-traced overview of the cultivated area west and south of Cemetery
// Ridge, including the boundaries of several woodland blocks. The working
// image is the Warren crop at (1448,1996), 1500 px square at half size.
// RGB encodes wooded land, visible roads and field tint, not crop identity.
import {surveyPixel,surveyPoint} from './survey.js'
import {leister} from './leister.js'
import * as T from '../vendor/three.module.js'
// Approximate trace of the surviving wall from the 2024 PASDA inset.
// Coordinates are metres north and east of the Ridge stop. The central
// opening is an illustrative access gap in the reconstructed scene.
import {angle} from './atlas.js'
import {ridgeWagonOffset} from './chronology.js'
export {angle}
export const angleRuns=[
  [-103,7,-17.08,-1],[-17.08,-1,-9.8,-1],[-5.88,-1,17.08,-1],
  [17.08,-1,150,-4],[150,-4,150,76]
]
// East coordinate of the long run. Return null in the modeled gap.
export function wallEast(north){
  for(const [a,b,c,d] of angleRuns)
    if(c>a && a<=north && north<=c)return b+(d-b)*(north-a)/(c-a)
  return null
}
const northOrigin=(leister.lat-angle.lat)*111030
const eastOrigin=(angle.lon-leister.lon)*85590
// In the third 1024 px PASDA tile the compact canopy is centered near
// (584,591). Local +X points north, +Z east. Stems and rock faces are
// illustrative. The modern canopy does not establish the 1863 heights.
export const copse={north:-51,east:37,rx:13,rz:9,trees:[
  [-55,36],[-49,38],[-46,34],[-50,32],[-54,42],[-59,39],[-45,40]
],ledges:[
  // North, east, span, rise, depth and rotation about local Y.
  [-60.4,35.2,2.6,.97,1.31,.28],[-58.4,34.9,1.76,.68,1.16,.19],
  [-55.8,31.9,2.12,.74,1.09,.44],[-51.6,40.7,2.5,1.17,1.89,.61],
  [-47.8,31.9,2.27,.88,1.43,.26],[-42,38.6,1.71,.61,1.28,.47],
  [-50.3,28.7,1.49,.45,1.04,.25],[-56,43,1.74,.58,.97,.61]
]}
export function ridgeYard(x,z){
  const north=northOrigin-z,east=x-eastOrigin
  return north> -104 && north<151 && east<16 ||
    north>141 && north<158 && east<78 ||
    Math.hypot((north-copse.north)/copse.rx,(east-copse.east)/copse.rz)<1.37 ||
    Math.hypot(north+8,(east-ridgeWagonOffset-2.5)*.66)<4.5
}

const woods=[
  [[19,305],[69,189],[102,175],[80,230],[110,249],[49,328]],
  [[405,474],[458,469],[488,507],[458,593],[445,628],[368,628],[378,553],[404,539],[404,595],[434,583]],
  [[303,508],[351,501],[344,536],[352,595],[307,616],[317,580],[309,538]],
  [[113,639],[144,595],[174,618],[214,581],[180,638],[159,655]],
  [[210,590],[232,544],[264,561],[293,622],[257,609]],
  [[385,413],[421,402],[424,457],[392,444]],
  [[455,357],[432,296],[488,290],[464,221],[514,247],[535,334]],
  [[578,31],[713,0],[749,3],[749,142],[700,200],[658,237],[612,179],[558,110]],
  [[331,363],[341,322],[350,314],[345,355]],
  // Southern woodland on Warren. Continue beyond the parcel texture
  // for the 3D canopy, leaving the summit and its west face open.
  [[182,673],[242,661],[266,654],[238,709],[218,733],[212,752],[177,727]],
  [[151,676],[179,687],[168,739],[184,782],[161,792],[142,747]],
  [[392,723],[421,689],[443,691],[414,724],[409,783],[382,776],[367,821],[358,789]],
  [[233,818],[269,782],[301,778],[337,802],[375,841],[364,894],[232,894],[246,857]]
]
const fields=[
  [[80,231],[108,187],[227,224],[183,346],[140,308],[109,248]],
  [[109,248],[140,308],[183,346],[164,383],[54,327]],
  [[54,327],[164,383],[123,495],[0,451],[0,392]],
  [[183,346],[227,224],[295,226],[261,303],[229,329],[202,367]],
  [[164,383],[183,346],[202,367],[172,411]],
  [[123,495],[164,383],[197,407],[169,462],[146,507]],
  [[197,407],[232,337],[278,351],[266,453]],
  [[146,507],[197,407],[266,453],[236,520]],
  [[236,520],[266,453],[342,427],[339,499],[286,524]],
  [[266,453],[278,351],[346,365],[342,427]],
  [[278,351],[289,300],[346,291],[346,365]],
  [[342,427],[346,365],[384,369],[391,443]],
  [[346,365],[346,291],[435,296],[454,370]],
  [[384,369],[454,370],[455,405],[391,419]],
  [[342,427],[420,453],[354,502],[339,499]],
  [[351,291],[335,227],[423,221],[435,296]],
  [[260,302],[307,228],[335,227],[346,291]],
  [[307,228],[342,158],[335,227]],
  [[0,451],[123,495],[89,541],[0,506]],
  [[87,542],[123,495],[236,520],[220,583],[161,557]]
]
// Tie the coarse trace into the same local line as the textured farm
// road. Blend widths along the shared segment instead of drawing two roads.
function farmTie(z){
  const [u,v]=surveyPixel((leister.lon+77.24)*85590+20.73+.044*z,(39.82-leister.lat)*111030+z)
  return [(u-1448)/2,(v-1996)/2]
}
const roads=[
  [[64,629],[86,546],[108,487],[148,435],[197,370],[235,329],[290,254],[355,119],[396,0]],
  [[0,496],[90,541],[225,598],[298,632],[378,601]],
  [[396,0],[407,132],farmTie(-245),farmTie(245),[439,306],[461,407],[500,547],[527,750]]
]

// The central Emmitsburg Road segment is already painted in the terrain
// texture. Use the same Warren pixels in the rotated Cemetery Ridge frame.
const roadSegment=roads[0].slice(6,8).map(([u,v])=>{
  const {x,z}=surveyPoint(1448+2*u,1996+2*v)
  return [(39.82-angle.lat)*111030-z,x-(angle.lon+77.24)*85590]
})
const [[n0,e0],[n1,e1]]=roadSegment
const bearing=Math.atan2(e1-e0,n1-n0)
export function roadStation(along,across=0){
  return [n0+along*Math.cos(bearing)-across*Math.sin(bearing),
    e0+along*Math.sin(bearing)+across*Math.cos(bearing)]
}
export function roadOffset(north,east){
  return (east-e0)*Math.cos(bearing)-(north-n0)*Math.sin(bearing)
}
export const roadView=[...roadStation(78),1.07,-Math.PI/2-bearing+.26,13,.18]

const openings=[[25,28],[52,52],[78,78]]
const openingCenter=panel=>5+(panel-.5)*2.82
export const roadGaps=openings.map(([west,east])=>roadStation((openingCenter(west)+openingCenter(east))/2))
export function roadRoutes(){
  const paths=[]
  for(const [west,east] of openings){
    const a=roadStation(openingCenter(west),-4.9),b=roadStation(openingCenter(east),4.9)
    const yaw=Math.atan2(b[0]-a[0],b[1]-a[1])
    const c=Math.cos(yaw),s=Math.sin(yaw)
    for(let i=0;i<12;i++){
      const lane=i%2?-.44:.44
      const back=1.14-1.82*Math.floor(i/2)-.43*(i%2)+.09*Math.sin(i*7+west)
      paths.push({x:a[0]+lane*c+back*s,z:a[1]-lane*s+back*c,yaw,back})
    }
  }
  return paths
}
export const roadEast=[...roadStation(76),1.16,-Math.PI-bearing-.08,15,.145]

// NPS landscape treatment study, Emmitsburg Road fence photographs.
// Panel lengths, materials on either side, and individual openings are inferred.
export function emmitsburgFences(part,height,intact,fallen){
  let seed=18630703
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  for(const side of [-1,1]){
    let last
    for(let i=0;i<=102;i++){
      const s=5+i*2.82
      const [x,z]=roadStation(s,side*(4.9+.11*Math.sin(s*.19)+.09*rand()))
      const y=height(x,z)
      const tone=[0xb99b74,0xb2936b,0xb79b7c,0xa28b71][Math.floor(rand()*4)]
      part('bark',tone,x,y+.59,z,.158,1.44+.083*rand(),.158,0,-bearing,.044*(rand()-.5))
      if(last){
        const [a,h,b]=last
        const span=Math.hypot(x-a,z-b),yaw=Math.atan2(b-z,x-a)
        const gap=openings.some(pair=>pair[Number(side>0)]===i)
        for(let k=0;k<4;k++){
          const level=.28+k*.304+.014*rand()
          const u=side>0?.096:0
          const offset=u
          const pitch=new T.Euler(0,yaw,Math.atan2(y-h,span),'YXZ').reorder('XYZ')
          const cx=(a+x)*.5+Math.sin(yaw)*offset,cz=(b+z)*.5+Math.cos(yaw)*offset
          const wide=side>0?.146:.097,thick=side>0?.04:.103
          const panel=gap?intact:part
          panel('planks',tone,cx,(h+y)*.5+level,cz,Math.hypot(span,y-h)-.026,
            wide,thick,pitch.x,pitch.y,pitch.z)
          if(gap){
            // Stagger the fallen boards and fit both ends to the slope.
            const turn=yaw+.13*Math.sin(i+k*1.9)
            const shift=side*(4.36+.36*Math.cos(i*3+k*1.4))
            const off=.48+k*.39
            const fx=cx+Math.sin(yaw)*off+Math.cos(yaw)*shift
            const fz=cz+Math.cos(yaw)*off-Math.sin(yaw)*shift
            const dx=span*.49*Math.cos(turn),dz=-span*.49*Math.sin(turn)
            const lo=height(fx-dx,fz-dz),hi=height(fx+dx,fz+dz)
            pitch.set(0,turn,Math.atan2(hi-lo,span*.98),'YXZ').reorder('XYZ')
            fallen('planks',tone,fx,(lo+hi+thick)*.5,fz,
              span*.98,thick,wide,pitch.x,pitch.y,pitch.z)
          }
        }
        // Preserve the original fence layout (20 former tufts × 4 draws).
        for(let j=0;j<80;j++)rand()
      }
      last=[x,y,z]
    }
  }
}

// Short grass at the wheel-worn margin, taller stands along the rails
// and scattered seed heads out in the pasture. Leave the paths worn low.
export function roadMeadow(part,height){
  let seed=73918
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const smooth=T.MathUtils.smoothstep
  for(const side of [-1,1]){
    for(let i=0;i<8200;i++){
      const along=5+rand()*287.64
      const d=i<5400?3.1+rand()*3.6:6.7+rand()**2*17
      const across=side*d
      let clearance=Infinity,boards=Infinity
      for(const [west,east] of openings){
        const center=openingCenter(west)+(openingCenter(east)-openingCenter(west))*(across+4.9)/9.8
        clearance=Math.min(clearance,Math.abs(along-center))
        // The removed rails lie alongside the fence, offset down its length.
        const stack=openingCenter(side<0?west:east)+side*4.36
        boards=Math.min(boards,Math.hypot(Math.max(0,Math.abs(along-stack)-1.9),
          Math.max(0,Math.abs(d-5.97)-.95)))
      }
      const stand=.5+.25*Math.sin(along*.71+across*.93)+.25*Math.sin(along*.31-across*1.45)
      const growth=smooth(d,3.1,4.8)*(.17+.83*smooth(clearance,.72,2.2))
      const h=.056+growth*(.18+.56*stand)*(.49+.68*rand())*smooth(boards,0,.45)
      const [x,z]=roadStation(along,across)
      const y=height(x,z)-.014
      const width=.36+.49*rand()
      const tone=stand+.35*rand()
      part('verge',tone<.49?0xb59959:tone<.86?0x929242:0x757c34,
        x,y,z,width,h,width,0,rand()*6.28)
      if(h>.32 && rand()<.16)
        part('culm',rand()<.55?0xc4ad69:0xa9a249,x,y,z,.53,h*1.26,.53,0,rand()*6.28)
    }
  }
}

// Selected lines in the Warren image, cropped at (1805,1994). The
// divisions are traced, while the surface tones and rail styles are inferred.
const local=([u,v])=>[(u+357)/2,(v-2)/2]
const farmLots=[
  [[319,370],[358,371],[358,426],[318,434]],
  [[358,371],[398,367],[403,426],[358,426]],
  [[398,367],[438,363],[447,423],[403,426]],
  [[438,363],[475,358],[484,420],[447,423]],
  [[318,434],[358,426],[403,426],[409,470],[321,474]],
  [[403,426],[447,423],[484,420],[491,467],[409,470]],
  [[321,474],[409,470],[406,509],[327,510]],
  [[409,470],[491,467],[499,510],[406,509]],
  [[327,510],[406,509],[407,551],[332,550]],
  [[406,509],[499,510],[510,553],[407,551]],
  [[332,550],[407,551],[408,593],[339,591]],
  [[407,551],[510,553],[518,596],[408,593]]
]
const tones=[162,91,208,52,42,186,216,75,94,178,151,49]
function farmPoint([u,v]){
  const {x,z}=surveyPoint(1805+u,1994+v)
  return [x-(leister.lon+77.24)*85590,z-(39.82-leister.lat)*111030]
}
export function cultivatedLots(){
  return farmLots.map((lot,i)=>{
    const poly=lot.map(farmPoint)
    const xs=poly.map(p=>p[0]),zs=poly.map(p=>p[1])
    return {poly,gold:tones[i]>127,left:Math.min(...xs),right:Math.max(...xs),
      top:Math.min(...zs),bottom:Math.max(...zs)}
  })
}
const divisions=[
  [[319,370],[358,371],[398,367],[438,363],[475,358]],
  [[319,370],[318,434],[321,474],[327,510],[332,550],[339,591]],
  [[358,371],[358,426],[359,472]],
  [[398,367],[403,426]],
  [[438,363],[447,423]],
  [[318,434],[358,426],[403,426],[448,423]],
  [[321,474],[409,470],[491,467]],
  [[327,510],[406,509],[499,510]],
  [[332,550],[407,551],[510,553]],
  [[339,591],[408,593],[518,596]],
  [[409,470],[406,509],[407,551],[408,593]]
]
export function farmLines(){
  return divisions.map(line=>line.map(farmPoint))
}

// North coordinates where the two farm fences meet the long wall.
export const railJunctions=farmLines().slice(6,8).map(line=>northOrigin-line[0][1])

export function fieldRails(part,height){
  let seed=731
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  // Join the coarser survey traces to the two returns on the aerial.
  // Keep farmLines() unchanged for the map and the crop parcels.
  const lines=farmLines()
  const point=(north,east)=>[eastOrigin+east,northOrigin-north]
  const edge=lines[1]
  const [north,east,,endEast]=angleRuns.at(-1)
  const northEnd=point(north,east),southEnd=point(...angleRuns[0])
  lines[1]=[edge[0],northEnd]
  lines.push([southEnd,...edge.slice(4)])
  lines[5][0]=point(north,endEast)
  for(const line of [lines[6],lines[7]]){
    const north=northOrigin-line[0][1]
    line[0]=point(north,wallEast(north)+.42)
  }
  for(const line of lines) for(let j=1;j<line.length;j++){
    const [x,z]=line[j-1],[ex,ez]=line[j]
    const count=Math.ceil(Math.hypot(ex-x,ez-z)/3)
    const dx=(ex-x)/count,dz=(ez-z)/count
    const yaw=Math.atan2(-dz,dx)
    const pitch=new T.Euler()
    const gap=Math.floor(.71*count)
    for(let i=0;i<count;i++){
      const a=x+i*dx,b=z+i*dz
      // Avoid the farmhouse, barnyard, Taneytown Road and access gaps.
      if(Math.abs(a-20.73-.044*b)<10 || Math.hypot(a+28,b)<60) continue
      const y=height(a,b),next=height(a+dx,b+dz)
      const tone=[0xbb9770,0xaa8967,0xcba87a,0xa08360][Math.floor(rand()*4)]
      part('bark',tone,a,y+.54,b,.155,1.32+.13*rand(),.155,0,yaw,.065*(rand()-.5))
      if(i===gap && i>0 && i<count-1) continue
      for(let k=0;k<6;k++){
        const t=rand(),u=a+t*dx+rand()*.52-.26,v=b+t*dz+rand()*.52-.26
        const h=.14+.42*rand()
        part('verge',k%2?0x798038:0x9d9047,u,height(u,v)-.018,v,.57,h,.57,0,rand()*6.28)
      }
      if(i===count-1) part('bark',tone,a+dx,next+.54,b+dz,.155,1.33,.155)
      const span=Math.hypot(dx,dz)
      pitch.set(0,yaw,Math.atan2(next-y,span),'YXZ').reorder('XYZ')
      for(const h of [.34,.69,1.04]){
        part('planks',tone,a+dx/2,(y+next)/2+h+.024*rand(),b+dz/2,
          Math.hypot(span,next-y)+.035,.095,.082,pitch.x,pitch.y,pitch.z)
      }
    }
  }
}

// Work in Warren image coordinates. Orient each illustrated planting
// pattern along its longest boundary, with several metres of wander.
// Paint into the existing tint channel so mipmaps filter distant bands.
function fieldTexture(ctx,poly,index,tint){
  let seed=413+index*8627
  const sample=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  let angle=0,span=0
  for(const [i,[x,y]] of poly.entries()){
    const [u,v]=poly[(i+1)%poly.length]
    const length=Math.hypot(u-x,v-y)
    if(length>span){
      span=length
      angle=Math.atan2(v-y,u-x)
    }
  }
  ctx.save()
  ctx.clip()
  ctx.translate(...poly[0])
  ctx.rotate(angle)
  // Bound the strokes in the rotated parcel instead of painting a
  // full square around the first vertex for every field.
  const axes=poly.map(([x,y])=>{
    const dx=x-poly[0][0],dy=y-poly[0][1]
    return [dx*Math.cos(angle)+dy*Math.sin(angle),dy*Math.cos(angle)-dx*Math.sin(angle)]
  })
  const xs=axes.map(p=>p[0]),ys=axes.map(p=>p[1])
  const left=Math.min(...xs)-2,right=Math.max(...xs)+2
  const top=Math.min(...ys)-3,bottom=Math.max(...ys)+3
  const phase=sample()*6.28,spacing=.84+sample()*.92
  const bend=x=>.58*Math.sin(x*.053+phase)+.19*Math.sin(x*.14+phase)
  ctx.lineCap='round'
  for(let y=top;y<bottom;y+=spacing){
    const offset=y+.14*sample()
    const band=tint+(sample()-.5)*35+12*Math.sin(y*.37)
    for(let x=left;x<right;x+=12){
      const start=x+.12*sample(),end=x+12
      ctx.beginPath()
      ctx.moveTo(start,offset+bend(start))
      ctx.lineTo(end,offset+bend(end))
      ctx.lineWidth=spacing*(.47+sample()*.56)
      ctx.strokeStyle='rgb(0,0,'+Math.round(band+20*(sample()-.5))+')'
      ctx.stroke()
    }
  }
  ctx.restore()
}

// Northern portion of the Warren scan, relative to (1385,550). Small,
// regularly spaced tree symbols indicate orchard rows. The map does not
// identify crops or the height and condition of individual trees.
const oakWoods=[
  [[58,237],[114,105],[156,141],[187,111],[309,225],[276,280],[235,255],[152,222],[130,276]],
  [[302,0],[540,8],[534,108],[510,92],[520,56],[483,76],[483,271],[456,236],
   [433,169],[416,159],[404,189],[379,195],[379,155],[344,166],[339,114],[307,111]],
  [[475,306],[486,316],[484,394],[472,382]],
  [[389,703],[396,622],[422,568],[469,586],[455,652],[488,675],[460,702],
   [445,746],[419,761],[424,691],[411,722]],
  [[349,763],[371,701],[416,760],[427,784],[414,843],[397,828],[397,799]],
  [[434,755],[475,741],[471,806],[445,858],[429,847]],
  [[647,560],[661,547],[683,569],[669,583]],
  // Timber along the stream to the east. Keep the channel open.
  [[1055,129],[1106,79],[1169,12],[1184,25],[1141,103],[1203,158],[1061,139]],
  [[1055,145],[1083,149],[1100,211],[1138,264],[1122,267],[1088,218]],
  [[1224,411],[1244,447],[1267,488],[1240,519],[1223,494]],
  [[1289,746],[1337,721],[1365,699],[1405,751],[1370,774],[1320,788],[1286,777]]
]
const oakOrchards=[
  [[306,320],[338,302],[356,318],[326,364]],
  [[489,285],[542,298],[533,352],[498,354]],
  [[514,435],[559,467],[556,539],[515,508]],
  [[608,527],[633,505],[665,547],[638,569]],
  [[698,649],[744,681],[734,699],[694,673]],
  [[77,395],[170,441],[141,500],[65,453]],
  [[123,783],[165,801],[146,858],[94,828]],
  [[1208,261],[1278,291],[1259,322],[1200,287]],
  [[1001,310],[1050,292],[1114,317],[1094,351],[1043,346]]
]
const oakRoads=[
  [[2,6],[126,78],[191,109],[244,160],[322,230],[388,301],[467,389],[547,454],[603,514],[674,587],[780,735],[876,860]],
  [[0,419],[141,498],[255,570],[341,615],[444,681],[543,744],[665,821],[809,898]],
  [[782,0],[813,67],[856,155],[902,270],[910,322],[909,522],[908,650],[901,881]],
  [[1485,0],[1350,191],[1295,277],[1257,337],[1217,401],[1160,489],[1121,573],[1076,694],[1021,797],[967,895]]
]
const oakFields=[
  [[110,0],[235,0],[219,119],[193,108],[126,78]],
  [[219,119],[235,0],[302,0],[307,111],[258,161]],
  [[261,164],[307,111],[379,111],[380,193],[416,159],[439,199],[356,264]],
  [[58,237],[130,276],[152,222],[235,255],[275,281],[172,444],[76,396]],
  [[172,444],[275,281],[309,225],[356,268],[240,484]],
  [[244,483],[356,272],[389,303],[468,392],[464,585],[414,561]],
  [[141,498],[172,444],[244,483],[414,561],[385,639],[255,570]],
  [[0,424],[139,501],[87,617],[0,562]],
  [[139,501],[255,570],[171,709],[87,617]],
  [[255,570],[341,615],[385,641],[344,751],[202,669]],
  [[575,388],[657,420],[614,500],[561,471]],
  [[657,420],[731,464],[688,528],[616,500]],
  [[575,388],[582,286],[699,293],[657,420]],
  [[731,464],[699,293],[902,299],[907,481],[844,514]],
  [[616,500],[688,528],[730,483],[788,514],[736,629],[676,585]],
  [[480,655],[574,558],[655,600],[616,677],[544,744],[447,681]],
  [[616,677],[655,600],[677,591],[735,661],[708,747]],
  [[724,137],[776,0],[806,67],[856,155],[864,209],[726,208]]
]
const scan=line=>line.map(([x,y])=>[x+1385,y+550])
export const orchardEdges=oakOrchards.map(scan)
export const northernEdges=oakWoods.map(scan)

// Warren sheet crop (1200,3020), in full-resolution pixels. The survey
// shows field divisions, not the color or crop growing on a particular day.
// Preserve the open valley below the rocks and the scattered tree symbols
// on the opposite slope. Tree positions within the outlines are illustrative.
export const valleyOrigin=[1200,3020]
export const valleyHeight=752
export const parcelHeight=2400+valleyHeight
const valleyFields=[
  [[0,121],[112,121],[90,208],[0,173]],
  [[0,186],[151,236],[150,425],[0,387]],
  [[0,387],[150,425],[196,431],[187,538],[0,483]],
  [[0,483],[187,538],[216,619],[113,637],[0,556]],
  [[202,0],[313,0],[298,109],[297,139],[226,128]],
  [[313,0],[439,0],[416,74],[311,49]],
  [[311,49],[416,74],[394,157],[297,139]],
  [[247,134],[297,139],[394,157],[366,249],[252,230]],
  [[252,230],[366,249],[322,383],[260,369]],
  [[260,369],[322,383],[307,439],[263,431]],
  [[309,443],[381,467],[368,515],[298,504]],
  [[298,510],[368,524],[348,587],[287,574]],
  [[287,574],[401,603],[398,661],[300,612]],
  [[300,612],[398,661],[403,688],[297,704]],
  [[439,0],[552,14],[518,97],[417,74]],
  [[417,74],[518,97],[515,200],[394,157]],
  [[394,157],[515,200],[475,272],[376,214]],
  [[376,214],[441,225],[414,332],[394,407],[322,383]],
  [[441,225],[475,272],[518,277],[488,355],[414,332]],
  [[414,332],[488,355],[463,430],[394,407]],
  [[322,383],[394,407],[381,467],[307,439]],
  [[394,407],[463,430],[448,488],[381,467]],
  [[463,430],[542,451],[602,481],[594,540],[448,488]],
  [[381,467],[448,488],[428,533],[368,515]],
  [[368,524],[480,556],[457,616],[348,587]],
  [[448,488],[519,511],[478,583],[428,533]],
  [[519,511],[594,540],[666,566],[604,657],[478,583]],
  [[401,603],[457,616],[478,583],[557,633],[488,701],[403,688]],
  [[594,442],[708,452],[665,515],[679,573],[594,540]],
  [[519,277],[605,315],[588,445],[542,451],[463,430]],
  [[605,315],[757,295],[708,452],[594,442]],
  [[757,295],[819,232],[853,317],[837,384],[708,452]],
  [[853,317],[887,334],[907,353],[842,433],[786,524],[679,573],[665,515],[708,452],[837,384]]
]
const valleyRoads=[
  [[376,234],[358,289],[325,382],[308,440],[298,507],[288,574],[269,629],[251,705]],
  [[298,507],[360,517],[426,532],[477,552]]
]
const valleyWoods=[
  [[155,235],[223,255],[246,270],[262,424],[277,517],[253,624],[215,618],[224,568],[187,539],[195,435],[150,425],[161,320]],
  [[523,293],[554,285],[603,326],[556,408],[590,449],[547,433],[520,383],[536,347]],
  [[529,523],[547,519],[594,537],[605,558],[572,566],[539,547]]
]
const valleyOrchards=[
  [[441,267],[519,276],[491,353],[463,430],[399,408],[421,319]],
  [[484,463],[528,476],[490,519],[475,495]],
  [[600,450],[685,456],[664,513],[674,562],[643,551]],
  [[341,590],[400,609],[397,657],[334,619]]
]
const valleyOpenWoods=[
  [[608,317],[751,299],[782,265],[787,294],[710,452],[592,441]],
  [[400,513],[436,508],[424,539],[403,536]]
]
const valleyScan=poly=>poly.map(([x,y])=>[x+valleyOrigin[0],y+valleyOrigin[1]])
export const southernOrchards=valleyOrchards.map(valleyScan)
export const southernOpen=valleyOpenWoods.map(valleyScan)
export const southernEdges=[...valleyWoods.map(valleyScan),...southernOrchards,...southernOpen]

export function parcelTexture(){
  const atlas=document.createElement('canvas')
  atlas.width=1500
  atlas.height=parcelHeight
  const ctx=atlas.getContext('2d',{willReadFrequently:true})
  ctx.save()
  ctx.scale(2,2)
  ctx.beginPath()
  ctx.rect(0,0,750,750)
  ctx.clip()
  ctx.fillStyle='rgb(0,0,128)'
  ctx.fillRect(0,0,750,750)
  function trace(points){
    ctx.beginPath()
    for(const [x,y] of points) ctx.lineTo(x,y)
  }
  ctx.lineJoin='round'
  fields.forEach((poly,i)=>{
    trace(poly)
    ctx.closePath()
    const tone=46+i*89%175
    ctx.fillStyle='rgb(0,0,'+tone+')'
    ctx.fill()
    fieldTexture(ctx,poly,i,tone)
    // Clipping preserves the drawing state but not the current path.
    trace(poly)
    ctx.closePath()
    ctx.lineWidth=.95
    ctx.strokeStyle='rgb(88,0,85)'
    ctx.stroke()
  })
  for(const [i,lot] of farmLots.entries()){
    trace(lot.map(local))
    ctx.closePath()
    ctx.fillStyle='rgb(0,0,'+tones[i]+')'
    ctx.fill()
  }
  for(const line of divisions){
    trace(line.map(local))
    ctx.lineWidth=.73
    ctx.strokeStyle='rgb(115,0,36)'
    ctx.stroke()
  }
  ctx.fillStyle='rgb(255,0,65)'
  for(const poly of woods){trace(poly);ctx.fill()}
  // Encode distance from the road center in green. Draw all the wide
  // shoulders before the centerlines so junctions stay connected.
  ctx.lineCap='round'
  function drawRoads(lines,scale){
    for(const [width,weight] of [[2.38,60],[1.67,126],[1.14,194],[.58,255]]){
      ctx.lineWidth=width*scale
      ctx.strokeStyle='rgb(0,'+weight+',128)'
      for(const route of lines){trace(route);ctx.stroke()}
    }
  }
  drawRoads(roads,1)
  ctx.restore()
  ctx.save()
  ctx.translate(0,1500)
  ctx.lineJoin=ctx.lineCap='round'
  ctx.fillStyle='rgb(0,0,128)'
  ctx.fillRect(0,0,1500,900)
  for(const [i,poly] of oakFields.entries()){
    const tone=65+i*73%136
    trace(poly)
    ctx.closePath()
    ctx.fillStyle='rgb(0,0,'+tone+')'
    ctx.fill()
    fieldTexture(ctx,poly,100+i,tone)
  }
  ctx.fillStyle='rgb(255,0,65)'
  for(const poly of oakWoods){trace(poly);ctx.fill()}
  ctx.fillStyle='rgb(66,0,74)'
  for(const poly of oakOrchards){trace(poly);ctx.fill()}
  drawRoads(oakRoads,2)
  ctx.restore()
  ctx.translate(0,2400)
  ctx.fillStyle='rgb(0,0,128)'
  ctx.fillRect(0,0,1500,valleyHeight)
  ctx.translate(150,0)
  ctx.beginPath()
  ctx.rect(-150,0,1500,valleyHeight)
  ctx.clip()
  ctx.lineJoin=ctx.lineCap='round'
  for(const [i,poly] of valleyFields.entries()){
    const tone=42+i*103%177
    trace(poly)
    ctx.closePath()
    ctx.fillStyle='rgb(0,0,'+tone+')'
    ctx.fill()
    fieldTexture(ctx,poly,200+i,tone)
    trace(poly)
    ctx.closePath()
    ctx.strokeStyle='rgb(95,0,62)'
    ctx.lineWidth=1.3
    ctx.stroke()
  }
  for(const poly of woodEdges().concat(southernEdges)){
    ctx.fillStyle=southernOrchards.includes(poly)?'rgb(66,0,74)':
      southernOpen.includes(poly)?'rgb(155,0,76)':'rgb(255,0,65)'
    trace(poly.map(([x,y])=>[x-valleyOrigin[0],y-valleyOrigin[1]]))
    ctx.fill()
  }
  drawRoads(roadLines().map(line=>line.map(([x,y])=>[x-valleyOrigin[0],y-valleyOrigin[1]])),2)
  const texture=new T.CanvasTexture(atlas)
  texture.flipY=false
  return texture
}

export function woodEdges(){
  return [...woods.map(poly=>poly.map(([x,y])=>[x*2+1448,y*2+1996])),...northernEdges]
}

export function roadLines(){
  return [...roads.map(line=>line.map(([x,y])=>[x*2+1448,y*2+1996])),...oakRoads.map(scan),...valleyRoads.map(valleyScan)]
}

// An illustrative continuation across the field. Use a circular arc
// tangent to both straight runs, parameterized by walking distance. The
// turn begins at the same station for all six pairs in a file.
export function roadMarch({x,z,yaw,back},ground){
  const entry=23-back
  const s=Math.sin(yaw),c=Math.cos(yaw)
  const startX=x+s*entry,startZ=z+c*entry
  const curvature=-yaw/46
  const endX=startX+(c-1)/curvature,endZ=startZ-s/curvature
  // Stop short of the stonework. Preserve the spacing behind the lead pair.
  const distance=entry+46+wallEast(endX)-endZ-9+back-1.14
  function frame(at,matrix){
    if(at<=entry)return matrix.makeRotationY(yaw).setPosition(x,0,z)
    const arc=Math.min(46,at-entry)
    const turn=yaw+arc*curvature
    const dx=Math.sin(turn),dz=Math.cos(turn)
    const north=startX+(c-dz)/curvature
    const east=startZ+(dx-s)/curvature+Math.max(0,at-entry-46)
    return matrix.makeRotationY(turn).setPosition(north-at*dx,0,east-at*dz)
  }
  const local=new T.Matrix4()
  function elevation(across,at){
    const e=frame(at,local).elements
    return ground(e[12]+e[0]*across+e[8]*at,e[14]+e[2]*across+e[10]*at)
  }
  return {frame,distance,elevation}
}
