import {limberAxle,waterRoute} from './chronology.js'
import * as T from '../vendor/three.module.js'
import {surveyPixel} from './survey.js'
import {laneDistance} from './mcclean.js'
import {patch,pathDistance} from './landscape.js'
import {roadOffset,wallEast,ridgeYard,cultivatedLots} from './parcels.js'

const lots=cultivatedLots()
const size=6,cells=28
function inside(x,z,poly){
  let hit=false
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const [a,b]=poly[i],[c,d]=poly[j]
    if((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a) hit=!hit
  }
  return hit
}

// Match the two parcel directions and furrow phase in terrain.js.
export function rowPhase(x,z,gold){
  const across=gold?.997*x-.072*z:.087*x+.996*z
  const along=gold?-.072*x+.997*z:.996*x+.087*z
  return 5.4*(across+.24*Math.sin(along*.091+across*.032)+.065*Math.sin(along*.31)+.17*Math.sin(across*.54))
}

// Stable samples in local farm coordinates. Returning to a tile regenerates
// the same clumps even after revisiting another stop.
export function plantTile(i,j,emit,step=size,grid=cells){
  let seed=(Math.imul(i,73856093)^Math.imul(j,19349663)^1863)>>>0
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const x0=i*step,z0=j*step
  const candidates=lots.filter(p=>p.left<x0+step && p.right>x0 && p.top<z0+step && p.bottom>z0)
  if(!candidates.length) return
  for(let u=0;u<grid;u++)for(let v=0;v<grid;v++){
    const x=x0+(u+.12+.76*rand())*step/grid,z=z0+(v+.12+.76*rand())*step/grid
    if(ridgeYard(x,z) || x> -8 || Math.hypot(x+28,z)<61 || (x> -95 && z< -48)) continue
    const lot=candidates.find(p=>inside(x,z,p.poly))
    if(!lot) continue
    const phase=rowPhase(x,z,lot.gold)
    const density=.5+.25*Math.sin(x*.57+z*.49)+.25*Math.cos(z*.95-x*.32)
    if(Math.sin(phase)<.23+rand()*.38 || rand()>.67+.31*density) continue
    const h=(.74+.24*density+.23*rand())*(lot.gold?.93:.69)
    const color=lot.gold?[0xa58742,0xc09e4c,0xd3b563,0xb1a359]:[0x7b913f,0x657d35,0x9d9d4b,0x859343]
    emit(x,z,h,rand()*Math.PI*2,color[Math.floor(4*rand())])
  }
}

