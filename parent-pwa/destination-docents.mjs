// Fictional hosts stay with their place across stories and repeat visits.
export const mar = {name:'Mar', greeting:'¡Hola! I’m Mar.', spanish:'¡Hola! Soy Mar.', puppet:'mar'}
const hosts = new Map([
  ['badaling','Mei','Follow the wall with your finger. Up the hill and down again.'],
  ['great-wall-mutianyu','Jun','Can you spot a tower? Let’s look for another.'],
  ['great-pyramid','Nour','Put your fingertips together. A pyramid has a point like that.'],
  ['taj-mahal','Tara','Round your arms over your head like the dome.'],
  ['eiffel-tower','Luc','Start wide at the bottom. Bring your hands together at the top.'],
  ['big-ben','Bea','Stretch out your arms like the hands of a clock.'],
  ['statue-of-liberty','Jo','Hold one hand high like the torch.'],
  ['hanauma-bay','Kai','Let your hands swim like little fish.'],
  ['london','Kit','Trace a bend in the river.'],
  ['new-york','Max','Reach up like a tall building.'],
  ['tokyo','Hana','Open your arms wide. What a big city!'],
  ['sydney','Ella','Rock gently like a boat in the harbour.'],
  ['cape-town','Zola','Hold your hand flat like the top of Table Mountain.'],
  ['denver','Sam','Make a row of mountain peaks with your fingers.'],
  ['pacific','Mo','Let one hand rise and fall like a wave.'],
  ['cape-canaveral','Mae','Crouch down. Stretch up like a rocket.'],
  ['mercury','Sol','Run two fingers quickly around a pretend sun.'],
  ['venus','Alba','Hide your face behind a cloud of fingers.'],
  ['earth','Robin','Can you find the blue water?'],
  ['mars','Rosa','I drive a little rover. Roll your fists like my wheels.'],
  ['jupiter','Juno','Sweep your finger across a stripe.'],
  ['saturn','Iris','Make a ring with your arms. Can you tilt it?'],
  ['uranus','Axel','Tip your head to one side. This planet spins on its side.'],
  ['neptune','Gale','Blow a little puff of wind.'],
  ['m31','Lyra','Curl your finger into a spiral.'],
  ['m33','Vega','Start in the middle and spiral out.'],
  ['lmc','Nila','Spread your fingers like a cloud of stars.'],
  ['m87','Ray','Open your hands into a big round ball of stars.']
].map(([id,name,prompt],i)=>[id,{name,greeting:'Hi, I’m '+name+'. '+prompt,voiceIndex:i}]))
hosts.set('chichen-itza',mar)

