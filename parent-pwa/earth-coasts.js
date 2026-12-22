// NOAA ETOPO 2022 v1, 60″ surface grid sampled at 3′. See scripts/build_earth_coasts.py.
// Approximate global sea level at 11.5 ka BP (not a local isostatic reconstruction).
// https://people.wou.edu/~taylors/g322/coastlab.pdf#page=18
export const seaDrop=55
const width=7200, height=3600
const values=Float32Array.from({length:256},(_,n)=>
  n===255 ? -1 : n<100 ? -64-(100-n)**2 : n>176 ? 12+1.5*(n-176)**2 : n-164)

export function coastGrid(bytes){
  if(bytes.length!==width*height) throw Error('Incorrect ETOPO grid size')
  // 255 marks isolated inland depressions. Keep them out of the exposed shelf.
  const shifted=values.slice()
  let currentDrop=0
  function setDrop(drop){
    if(currentDrop===drop)return
    currentDrop=drop
    for(let i=0;i<255;i++)shifted[i]=values[i]+drop
  }
  setDrop(seaDrop)
  function sample(lat,lon,past=true){
    const u=((lon+180)%360+360)%360*20-.5
    const v=Math.min(height-1,Math.max(0,(90-lat)*20-.5))
    const x=Math.floor(u), y=Math.floor(v)
    const l=(x+width)%width, r=(x+1)%width
    const a=y*width, b=Math.min(y+1,height-1)*width
    const t=u-x, s=v-y, h=past ? shifted : values
    return (1-s)*((1-t)*h[bytes[a+l]]+t*h[bytes[a+r]])+
      s*((1-t)*h[bytes[b+l]]+t*h[bytes[b+r]])
  }
  return {sample,setDrop,bytes,width,height}
}

let pending
export function loadCoasts(){
  return pending ??= (async()=>{
    const response=await fetch(new URL('./earth-landing/etopo-3min.bin.gz',import.meta.url))
    if(!response.ok) throw Error('Global coastline data unavailable')
    let bytes=new Uint8Array(await response.arrayBuffer())
    if(bytes[0]===31 && bytes[1]===139){
      const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
      bytes=new Uint8Array(await new Response(stream).arrayBuffer())
    }
    return coastGrid(bytes)
  })().catch(error=>{pending=undefined;throw error})
}

export const coastStops=[
  ['doggerland','Doggerland',54.6,2.2],
  ['beringia','Bering Strait',65.75,-168.9],
  ['sunda','Sunda Shelf',-4,110],
  ['sahul','Torres Strait',-10.4,142.5],
  ['gulf','Persian Gulf',26,51.5],
  ['argentina','Patagonian Shelf',-47,-66]
]
