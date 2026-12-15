import * as T from '../vendor/three.module.js'
import {imagery} from './imagery.js'

// WMTS rows run north to south. The site tiles encode local contrast only,
// leaving global albedo, geometry and wheel contact independent of sun angle.
export function orbitalImagery(refresh){
  const uniforms={}
  const loader=new T.TextureLoader()
  const layers=['regional','narrow','wide']
  for(const key of layers){
    uniforms[key]={value:null}
    uniforms[key+'Rect']={value:new T.Vector4(0,0,0,0)}
  }
  let active=-1
  function select(index){
    if(index===active) return
    active=index
    for(const [prefix,key] of [['k','regional'],['n','narrow']]){
      const id=prefix+index
      const rect=uniforms[key+'Rect'].value
      rect.set(0,0,0,0)
      uniforms[key].value?.dispose()
      uniforms[key].value=null
      if(!imagery[id]) continue
      loader.load(new URL('./imagery/'+id+'.webp',import.meta.url).href,texture=>{
        if(index!==active){texture.dispose();return}
        texture.flipY=false
        texture.anisotropy=4
        uniforms[key].value?.dispose()
        uniforms[key].value=texture
        rect.fromArray(imagery[id])
        refresh()
      })
    }
  }

  // Sliding 4x4 LROC WAC window. Retain overlapping tiles, leave missing
  // areas transparent and keep the packaged global map underneath.
  const tiles=new Map()
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  const ctx=canvas.getContext('2d')
  const texture=new T.CanvasTexture(canvas)
  texture.flipY=false
  uniforms.wide.value=texture
  const rect=uniforms.wideRect.value
  function update(up,altitude){
    if(altitude<550) {rect.w=0;return}
    const z=altitude>18500?6:7,scale=2**z
    const x=Math.round((1+Math.atan2(up.x,up.z)/Math.PI)*scale)-2
    const y=Math.round((.5-Math.asin(up.y)/Math.PI)*scale)-2
    if(rect.w && rect.z===scale && rect.x===x && rect.y===y) return
    rect.set(x,y,scale,4)
    ctx.clearRect(0,0,1024,1024)
    const visible=new Set()
    for(let j=0;j<4;j++) for(let i=0;i<4;i++){
      const row=y+j,col=(x+i+2*scale)%(2*scale)
      if(row<0||row>=scale) continue
      const id=z+'/'+row+'/'+col
      visible.add(id)
      let img=tiles.get(id)
      if(!img){
        img=new Image()
        img.crossOrigin='anonymous'
        img.onload=()=>{
          if(tiles.get(id)!==img) return
          ctx.drawImage(img,img.dx,img.dy)
          texture.needsUpdate=true
          refresh()
        }
        tiles.set(id,img)
        img.src='https://trek.nasa.gov/tiles/Moon/EQ/LRO_WAC_Mosaic_Global_303ppd_v02/1.0.0/default/default028mm/'+id+'.jpg'
      }
      img.dx=i*256;img.dy=j*256
      if(img.complete && img.naturalWidth) ctx.drawImage(img,img.dx,img.dy)
    }
    for(const id of tiles.keys()) if(!visible.has(id)) tiles.delete(id)
    texture.needsUpdate=true
  }
  return {uniforms,select,update}
}
