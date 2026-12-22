import * as T from './vendor/three.module.js'

// The first eight bars of the theme, melody only, divided into four calls.
// Mozart K.265, Breitkopf & Härtel, Leipzig 1878. Final notes ring out.
export const calls = [
  { at: 2.45, name:'welcome', keys:[0,0,4,4], beat:.36, strength:.92 },
  { at: 11.6, name:'waiting', keys:[5,5,4], beat:.45, strength:.68 },
  { at: 36.5, name:'approach', keys:[3,3,2,2], beat:.38, strength:.72 },
  { at: 62, name:'farewell', keys:[1,1,0], beat:.47, strength:.84 },
  { at: 254.65, name:'welcome back', keys:[0,0,4,4], beat:.36, strength:.87 },
  { at: 260.9, name:'last aboard', keys:[5,5,4], beat:.45, strength:.7 },
  { at: 281.7, name:'together', keys:[1,1,0], beat:.45, strength:.65 },
]
const scale = [0,2,4,5,7,9]

// Free vibration of a tuned wooden bar. The upper modes decay first.
// Render once per key at the actual output sample rate. No samples or network.
export function woodenBar(rate, key){
  const hz=261.625565*Math.pow(2,scale[key]/12)
  const data=new Float32Array(Math.ceil(rate*1.45))
  for(let i=0;i<data.length;i++){
    const t=i/rate, a=t*hz*2*Math.PI
    const tone=Math.sin(a)*Math.exp(-5.4*t)+.31*Math.sin(4*a)*Math.exp(-20*t)+
      .15*Math.sin(9.85*a)*Math.exp(-48*t)+.08*Math.sin(2.63*a)*Math.exp(-90*t)
    data[i]=.31*tone*(1-Math.exp(-850*t))*Math.min(1,(data.length-1-i)/128)
  }
  return data
}

export function shipVoice(boat) {
  const hull = boat.ship.getObjectByName('Upper hull')
  const keys = []
  const bank = new T.Group()
  bank.name='Nautilus • singing wood'
  hull.parent.add(bank)
  const brass = new T.MeshStandardMaterial({color:0xe9ae59,metalness:.52,roughness:.44})
  const pin = new T.SphereGeometry(.009,10,8)
  for(let n=0;n<6;n++){
    const mount=new T.Group()
    const x=-.70+n*.126
    const z=-1.33*Math.sqrt(1-((x-.18)/2.23)**2)
    mount.position.set(x,.037,z-.015)
    mount.rotation.y=Math.atan(1.33**2*(.18-x)/(2.23**2*-z))
    bank.add(mount)
    const h=.26-.017*n
    const cradle=new T.Mesh(new T.BoxGeometry(.12,h+.017,.032),
      new T.MeshStandardMaterial({color:0x4d2920,metalness:.23,roughness:.58}))
    cradle.position.z=.017
    mount.add(cradle)
    const mat=new T.MeshStandardMaterial({color:n%2?0x954629:0xb96331,roughness:.62,emissive:0xffa239})
    const bar=new T.Mesh(new T.BoxGeometry(.096,h,.042),mat)
    bar.name='Marimba bar '+n
    mount.add(bar)
    for(const side of [-1,1]){
      const stud=new T.Mesh(pin,brass)
      stud.position.set(0,side*h*.29,-.021)
      bar.add(stud)
    }
    keys.push(bar)
  }
  const windows=new Set()
  boat.ship.traverse(o=>{
    if(o.material?.emissive?.getHex()===0x104449)windows.add(o.material)
  })
  let ctx, bus, enabled=false, active, clock=0, previous=-1
  const playing=new Set(), sounds=[]
  function unlock(){
    if(!window.AudioContext)return
    if(!ctx){
      ctx=new AudioContext()
      bus=ctx.createGain()
      bus.connect(ctx.destination)
      for(let i=0;i<6;i++){
        const samples=woodenBar(ctx.sampleRate,i)
        const buf=ctx.createBuffer(1,samples.length,ctx.sampleRate)
        buf.copyToChannel(samples,0)
        sounds.push(buf)
      }
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{})
    return ctx
  }
  function hush(){
    if(ctx){
      for(const s of playing){
        s.gain.gain.setTargetAtTime(0,ctx.currentTime,.009)
        s.node.stop(ctx.currentTime+.045)
      }
    }
    playing.clear()
    active=null
  }
  function speak(call,preview=false){
    hush()
    active=call
    clock=performance.now()/1000
    if(!ctx || (!enabled && !preview))return
    const now=ctx.currentTime+.02
    call.keys.forEach((key,i)=>{
      const node=ctx.createBufferSource(), gain=ctx.createGain()
      node.buffer=sounds[key]
      gain.gain.value=call.strength*(i%2 ? .85 : 1)
      node.connect(gain).connect(bus)
      const strike={node,gain}
      playing.add(strike)
      node.onended=()=>{playing.delete(strike);node.disconnect();gain.disconnect()}
      node.start(now+i*call.beat)
    })
  }
  function pose(call,age){
    let glow=0
    keys.forEach((bar,key)=>{
      let energy=0
      call?.keys.forEach((k,i)=>{
        const t=age-i*call.beat
        if(k===key && t>=0)energy+=Math.exp(-7*t)*(1-Math.exp(-130*t))
      })
      bar.material.emissiveIntensity=.055+energy*2.6
      bar.position.z=-.039*energy
      bar.rotation.x=.16*energy
      glow=Math.max(glow,energy)
    })
    for(const m of windows)m.emissiveIntensity=.38+.9*glow
    for(const lens of boat.headlights)lens.material.emissiveIntensity=1.25+glow
  }
  const raycaster=new T.Raycaster()
  function answer(event,camera){
    if(!enabled || !bank.visible || !boat.ship.visible)return false
    raycaster.setFromCamera({x:2*event.clientX/innerWidth-1,y:1-2*event.clientY/innerHeight},camera)
    if(!raycaster.intersectObjects(bank.children,true).length)return false
    unlock()
    if(!active || performance.now()/1000-clock>1.7)speak(calls[1])
    return true
  }
  function frame(time,run,muted,auto=true){
    bank.visible=auto?(time<18.6 || time>58.84):(time<26 || time>58.84)
    if(!run || muted){
      if(active)hush()
      pose(null,0)
    }else{
      if(auto && previous>=0 && time>=previous && time-previous<=.61){
        const cue=calls.find(c=>previous<c.at && time>=c.at)
        if(cue)speak(cue)
      }
      if(active){
        const age=performance.now()/1000-clock
        pose(active,age)
        if(age>2.15)active=null
      }else pose(null,0)
    }
    previous=time
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hush()})
  window.addEventListener('pagehide',hush)
  return {unlock,frame,hush,answer,call:speak,preview(){unlock();speak(calls[0],true)},
    enable(on){hush();enabled=on;if(on)unlock()},
    get active(){return active?.name},
    get listening(){return active ? Math.sin(Math.PI*Math.min(1,(performance.now()/1000-clock)/1.8))**2 : 0}}
}
