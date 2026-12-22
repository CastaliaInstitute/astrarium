// Vocal adaptation of the theme from Mozart K.265 (Breitkopf & Härtel, 1878).
// Each line is four written bars, with the two half notes held for two beats.
const A=[0,0,7,7,9,9,7]
const B=[5,5,4,4,2,2,0]
const C=[7,7,5,5,4,4,2]
export const melody=[A,B,C,C,A,B]
export const beat=.455
const tau=Math.PI*2
const profiles={
  pip:[1,810,1310,2960,.005],
  mimo:[1,480,1040,2470,.001],
  bruno:[.5,620,1090,2500,.006],
}
const smooth=x=>Math.max(0,Math.min(1,x))**2*(3-2*Math.max(0,Math.min(1,x)))
export function vocal(rate,part,line,half=0){
  const notes=melody[line].slice(half===2?4:0,half===1?4:7)
  const samples=new Float32Array(Math.ceil(rate*((half?4:8)*beat+.19)))
  const ensemble=part==='crew'
  for(const [index,who] of (ensemble?['pip','mimo','bruno']:[part]).entries()){
    const [octave,f1,f2,f3,vibrato]=profiles[who]
    const pitch=n=>261.625565*octave*2**(n/12)
    for(const [i,n] of notes.entries()){
      const hz=pitch(n), length=beat*(i===notes.length-1 && half!==1?2:1)
      const onset=Math.round(rate*(.012+beat*i+index*.016))
      // Voiced onset moves from a soft closed hum to an open vowel.
      const harmonics=[]
      let power=0
      for(let h=1;h*hz<Math.min(5400,.47*rate);h++){
        const peak=(f,w)=>1/(1+((hz*h-f)/w)**2)
        const weight=(.36+1.8*peak(f1,135)+1.25*peak(f2,190)+.64*peak(f3,260))/h**1.18
        harmonics.push(weight)
        power+=weight*weight
      }
      let phase=0
      for(let j=0;j<length*rate;j++){
        const t=j/rate
        const glide=(i?pitch(notes[i-1])/hz-1:-.023)*Math.exp(-t/.012)
        phase+=tau*hz/rate*(1+glide+vibrato*Math.sin(tau*(4.9+index*.24)*t)*smooth(t/.18))
        const open=smooth((t-.032)/.078)
        let v=0
        for(let k=0;k<harmonics.length;k++){
          v+=harmonics[k]*Math.sin(phase*(k+1))*(k?open:.8+.2*open)
        }
        const env=smooth(t/.038)*smooth((length-t)/(length>beat?.17:.055))
        samples[onset+j]+=v/Math.sqrt(power)*env*(ensemble?.096:.195)*(1-.15*t/length)
      }
    }
  }
  // Short, quiet early reflections soften the gaps between syllables.
  for(const delay of [.036,.061,.097]){
    const lag=Math.round(rate*delay)
    for(let i=lag;i<samples.length;i++)samples[i]+=samples[i-lag]*.103
  }
  return samples
}

// Short responses in spoken stories. Longer phrases in singing-led performances.
const answers=[
  [9.2,'pip',0,1],[27.5,'mimo',0,2],[46,'bruno',1],[64.8,'crew',1,2],
  [100.6,'mimo',2,1],[132.1,'bruno',3,2],[147.25,'pip',4,1],
  [156,'crew',4,2],[193.7,'pip',5],[215,'crew',0],[247,'crew',1,2],[277.55,'crew',1],
]
const leading=[
  [5.2,'pip',0],[15,'bruno',1],[27,'mimo',2],[43,'crew',3],[49,'pip',4],[64.5,'crew',5],
  [73,'pip',0],[85,'mimo',1],[96.5,'mimo',2],[105,'crew',3],
  [121,'bruno',4],[131,'crew',5],[145,'pip',0],[154,'bruno',1],[163,'crew',2],
  [185,'mimo',3],[195,'pip',4],[211,'crew',5],[221,'pip',0],[241,'crew',1],[269,'pip',0],[277.55,'crew',1],
]
export function singers(unlock) {
  let current, enabled=false, schedule=answers, previous=-1
  const buffers=new Map()
  function stop(){
    if(!current)return
    const {node,amp,ctx}=current
    amp.gain.setTargetAtTime(0,ctx.currentTime,.012)
    node.stop(ctx.currentTime+.06)
    current=null
  }
  function sing(part,line,half=0){
    const ctx=unlock()
    if(!ctx)return
    stop()
    const key=[part,melody[line].join(','),half].join('/')
    if(!buffers.has(key)){
      const pcm=vocal(24000,part,line,half)
      const buffer=ctx.createBuffer(1,pcm.length,24000)
      buffer.copyToChannel(pcm,0)
      buffers.set(key,buffer)
    }
    const node=ctx.createBufferSource(),amp=ctx.createGain()
    node.buffer=buffers.get(key)
    node.connect(amp).connect(ctx.destination)
    current={node,ctx,amp,part,start:ctx.currentTime,length:half?4:8}
    node.onended=()=>{if(current?.node===node)current=null;node.disconnect();amp.disconnect()}
    node.start()
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  window.addEventListener('pagehide',stop)
  return {
    stop,preview:()=>sing('crew',0),
    configure(on,lead,custom){stop();enabled=on;schedule=custom??(lead?leading:answers);previous=-1;if(on)unlock()},
    frame(time,run,busy){
      if(!run||busy)stop()
      else if(enabled && previous>=0 && time>=previous && time-previous<=.61){
        const cue=schedule.find(c=>previous<c[0]&&time>=c[0])
        if(cue)sing(...cue.slice(1))
      }
      previous=time
    },
    get voice(){return current?.part},
    mouth(id){
      if(!current || (current.part!=='crew'&&current.part!==id))return 0
      const u=(current.ctx.currentTime-current.start)/beat
      if(u<0 || u>=current.length)return 0
      return u%1<.14 && u<current.length-1?0:1
    }
  }
}