// Use property IDs, never list positions. The two name lists form a permutation
// for IDs 1–2304. Further blocks reuse the pairs with a distinct middle name.
const first='Ada Ari Asa Bay Bo Cleo Dara Eden Eli Emi Esme Fern Finn Gus Hana Ivo Jade Jin Jo Kai Kit Lea Lena Leo Lou Luz Mae Max Mia Milo Mina Mira Noa Noor Ola Pia Remy Rio Rosa Rue Sam Sol Tess Theo Uma Vivi Wren Zoe'.split(' ')
const last='Alder Apple Ash Aspen Bay Birch Bloom Brook Cedar Clay Cloud Clover Coral Crane Dawn Dove Echo Elm Finch Flint Fox Frost Glen Grove Hazel Hill Lake Leaf Maple Meadow Moon Moss Oak Olive Pine Rain Reed River Rowan Sage Sky Snow Star Stone Sun Vale Willow Wood'.split(' ')
const familiar=new Map([
  ['483','chichen-itza'],['86','great-pyramid'],['426','big-ben'],
  ['600','eiffel-tower'],['307','statue-of-liberty'],['252','taj-mahal'],['438','badaling']
])
const specials=new Map([
  ['1689',['Nell','Trace a big circle in the air. Now let’s look for curves in the ground.']],
  ['1466',['Teo','Can you make an arch with your arms? Look for one in the walls.']],
  ['150',['Orin','Imagine a quiet cave. Let’s listen together.']],
  ['492',['Lina','Follow the edges of the roofs. Up one step, then another.']]
])
const observations=[
  [/memorial|genocide|slave|slavery|auschwitz|war grave|concentration camp|prison/i,'Let’s take a quiet moment together.'],
  [/cave|cavern|grotto/i,'Cup your hands together. Can you make a little dark space inside?'],
  [/volcan|mountain|mount |mounts |peak|mountains|sierra |alps/i,'Trace the high places with your finger. Now find a low place.'],
  [/forest|woodland|jungle/i,'Stretch up like a tree. Let your fingers be the leaves.'],
  [/island|reef|coast|bay\b|lagoon|sea\b|fjord/i,'Make a wave with your hand. Where does the water meet the land?'],
  [/river|stream|canal|delta|lake|wetland/i,'Draw a winding line in the air like flowing water.'],
  [/wall|fortress|castle|fortifications/i,'Follow a wall with your finger. Where does it turn?'],
  [/garden|botanical/i,'Curl up like a bud. Open your fingers slowly.'],
  [/tower|cathedral|temple|mosque|church|palace/i,'Look up high. Trace the shape of the roof in the air.'],
  [/town|city|village|historic cent/i,'Imagine walking here. Which way would you go?'],
  [/rock art|paintings|petroglyph/i,'Look for a shape. Can you draw it in the air?']
]
const fallback=[
  'Pick a colour. Can you spot it in two places?',
  'Let your eyes travel from one side to the other. Where do they stop?',
  'Choose one tiny detail. Show me where it is.',
  'Find a light place. Can you find a darker one?',
  'Draw a shape you see with one finger.',
  'Let’s look quietly together. What did you notice?'
]
export function heritageDocent(site){
  const id=String(site.id)
  if(!/^[1-9]\d*$/.test(id))throw new Error('Missing UNESCO property ID')
  const known=hosts.get(familiar.get(id))
  if(known===mar)return {...mar,greeting:mar.greeting+' Follow the light down the steps with one finger.'}
  if(known)return known
  const n=Number(id)-1
  const pair=(n*997+101)%(first.length*last.length)
  const block=Math.floor(n/(first.length*last.length))
  let middle=''
  for(let k=block;k>0;k=Math.floor((k-1)/first.length))middle+=' '+first[(k-1)%first.length]
  const [name,prompt]=specials.get(id)??[
    first[pair%first.length]+middle+' '+last[Math.floor(pair/first.length)],
    observations.find(([pattern])=>pattern.test(site.name))?.[1]??fallback[n%fallback.length]
  ]
  return {name,greeting:'Hi, I’m '+name+'. '+prompt,voiceIndex:n}
}

export function docentFor({planet,target,site}){
  if(site)return heritageDocent(site)
  if(target?.type==='unesco')return heritageDocent(target)
  if(target?.type==='exoplanet')return
  if(target?.id==='coordinates'){
    if(Math.abs(target.latitude-40.35424)<.00001 && Math.abs(target.longitude-116.00684)<.00001)return hosts.get('badaling')
    return
  }
  return hosts.get(target?.id??planet)
}

export function attachDocent(preview){
  const button=document.createElement('button')
  button.type='button'
  const transcript=document.createElement('span')
  transcript.style.display='block'
  transcript.setAttribute('aria-live','polite')
  preview.after(button,transcript)
  const synth=window.speechSynthesis
  let line
  function stop(){
    if(line){line=null;synth.cancel()}
  }
  function select(mission){
    stop()
    transcript.textContent=''
    const host=docentFor(mission)
    button.hidden=!host
    if(!host)return
    if(mission.site)transcript.textContent=host.greeting
    button.textContent='Meet '+host.name
    button.title='Fictional guide · Play greeting with an installed English voice'
    button.onclick=()=>{
      stop()
      const voices=synth?.getVoices().filter(v=>v.localService && /^en(-|$)/i.test(v.lang))??[]
      if(!voices.length){transcript.textContent=host.greeting;return}
      const utterance=line=new SpeechSynthesisUtterance(host.greeting)
      utterance.voice=voices[(host.voiceIndex??0)%voices.length]
      utterance.lang=utterance.voice.lang
      utterance.rate=.86
      utterance.onend=()=>{if(line===utterance)line=null}
      utterance.onerror=()=>{if(line===utterance){line=null;transcript.textContent=host.greeting}}
      synth.speak(utterance)
    }
  }
  return {select,stop}
}