// Keep the seed in world-aligned cells, then rotate to the same local
// coordinates as the ridge vegetation mask and worn path.
function pastureTile(i,j,emit,step,grid){
  let seed=Math.imul(19349663,i)^Math.imul(73856093,j)^32063
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  for(let u=0;u<grid;u++)for(let v=0;v<grid;v++){
    const east=(i+(u+rand())/grid)*step,south=(j+(v+rand())/grid)*step
    const x=-south,z=east
    // Both sides of the old pasture seam share the southern falloff.
    const southEdge=T.MathUtils.smoothstep(x,-82,-64)
    const longRun=southEdge*(1-T.MathUtils.smoothstep(x,149,154))*
      T.MathUtils.smoothstep(z,-96,-79)*(1-T.MathUtils.smoothstep(z,6,13))
    const bend=T.MathUtils.smoothstep(x,141,146)*(1-T.MathUtils.smoothstep(x,154,158))*
      T.MathUtils.smoothstep(z,-4,2)*(1-T.MathUtils.smoothstep(z,71,78))
    // Meet the scattered roadside clumps on the east side of the
    // fences and fill the walk to the long run of stonework.
    const approach=T.MathUtils.smoothstep(roadOffset(x,z),7,19)*
      southEdge*(1-T.MathUtils.smoothstep(x,149,158))*
      (1-T.MathUtils.smoothstep(z,-89,-75))
    const edge=Math.max(longRun,bend,approach)
    const d=pathDistance(3,x,z)
    if(!edge || d<.09)continue
    const wall=wallEast(x)
    if((wall!==null && Math.abs(z-wall)<.39) || (z>=-4 && Math.abs(x-150)<.39))continue
    const growth=patch(x,z)
    if(rand()>edge*(.39+growth))continue
    const worn=T.MathUtils.smoothstep(d,.09,.78)
    const h=(.085+.26*growth)*(.66+.63*rand())*(.28+.72*worn)
    const tint=growth>.57?[0xaaa04d,0xbead5e,0xc5b374]:[0x81863f,0x94924b,0x747d39]
    emit(east,south,h,rand()*Math.PI*2,tint[Math.floor(rand()*3)])
  }
}
// A 24 m window moves in whole texels, keeping contacts fixed in the
// field even as the camera orbits. Coordinates are east and south.
export function grassPressure(){
  const n=256,scale=n/24,data=new Uint8Array(n*n)
  const map=new T.DataTexture(data,n,n,T.RedFormat)
  map.minFilter=map.magFilter=T.LinearFilter
  const origin=new T.Vector2()
  function stamp(x,z,pressure){
    const u=(x-origin.x)*scale-.5,v=(z-origin.y)*scale-.5
    if(u< -4 || v< -3 || u>n+4 || v>n+3)return
    for(let j=Math.max(0,Math.ceil(v-3));j<=Math.min(n-1,v+3);j++)
      for(let i=Math.max(0,Math.ceil(u-4));i<=Math.min(n-1,u+4);i++){
        const r=((i-u)/3.8)**2+((j-v)/2.35)**2
        const k=i+j*n
        data[k]=Math.max(data[k],Math.round(255*pressure*(1-T.MathUtils.smoothstep(r,.09,1))))
      }
  }
  return {map,origin,update(x,z,landings){
    origin.set(Math.round(x*scale)/scale-12,Math.round(z*scale)/scale-12)
    data.fill(0)
    landings?.(stamp)
    map.needsUpdate=true
  }}
}
export function ridgePasture(anchor,height,blade,meadow){
  return cropLayer(anchor,height,blade,meadow,false,true)
}
// Continue the pasture beyond the footprint texture, especially north
// of the central stop. Each pool is bounded even on long walks.
export function ridgeMeadow(anchor,height,blade,meadow){
  const near=ridgePasture(anchor,height,blade,meadow)
  const outer=cropLayer(anchor,height,blade,meadow,true,true)
  const group=new T.Group()
  group.name='Cemetery Ridge grass'
  group.add(near.group,outer.group)
  return {group,update(camera,amount,landings){
    near.update(camera,amount,landings)
    outer.update(camera,amount)
  }}
}
// Reuse the northern parcel mask so grass changes colour at the same
// boundaries as the soil and leaves the surveyed road surfaces clear.
export function oakMeadow(anchor,height,blade,meadow,parcels){
  let data
  function plant(i,j,emit,step,grid){
    data??=parcels.image.getContext('2d').getImageData(0,1500,1500,900).data
    let seed=Math.imul(19349663,i)^Math.imul(73856093,j)^18630701
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    for(let u=0;u<grid;u++)for(let v=0;v<grid;v++){
      const x=(i+(u+rand())/grid)*step,z=(j+(v+rand())/grid)*step
      const r=Math.hypot(x,z)
      const extent=Math.max(Math.abs(x)/990,Math.abs(z)/930)
      if(extent>=1 || r<38 || x>75 && x<145 && z> -264 && z< -155)continue
      if(x>35 && x<195 && z> -300 && z< -10 && laneDistance(x,z)<1.4)continue
      if(Math.abs(z)<75 && pathDistance(1,x,z)<.2)continue
      const [a,b]=surveyPixel(anchor.x+x,anchor.z+z)
      const col=Math.floor(a)-1385,row=Math.floor(b)-550
      if(col<0 || col>=1500 || row<0 || row>=900)continue
      const k=4*(row*1500+col)
      if(data[k]>155 || data[k+1]>48)continue
      const growth=patch(x,z)
      if(rand()>.42+growth)continue
      const h=(.11+.31*growth)*(.63+.62*rand())*T.MathUtils.smoothstep(r,38,45)*
        (1-T.MathUtils.smoothstep(extent,.92,1))
      const colors=data[k+2]>144?[0xba9747,0xc4aa56,0xd2b773]:[0x81863f,0x94924b,0x747d39]
      emit(x,z,h,rand()*Math.PI*2,colors[Math.floor(rand()*3)])
    }
  }
  const near=cropLayer(anchor,height,blade,meadow,false,true,plant)
  const far=cropLayer(anchor,height,blade,meadow,true,true,plant)
  const group=new T.Group()
  group.name='Oak Ridge grass'
  group.add(near.group,far.group)
  return {group,update(camera,amount){
    near.update(camera,amount)
    far.update(camera,amount)
  }}
}

