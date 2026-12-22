// Facilitator-only controls. The projection has no text while a mission runs.
export const missions = {
  light: ['The Serpent of Light', 182, 249, 'Lula', 'Can a shadow change shape?', 'Stack three blocks like stairs on a pale cloth. Move a small lamp sideways. Let the child choose where to stop it.', 'Follow Lula with a finger. Move the lamp again. Which face of the blocks went dark? Leave the blocks for a new story.'],
  water: ['Water Beneath the Forest', 96, 114.9, 'Mimo', 'What can you see when water settles?', 'Set a shallow bowl of water on a tray. Look for a reflection. Touch the surface once and wait.', 'Try a different touch. Give the child time to notice the reflection returning. Leave the actual Sacred Cenote undisturbed.'],
  dogs: ['Two Dogs on the White Road', 120, 138.9, 'Bruno', 'What can a paw tell us?', 'Use a soft toy to offer a paw. Wait without asking for a response. Try a silent greeting of your own.', 'Let the child lead a greeting. The rescue dogs are story characters. Keep pretend play separate from approaching real animals.'],
  ball: ['The Traveling Ball', 144, 167.95, 'Pip', 'Where will the ball go?', 'Roll a soft ball across the floor. Pip listens for it to stop. Leave room to watch or take a turn.', 'Try a slower roll or a different direction. This cooperative rally is a story interpretation, not a reconstruction of the rules.'],
  all: ['Complete expedition', 0, 284, 'The crew', 'What would you revisit?', 'Includes the flight, cenote, dogs, ball court, carved skulls at the Tzompantli the sunset and a return to Nautilus. Choose a short mission to omit the skull imagery.', 'Let the child select a scene to revisit or play without the screen. The equinox lighting is illustrative.']
}
const cast = [
  ['Lula','Jade dragonfly · gold wings','Rushes ahead, notices a missing friend and returns. Dart, hover, then wait with wings open. Leave a breath before moving again.'],
  ['Pip','Indigo rabbit · red beret','Listens before speaking. Raise one ear, tilt the head, offer the tambourine and rest both paws. Let the child decide when the sound is gone.'],
  ['Mimo','Orange robot · teal visor','Wants to measure everything. Tilt toward the satchel, lift the lens, lower it and offer a hand. Pause over the unexpected.'],
  ['Bruno','Green coat · field hat','Hesitates at unfamiliar sounds. Lean back, follow Lula, then offer a paw. Trace a stone edge in the air with the brush held away from the site.'],
  ['Mar','Flowered blouse · long braid','Leads the visit. Wave, wait, point once and lower the arm. Show what to notice before explaining. Mar is fictional. Invite a local speaker to lead the language exchange.'],
  ['Sandy','Honey coat · folded ear','Stop, lift one paw and wait. Lower the paw before the other dog answers.'],
  ['Pied dog','Dark patches · upright ear','Dip the nose, wag and settle. Leave all four legs loose.']
]
const get = id => document.getElementById(id)
export function localVoices(lang) {
  const code = lang.split('-')[0]
  const preferred = code === 'es' ? ['Paulina','Mónica'] : ['Allison (Enhanced)','Allison','Samantha']
  function rank(v) {
    const i = preferred.indexOf(v.name)
    return (v.lang.replace('_','-').toLowerCase() === lang.toLowerCase() ? 0 : 100) +
      (i >= 0 ? i : v.default ? 5 : 10)
  }
  return (window.speechSynthesis?.getVoices?.() || []).filter(v =>
    v.localService === true && v.lang.toLowerCase().split(/[-_]/)[0] === code
  ).sort((a,b)=>rank(a)-rank(b))
}
export function openDesk(start, recordings, naut, choir) {
  const panel=get('desk'), pick=get('mission'), language=get('language'), voices=get('voices')
  const test=get('test'), note=get('voice-note'), travel=get('travel')
  if(location.protocol!=='file:')get('downloads').hidden=false
  const synth=window.speechSynthesis
  let preview, audio = new Audio()
  function stop(){
    naut.hush()
    choir.stop()
    if(preview){preview=null;synth?.cancel()}
    audio.pause()
  }
  for (const [id,[title]] of Object.entries(missions)) pick.add(new Option(title,id))
  const initial=new URLSearchParams(location.search)
  if(Object.hasOwn(missions,initial.get('mission')))pick.value=initial.get('mission')
  if(['en','es','yua','sing','live','silent'].includes(initial.get('lang')))language.value=initial.get('lang')
  function describe(){
    const [, , ,lead,question,before,after]=missions[pick.value]
    get('question').textContent=lead+' · '+question
    get('before').textContent=before
    get('after').textContent=after
    travel.parentElement.hidden=pick.value==='all'
  }
  pick.onchange=describe
  describe()
  for(const [name,costume,action] of cast){
    const p=document.createElement('p'),title=document.createElement('strong')
    title.textContent=name+' · '+costume
    p.append(title,document.createElement('br'),action)
    get('cast-notes').append(p)
  }
  function refresh(){
    const code=language.value, prior=voices.value
    get('ship-talk').disabled=get('hear-ship').disabled=code==='silent'
    const song=get('crew-song')
    if (!song.disabled) song.dataset.preference=String(song.checked)
    song.disabled=['silent','live','sing'].includes(code)
    song.checked=song.disabled?code==='sing':song.dataset.preference!=='false'
    get('hear-song').disabled=['silent','live'].includes(code)

    const available=['sing','silent','live'].includes(code)?[]:localVoices({es:'es-MX',en:'en-US',yua:'yua-MX'}[code])
    voices.replaceChildren()
    for(const v of available)voices.add(new Option(v.name+' · '+v.lang,v.voiceURI))
    if(available.some(v=>v.voiceURI===prior))voices.value=prior
    voices.hidden=!available.length
    test.disabled=!available.length && code!=='yua'
    note.textContent=code==='sing'?'Pip, Mimo and Bruno sing. Listen, then echo a phrase or let it fade.':code==='live'?'Only Nautilus speaks. Leave the narration to a live reader.':code==='silent'?'No recorded or synthesized speech.':
      code==='yua'?'Two recordings by Aaron Tamay. Other cues need a local Yucatec Maya voice or a live reader.':
      available.length?'Local voices only. Try one before starting.':'No local match. Use a live reader or install a voice and reopen.'
  }
  const selected=()=>voices.hidden ? null : synth?.getVoices().find(v=>v.voiceURI===voices.value && v.localService)
  language.onchange=()=>{stop();refresh()}
  voices.onchange=()=>{stop();note.textContent='Try this voice before starting.'}
  synth?.addEventListener?.('voiceschanged',()=>{if(panel.open)refresh()})
  get('hear-song').onclick=()=>{stop();choir.preview()}
  get('hear-ship').onclick=()=>{stop();naut.preview()}
  test.onclick=()=>{
    stop()
    const v=selected()
    if(!v && language.value==='yua'){
      audio.src=recordings.maaya
      audio.play().then(()=>note.textContent='Playing the recorded language name.').catch(()=>note.textContent='Playback failed. Try a live reader.')
      return
    }
    if(!v)return
    const line=preview=new SpeechSynthesisUtterance({en:'Can you follow the light with your finger?',es:'¿Pueden seguir la luz con un dedo?',yua:'Maaya t’aan'}[language.value])
    line.voice=v;line.lang=v.lang;line.rate=.91
    note.textContent='Testing '+v.name+'…'
    line.onend=()=>{if(preview===line)note.textContent='Preview finished. Check that you heard '+v.name+'.'}
    line.onerror=()=>{if(preview===line)note.textContent='Voice unavailable. Choose another or read live.'}
    synth.speak(line)
  }
  panel.oncancel=e=>e.preventDefault()
  get('begin').onclick=()=>{
    stop()
    panel.close()
    start(pick.value, language.value, selected(), travel.checked)
  }
  function open(){panel.showModal();refresh();panel.scrollTop=0}
  open()
  return open
}
