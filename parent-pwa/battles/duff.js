import * as T from '../vendor/three.module.js'

// A repeatable three-metre patch under the taller, individual plants.
// R stores local light, G dry pigment and B relief for the surface normal.
// Draw wrapped copies of the same outlines, down to each small vein.
export function forestDebris(){
  const canvas=document.createElement('canvas'),size=1024
  canvas.width=canvas.height=size
  const c=canvas.getContext('2d',{alpha:false})
  c.fillStyle='rgb(128,0,128)'
  c.fillRect(0,0,size,size)
  let seed=18630702
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  c.lineCap='round'
  c.lineJoin='round'
  function repeat(radius,draw){
    const x=rand()*size,y=rand()*size,angle=rand()*Math.PI*2
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const u=x+i*size,v=y+j*size
      if(u< -radius || v< -radius || u>size+radius || v>size+radius)continue
      c.save()
      c.translate(u,v)
      c.rotate(angle)
      draw()
      c.restore()
    }
  }
  function stroke(path,color,width){
    c.lineWidth=width
    c.strokeStyle=color
    c.stroke(path)
  }
  for(let i=0;i<870;i++){
    const long=13+rand()**1.6*41,wide=long*(.16+.14*rand())
    const lobes=rand()>.42?4:0,curve=wide*(rand()-.5)*.94
    const axis=t=>curve*4*t*(1-t)
    const rib=new Path2D(),veins=new Path2D(),halves=[]
    rib.moveTo(-long*.19,-curve*.63)
    rib.quadraticCurveTo(long*.4,curve*2.42,long,0)
    for(const side of [-1,1]){
      const path=new Path2D()
      path.moveTo(0,0)
      for(let j=1;j<=24;j++){
        const t=j/24
        const edge=Math.sin(Math.PI*t)**.74*(.94+rand()*.12)
        const cut=lobes?.78+.22*Math.sin(t*lobes*2*Math.PI):1
        path.lineTo(t*long,axis(t)+side*wide*edge*cut)
      }
      path.quadraticCurveTo(long*.5,curve*2,0,0)
      halves.push(path)
      for(let k=0;k<4;k++){
        const t=.06+k*.205
        veins.moveTo(long*t,axis(t))
        veins.lineTo(long*(t+.14),axis(t+.14)+side*wide*.59*Math.sin(Math.PI*(t+.14)))
      }
    }
    const light=Math.floor(69+rand()*135),ochre=Math.floor(75+rand()*160)
    repeat(long*1.4,()=>{
      c.save()
      c.translate(1.4,2)
      c.fillStyle='rgba(38,0,96,.72)'
      for(const path of halves)c.fill(path)
      c.restore()
      for(const [j,path] of halves.entries()){
        c.fillStyle='rgb('+(light+24*j)+','+ochre+','+(166+29*j)+')'
        c.fill(path)
      }
      stroke(veins,'rgba(228,192,207,.45)',.74)
      stroke(rib,'rgba(196,186,226,.93)',1.12)
    })
  }
  for(let j=0;j<88;j++){
    const twig=new Path2D(),length=24+rand()*104,w=1.5+rand()*3.4
    twig.moveTo(0,0)
    twig.lineTo(.42*length,4)
    twig.lineTo(.7*length,-2)
    twig.lineTo(length,rand()*17-8)
    if(j%3){
      twig.moveTo(.42*length,4)
      twig.lineTo(.62*length,7+rand()*14)
    }
    repeat(length+12,()=>{
      c.save()
      c.translate(1.7,2.2)
      stroke(twig,'rgba(34,0,98,.77)',w+2)
      c.restore()
      stroke(twig,'rgb(57,45,185)',w)
      c.translate(0,-w*.25)
      stroke(twig,'rgb(143,101,231)',w*.38)
    })
  }
  const map=new T.CanvasTexture(canvas)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4
  return map
}