function cropLayer(anchor,height,geometry,meadow,far,pasture=false,oak=null,team=null){
  const outer=pasture && far
  const span=outer?11:pasture?3:far?15:size,count=outer?18:pasture?13:far?32:cells
  const pressure=pasture && !far && !oak?grassPressure():null
  const plant=oak??(pasture?pastureTile:plantTile)
  const width=outer?.76:pasture?.36:far?.8:.58
  const range=outer?43:pasture?11:far?59:23
  const group=new T.Group()
  group.name=oak?(outer?'Oak distant blades':'Oak near blades'):outer?'Ridge middle distance':pasture?'Ridge pasture':far?'Distant stalks':'Farm crop rows'
  group.position.set(anchor.x,0,anchor.z)
  const tiles=new Map(),free=[]
  const material=meadow.clone()
  material.customProgramCacheKey=()=>oak?(outer?'outerOak':'innerOak'):outer?'outerPasture':pasture?'ridgePasture':far?'outerCrops':'innerCrops'
  material.onBeforeCompile=shader=>{
    meadow.onBeforeCompile(shader)
    if(team){
      shader.uniforms.teamAxle=team
      shader.vertexShader='uniform vec2 teamAxle;\n'+shader.vertexShader
    }
    if(pressure){
      shader.uniforms.tracks={value:pressure.map}
      shader.uniforms.trackOrigin={value:pressure.origin}
      shader.vertexShader='attribute vec2 bladeRoot; uniform sampler2D tracks; uniform vec2 trackOrigin;\n'+shader.vertexShader
      shader.vertexShader=shader.vertexShader.replace('// groundContact',`
        vec2 root=(instanceMatrix*vec4(bladeRoot.x,0.,bladeRoot.y,1.)).xz;
        float weight=texture2D(tracks,(root-trackOrigin)/24.).r;
        mvPosition.y-=weight*.94*transformed.y*instanceMatrix[1].y;
        mvPosition.x+=weight*.74*transformed.y*instanceMatrix[1].y;
        freeWind=1.-weight;
      `)
    }
    if(!pressure && (far || oak))shader.vertexShader='attribute vec2 bladeRoot;\n'+shader.vertexShader
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 base=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
      float separation=distance(cameraPosition,base);
      ${outer?`
      // Thin the outer belt in irregular stands anchored to the ground.
      // Keep the last roots inside the existing tile retirement radius.
      float stand=.5+.27*sin(dot(base.xz,vec2(.71,.36)))+.23*cos(dot(base.xz,vec2(-.38,.89)));
      float reach=32.+11.*stand;`:''}
      float growth=${outer?'smoothstep(6.,10.,separation)*(1.-smoothstep(13.+8.*stand,reach,separation))':pasture?'1.-smoothstep(6.,11.,separation)':far?'smoothstep(10.,18.,separation)*(1.-smoothstep(44.,59.,separation))':'1.-smoothstep(15.,23.,separation)'};
      ${team?`
        vec2 hoofLane=base.xz-teamAxle;
        float ends=smoothstep(-1.3,-.25,hoofLane.x)*(1.-smoothstep(10.6,11.8,hoofLane.x));
        float verge=1.-smoothstep(.96,1.78,abs(hoofLane.y));
        float path=1.-smoothstep(.49,1.21,abs(hoofLane.y+2.31));
        float approach=(1.-smoothstep(.44,.99,abs(hoofLane.y+${waterRoute.north}+${Math.tan(waterRoute.angle)}*(hoofLane.x-${waterRoute.east}))))*
          smoothstep(9.4,10.8,hoofLane.x)*(1.-smoothstep(20.,21.,hoofLane.x));
        float trampled=max(approach,ends*max(verge,path));
        growth*=1.-.87*trampled;`:''}
      // Cross-fade projected area, rather than shrinking both axes
      // linearly and leaving a sparse ring at the change of density.
      ${pasture?'growth=sqrt(max(0.,growth));':''}
      transformed.y*=growth;
      ${far || pasture?'transformed.xz=mix(bladeRoot,transformed.xz,growth);':'transformed.xz*=growth;'}
    `)
  }
  const m=new T.Matrix4(),tone=new T.Color(),scale=new T.Vector3()
  function fill(i,j){
    let batch=free.pop()
    if(!batch){
      batch=new T.InstancedMesh(geometry,material,count*count)
      batch.receiveShadow=true
      group.add(batch)
    }
    batch.count=0
    plant(i,j,(x,z,h,yaw,color)=>{
      if(outer && !oak){
        // The fixed clumps already cover the southern portion of the wall.
        h*=T.MathUtils.smoothstep(Math.hypot(x,z),34,58)
        if(h<.028)return
      }
      const y=height(anchor.x+x,anchor.z+z)
      m.makeRotationY(yaw).scale(scale.set(width,h,width)).setPosition(x,y-.016,z)
      batch.setMatrixAt(batch.count,m)
      batch.setColorAt(batch.count++,tone.set(color))
    },span,count)
    batch.visible=batch.count>0
    if(batch.visible){
      batch.computeBoundingSphere()
      batch.boundingSphere.radius+=.24
      batch.instanceMatrix.needsUpdate=batch.instanceColor.needsUpdate=true
    }
    return batch
  }
  function update(camera,amount,landings){
    const x=camera.position.x-anchor.x,z=camera.position.z-anchor.z
    // Expand the planted bounds by each layer's visible radius. The
    // western limit follows the angled road, including its southern end.
    const nearby=oak?Math.abs(x)<990+range && Math.abs(z)<930+range && Math.hypot(x,z)>38-range:
      pasture?roadOffset(-z,x)>7-range && x<78+range && z> -158-range && z<82+range:
      x> -410 && x<20 && z> -175 && z<445
    group.visible=amount>0 && nearby &&
      camera.position.y-height(camera.position.x,camera.position.z)<range+1
    if(!group.visible)return
    pressure?.update(x,z,landings)
    if(material.transparent!==(amount<1)){
      material.transparent=amount<1
      material.needsUpdate=true
    }
    material.opacity=amount
    const a=Math.floor(x/span),b=Math.floor(z/span)
    for(const [key,tile] of tiles){
      if(Math.abs(a-tile.i)<=4 && Math.abs(b-tile.j)<=4) continue
      tile.batch.visible=false
      free.push(tile.batch)
      tiles.delete(key)
    }
    for(let i=a-4;i<=a+4;i++)for(let j=b-4;j<=b+4;j++){
      const key=i+','+j
      if(!tiles.has(key))tiles.set(key,{i,j,batch:fill(i,j)})
      const {batch}=tiles.get(key)
      const d=Math.hypot(x-(i+.5)*span,z-(j+.5)*span)
      batch.visible=batch.count>0 && d<span*.71+range
    }
  }
  return {group,update}
}

// Fine seed heads close to the eye give way to sparse, broader blades.
// Both layers sample the same field mask and row function.
export function farmCrops(anchor,height,culm,blade,meadow){
  const team={value:new T.Vector2(1e5,1e5)}
  const layers=[cropLayer(anchor,height,culm,meadow,false,false,null,team),cropLayer(anchor,height,blade,meadow,true,false,null,team)]
  const group=new T.Group()
  group.name='Cultivated land'
  for(const layer of layers)group.add(layer.group)
  return {group,update(camera,amount,ridge){
    if(ridge)team.value.set(ridge.x+limberAxle.east,ridge.z-limberAxle.north)
    else team.value.set(1e5,1e5)
    for(const layer of layers)layer.update(camera,amount)
  }}
}
