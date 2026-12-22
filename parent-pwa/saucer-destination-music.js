import {destinationScores} from './saucer-destination-scores.js'
import {terrainMusic,options,siteId,visitMode} from './saucer-tour-library.js'
import {itinerary} from './saucer-itinerary.js'
import {flightPhrase} from './saucer-flight-phrases.js'

// Pulse in gestures per minute. Compound time uses broad beats.
const settings={
  chamonix:[100,2,'Echo the horn',[60,42,40]],
  yosemite:[72,4,'Sweep slowly',[73,24,46]],
  'grand-canyon':[52,4,'Stretch the tune',[69,43,48]],
  'tulum-coast':[81,2,'Rock with the waves',[24,42,40]],
  stratosphere:[60,3,'Float in three',[0,46,48]],
  court:[72,2,'Two bold strokes',[40,42,45]],
  garden:[80,3,'Light steps',[40,45,12]],
  workshop:[72,2,'Short taps',[0,32,0]],
  arches:[60,4,'Trace an arch',[46,42,48]],
  gliht:[120,2,'Answer the flute',[40,42,73]],
  itza:[88,0,'Follow the walking tune',[60,42,48]],
  celestun:[50,1,'One sweep per bar',[40,42,46]]
}
export function musicKey(site){
  const id=siteId(site)
  if(Object.hasOwnProperty.call(terrainMusic,id))return terrainMusic[id]
  if(!site.heritage&&!String(site.id).startsWith('unesco-')&&site.kind!=='UNESCO')return
  if(visitMode(site)==='guided')return 'silence'
  return itinerary[id]||options(site)[0]
}
export function destinationMusic(site){
  const key=musicKey(site)
  if(!key)return
  const mode=visitMode(site)
  const base={key:String(site.id??site.catalogId),mode}
  if(key==='silence')return {...base,name:'Quiet visit',source:'silence',events:[],programs:[],duration:20,bpm:60}
  const original=flightPhrase(key)
  if(original)return {...base,...original,pulse:original.bpm}
  const score=destinationScores[key]
  const [pulse,meter,gesture,programs]=settings[key]
  return {...base,name:score.title,source:score.source,bpm:score.bpm,pulse,meter,gesture,programs,
    duration:score.duration/1000,category:'classical',
    events:score.events.map(([at,n,duration,channel,velocity])=>({at:at/1000,n,duration:duration/1000,channel,velocity}))}
}
