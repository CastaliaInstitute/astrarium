// Short mono sample banks, recorded from the project's GeneralUser GS bank.
// Each entry is the first pitch and the number of minor-third steps sampled.
const ranges={0:[42,15],11:[51,12],12:[51,12],24:[42,14],32:[27,12],40:[54,13],
  42:[33,13],43:[27,12],45:[39,14],46:[39,16],48:[36,16],60:[42,14],68:[60,11],
  69:[54,12],71:[51,13],73:[60,11],75:[60,11]}
const decoded=new Map(),loading=new Set()
export function prepareInstruments(audio,theme){
  if(!audio.decodeAudioData)return
  for(const program of theme.programs){
    if(!ranges[program]||loading.has(program)||decoded.has(program))continue
    loading.add(program)
    fetch(new URL('./flight-music/'+program+'.ogg',import.meta.url))
      .then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()})
      .then(data=>audio.decodeAudioData(data)).then(buffer=>{
        if(decoded.size>=7)decoded.delete(decoded.keys().next().value)
        decoded.set(program,buffer)
      }).catch(()=>{}).finally(()=>loading.delete(program))
  }
}
export function sampledVoice(audio,program,n,at,duration,env){
  const buffer=decoded.get(program)
  if(!buffer)return false
  const [low,count]=ranges[program]
  const index=Math.max(0,Math.min(count-1,Math.round((n-low)/3)))
  const rate=2**((n-low-index*3)/12)
  const source=audio.createBufferSource()
  source.buffer=buffer
  source.playbackRate.value=rate
  source.connect(env)
  // Never let a long held note run into the next recorded pitch.
  source.start(at,index*3.2,3.195)
  source.stop(at+Math.min(3.195/rate,duration+.12))
  source.onended=()=>{source.disconnect();env.disconnect()}
  return true
}
