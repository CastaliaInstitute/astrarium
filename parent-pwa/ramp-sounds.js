// A soft rubber sole on a hollow step and a short two-part latch.
// Only shaped noise is used. Each sound follows a physical event on the ramp.
export function rampSounds(unlock){
  const events=[]
  for(const start of [0,250]){
    for(let friend=0;friend<3;friend++){
      for(let step=0;step<7;step++){
        events.push({at:start+friend*3.1+(18+step)/2.46,kind:'step',volume:[.52,.62,.8][friend]})
      }
    }
  }
  events.push({at:269.95,kind:'latch',volume:.65})
  events.sort((a,b)=>a.at-b.at)
  let last=-1
  const buffers={},playing=new Set()
  function build(ctx,kind){
    const latch=kind==='latch', rate=ctx.sampleRate
    const out=ctx.createBuffer(1,Math.ceil(rate*(latch?.44:.18)),rate)
    const data=out.getChannelData(0)
    let seed=317,slow=0,fast=0
    for(let i=0;i<data.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      const noise=seed/2147483648-1
      slow+=.032*(noise-slow)
      fast+=.38*(noise-fast)
      const t=i/rate
      const pulse=(dt,decay)=>dt<0?0:(1-Math.exp(-900*dt))*Math.exp(-decay*dt)
      data[i]=latch
        ? .34*(fast-slow)*pulse(t,46)+.92*slow*pulse(t-.105,21)
        : .65*slow*pulse(t,30)+.12*fast*pulse(t-.008,65)
    }
    return out
  }
  function stop(){
    for(const sound of playing)sound.stop()
    playing.clear()
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  return (time,enabled)=>{
    if(!enabled)stop()
    if(enabled && last>=0 && time>=last && time-last<=.61){
      const hit=events.find(e=>last<e.at && time>=e.at)
      if(hit){
        const ctx=unlock()
        if(ctx){
          const source=ctx.createBufferSource(),volume=ctx.createGain()
          source.buffer=buffers[hit.kind]??=build(ctx,hit.kind)
          volume.gain.value=hit.volume
          source.connect(volume).connect(ctx.destination)
          playing.add(source)
          source.onended=()=>{playing.delete(source);source.disconnect();volume.disconnect()}
          source.start()
        }
      }
    }
    last=time
  }
}
