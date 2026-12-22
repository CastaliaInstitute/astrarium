const assert=require('node:assert/strict')

// Chrome may round individual blended channels by one level between
// composites. Reject larger changes and any widespread drift.
module.exports=async function checkFrame(page,first,second,label,{sparseTerrain=false}={}){
  if(first.equals(second))return
  const stats=await page.evaluate(async frames=>{
    const [a,b]=await Promise.all(frames.map(async data=>{
      const image=new Image()
      image.src='data:image/png;base64,'+data
      await image.decode()
      const canvas=document.createElement('canvas')
      canvas.width=image.width
      canvas.height=image.height
      const ctx=canvas.getContext('2d')
      ctx.drawImage(image,0,0)
      return ctx.getImageData(0,0,image.width,image.height)
    }))
    if(a.width!==b.width || a.height!==b.height)throw Error('Frame dimensions changed')
    let max=0,changed=0
    for(let i=0;i<a.data.length;i+=4){
      let delta=0
      for(let c=i;c<i+4;c++)delta=Math.max(delta,Math.abs(a.data[c]-b.data[c]))
      if(delta)changed++
      max=Math.max(max,delta)
    }
    return {max,changed,pixels:a.width*a.height}
  },[first,second].map(frame=>frame.toString('base64')))
  console.log(label,stats)
  // At a grazing angle the distant ground can vary by two levels on
  // a few pixels. Only accept that when ten times fewer pixels change.
  const sparse=sparseTerrain && stats.max===2 && stats.changed<=stats.pixels*.00005
  assert(sparse || (stats.max<=1 && stats.changed<=stats.pixels*.0005),label+' exceeded rounding tolerance')
}
