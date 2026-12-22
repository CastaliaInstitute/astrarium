// Local Web Audio instrument for the Android phone bridge.
const frequency=n=>440*2**((n-69)/12)
export function installPhoneSynth(){
 if(document.getElementById('phone-synth'))return
 let audio,master,enabled=false,volume=.35
 const voices=new Map(),bend=new Map(),pedal=new Map(),buses=new Map()
 let restore=false
 try{restore=sessionStorage.getItem('phone-sound')==='on'}catch{}
 const panel=document.createElement('section')
 panel.id='phone-synth'
 panel.style.cssText='position:fixed;top:8px;left:8px;z-index:2147483000;font:14px system-ui;color:#fff1d7;background:#10283a;border:1px solid #547886;border-radius:10px;padding:7px;max-width:94vw'
 panel.innerHTML='<button type="button" data-toggle>Local sound</button><div hidden data-panel style="padding:8px"><button type="button" data-enable>Enable sound</button> <label>Volume <input data-volume type="range" min="0" max="100" value="35"></label><p data-status role="status">Sound is off.</p><label>Touch instrument <select data-role><option>Keyboard</option><option>Guitar</option><option>Wind</option><option>Drum pad</option></select></label><div data-keys style="display:flex;gap:3px;margin-top:8px"></div></div>'
 document.body.append(panel)
 const q=s=>panel.querySelector(s),status=s=>q('[data-status]').textContent=s
 function setup(){
  if(!audio){
   audio=new AudioContext({latencyHint:'interactive'})
   master=audio.createGain()
   const limiter=audio.createDynamicsCompressor()
   master.gain.value=volume*.55
   master.connect(limiter);limiter.connect(audio.destination)
  }
  return audio.resume()
 }
 async function enable(){
  try{
   await setup();enabled=true
   try{sessionStorage.setItem('phone-sound','on')}catch{}
   q('[data-enable]').textContent='Mute sound';status('Local synthesis is on.')
  }
  catch{status('Audio could not start. Tap Enable sound to retry.')}
 }
 function release(key,immediate=false){
  const voice=voices.get(key)
  if(!voice)return
  voices.delete(key)
  const t=audio.currentTime
  voice.gain.gain.cancelScheduledValues(t)
  voice.gain.gain.setTargetAtTime(.0001,t,immediate?.006:.055)
  for(const node of voice.nodes)try{node.stop(t+(immediate?.035:.32))}catch{}
 }
 function silence(prefix=''){
  for(const key of [...voices.keys()])if(key.startsWith(prefix))release(key,true)
 }
 function bus(port){
  if(!buses.has(port)){
   const gain=audio.createGain()
   gain.connect(master)
   buses.set(port,{gain,volume:127,expression:127,breath:127})
  }
  return buses.get(port)
 }
 function note(source,channel,n,v,role){
  if(!enabled||!audio||audio.state!=='running')return
  const key=source+'|'+channel+'|'+n
  release(key,true)
  if(voices.size>=32)release(voices.keys().next().value,true)
  const t=audio.currentTime,gain=audio.createGain(),nodes=[]
  gain.connect(bus(source+'|'+channel).gain)
  const drum=role==='Drum pad'||channel===9
  const pluck=role==='Guitar'
  const base=frequency(n)*2**((bend.get(source+'|'+channel)||0)/12)
  const osc=(type,hz,level)=>{
   const o=audio.createOscillator(),g=audio.createGain()
   o.type=type;o.frequency.value=hz;g.gain.value=level
   o.connect(g);g.connect(gain);o.start(t)
   o.onended=()=>{o.disconnect();g.disconnect()}
   nodes.push(o);return o
  }
  if(drum){
   const o=osc('sine',n===36?150:220+((n%8)*35),.8)
   o.frequency.setTargetAtTime(n===36?48:95,t,.035)
   const len=Math.floor(audio.sampleRate*.18),buffer=audio.createBuffer(1,len,audio.sampleRate)
   const data=buffer.getChannelData(0)
   for(let i=0;i<len;i++)data[i]=(Math.random()*2-1)*(1-i/len)
   const noise=audio.createBufferSource();noise.buffer=buffer;noise.connect(gain);noise.start(t);nodes.push(noise)
   noise.onended=()=>noise.disconnect()
  }else if(pluck){
   for(const [h,l] of [[1,.65],[2,.22],[3,.12],[4,.06]])osc('sine',base*h,l)
  }else if(role==='Wind'){
   osc('sine',base,.78);osc('sine',base*2,.12);osc('sine',base*3,.04)
  }else{
   osc('triangle',base,.72);osc('sine',base*2,.18);osc('sine',base*3,.06)
  }
  const peak=Math.max(.001,v/127)
  gain.gain.setValueAtTime(.0001,t)
  gain.gain.exponentialRampToValueAtTime(peak,t+.008)
  if(drum||pluck)gain.gain.exponentialRampToValueAtTime(.0001,t+(drum?.28:1.5))
  else gain.gain.setTargetAtTime(peak*.75,t+.035,.09)
  voices.set(key,{gain,nodes,role,base,bend:bend.get(source+'|'+channel)||0})
  if(drum||pluck){
   const timer=drum?350:1650
   setTimeout(()=>{if(voices.get(key)?.gain===gain)release(key,true)},timer)
  }
 }
 function receive(bytes,source='Bridge',role=''){
  if(!bytes||bytes.length<3)return
  const [s,a,b]=bytes,channel=s&15,type=s&240,port=source+'|'+channel
  const key=port+'|'+a
  if(type===144&&b>0)note(source,channel,a,b,role)
  else if(type===128||(type===144&&b===0)){
   if(pedal.get(port)){const voice=voices.get(key);if(voice)voice.held=true}
   else release(key)
  }else if(type===176&&(a===7||a===11||a===2)){
   if(audio){
    const channelBus=bus(port)
    if(a===7)channelBus.volume=b
    else if(a===11)channelBus.expression=b
    else channelBus.breath=b
    channelBus.gain.gain.setTargetAtTime(
     channelBus.volume*channelBus.expression*channelBus.breath/(127**3),audio.currentTime,.015)
   }
  }else if(type===176&&a===64){
   pedal.set(port,b>=64)
   if(b<64)for(const [k,v] of voices)if(k.startsWith(port+'|')&&v.held)release(k)
  }else if(type===176&&(a===120||a===123))silence(port+'|')
  else if(type===224){
   const semitones=(((b<<7)|a)-8192)/8192*2
   bend.set(port,semitones)
   for(const [k,v] of voices)if(k.startsWith(port+'|')&&v.role!=='Drum pad'&&channel!==9){
    for(const node of v.nodes)if(node.frequency)node.frequency.setTargetAtTime(
     node.frequency.value*2**((semitones-(v.bend||0))/12),audio.currentTime,.01)
    v.bend=semitones
   }
  }
 }
 window.addEventListener('astrarium-midi',e=>receive(e.detail,e.source,e.role))
 window.addEventListener('astrarium-midi-disconnect',e=>{
  const prefix=e.detail+'|'
  silence(prefix)
  for(const [port,b] of buses)if(port.startsWith(prefix)){b.gain.disconnect();buses.delete(port)}
 })
 window.addEventListener('pagehide',()=>{silence();audio?.close().catch(()=>{})},{once:true})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)silence()})
 q('[data-toggle]').onclick=()=>{
  q('[data-panel]').hidden=!q('[data-panel]').hidden
 }
 q('[data-enable]').onclick=()=>{
  if(enabled){
   enabled=false;silence()
   try{sessionStorage.setItem('phone-sound','off')}catch{}
   q('[data-enable]').textContent='Enable sound';status('Sound is off.')
  }
  else enable()
 }
 q('[data-volume]').oninput=e=>{volume=Number(e.target.value)/100;if(master)master.gain.value=volume*.55}
 if(restore){
  status('Tap to resume local sound.')
  document.addEventListener('pointerdown',()=>enable(),{once:true,capture:true})
 }
 const keys=q('[data-keys]')
 ;[60,62,64,65,67,69,71,72].forEach((n,i)=>{
  const b=document.createElement('button')
  b.type='button';b.textContent=['C','D','E','F','G','A','B','C'][i]
  b.style.cssText='touch-action:none;padding:8px;min-width:30px'
  const down=async e=>{e.preventDefault();b.setPointerCapture(e.pointerId);if(!enabled)await enable();note('Touch',0,n,100,q('[data-role]').value)}
  b.onpointerdown=down
  b.onpointerup=b.onpointercancel=()=>release('Touch|0|'+n)
  keys.append(b)
 })
}
