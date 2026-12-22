import {buildSync} from 'esbuild'
import {musical} from './musical-investigations.mjs'
import {sounds} from './mission-samples.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {heritageDocent} from '../parent-pwa/destination-docents.mjs'
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'))
const sites=read('parent-pwa/heritage/catalog.json')
const descriptions=read('artifacts/nautilus-heritage/inspect/site-descriptions.json')
const sensitive=/auschwitz|genocide|extermination|slave trade|slavery|enslav|massacre|indentured|forced (labou?r|migration)|apartheid|convict sites|robben island|hiroshima|island of gorée|cambodian memorial|valongo wharf|funerary and memory sites|d-day landings|nuclear test|burial site|cemetery|burial mounds|mausoleum of the first|tumuli|royal tombs|imperial tombs|funerary tradition|tomb of|tombs of|tombstone|kofun group|mound-burial|human rights, liberation|punitive|slave route|aapravasi|colonies of benevolence|prison island|slave market|slave trading|forts and castles, volta|slave port|slave labour|deportation/i
// A place can suggest a tabletop investigation without claiming the prop is on site.
const specific={
  483:['light','El Castillo at sunset','Lula’s shadow follows her. Will the shadow of a still block stay put?','Keep the block still. Mar moves the light. Watch the illustrated triangles reach the serpent head. The blocks are an analogy.'],
  1689:['loop','the earthworks’ geometric enclosures','Nell traces a wide curve, then stops just short of her starting place.','Look at the shape from above. Compare the two ends without claiming every enclosure was closed.'],
  1466:['path','the San Antonio River and the five mission complexes','Teo unfolds a blue cloth. Bruno wants to follow it around a bend.','Trace the river on an approved view. Leave the missions in place.'],
  492:['stack','the stepped adobe homes at Taos Pueblo','Lina holds her hand at two heights. Lula lands high, then low.','Look at an approved exterior view only. Keep all building play on the table.'],
  150:['tunnel','the cave passages','Orin listens. A soft toy has disappeared behind a fold of cloth.','Let the child hide the toy and lead the second turn. Stay at the cave entrance in the story.'],
  438:['path','the wall winding over the hills','Mei’s finger climbs a ridge and pauses where the wall bends.','Follow one bend on the wall with a hand, then let the hand rest.'],
  86:['peak','the outline of a pyramid','Nour sees a point above two sloping sides. Can Bruno make that shape?','Compare the outline with the pyramid from a distance.'],
  600:['peak','the Eiffel Tower beside the Seine','Luc starts with his hands far apart. How can they meet high above him?','Look from the wide feet of the tower to its narrow top.'],
  252:['mirror','the paired sides of the Taj Mahal','Tara lifts one arm. Lula wonders what would go on the other side.','Notice the paired sides quietly from outside.'],
  307:['high','the raised torch','Jo raises one hand high. Can Lula reach that height?','Notice which hand is highest on the statue.'],
  426:['clock','the clock face on Elizabeth Tower','Bea holds her arms like clock hands. One begins to move.','Return to the clock face and follow one hand with your eyes.']
}
const puzzles={
 light:['A moving shadow','Where did the shadow go?','Flutter a hand above pale cloth. Pause.','Move a hand','Keep the lamp still. Move the hand sideways.','The shadow follows the hand.','Move the light','An adult moves a cool lamp sideways while the hand rests.','The shadow slides the other way.','Can you move the shadow while your hand stays still?','The adult moves only the light.','Pause the lamp and let the child start the next motion.'],
 loop:['Closing the curve','Can the two ends meet?','Sweep a finger in a slow circle and stop.','Round','Draw a big curve in the air. Invite a last little sweep.','The curve meets its beginning.','Corners','Trace three sides of a square on a cloth. Offer the last side.','One straight stroke closes the gap.','Where could a finger get out?','Leave a gap, find it, then close it.','Trace the shape again, leaving a gap in a different place.'],
 path:['Around the bend','Which way does the path turn?','Follow a bend in a folded cloth with one finger.','Over','Raise a fold across the route. Walk two fingers up and over it.','The fingers climb and come down.','Around','Lead two fingers around the end of the fold.','The fingers reach the far side without climbing.','Can you get there without going up?','Follow the edge around the fold.','Lower the fold slowly and try the same trip again.'],
 tunnel:['Out of sight','Where will our friend come out?','An adult slides a large soft toy behind a raised cloth. Let one ear peek out.','Straight through','Move the toy slowly behind the fold. Leave its nose visible at the far edge.','The nose appears first, then the whole toy.','Turn back','Pause halfway. Turn the toy around and slowly retrace the route.','It peeks out where it went in.','What if the toy turns around twice?','Two turns bring it back to its first direction.','Repeat with the cloth lowered so the entire trip is visible.'],
 stack:['High and low','Can two steps reach the same height?','Put a broad foam block beside a stack of two. Pat each top.','Build up','Offer one matching block to the lower side.','The two tops line up.','Take down','Lift the upper block from the taller side.','Both tops meet one level lower.','Can both towers be equal with one block left over?','Make two single blocks and set the third aside.','Lay a hand across the tops to feel the difference.'],
 peak:['A point in the sky','Can the two slopes meet?','Touch fingertips together over your head, then open them slowly.','Wide','Spread elbows apart while fingertips stay together.','The shape grows wider and lower.','Tall','Draw elbows closer while lifting joined fingertips.','The point reaches higher.','How can you make the top lower without opening a gap?','Keep fingertips touching and widen the elbows.','Make the shape with two fingers at table height.'],
 mirror:['A matching pair','Can you make the other half?','Face each other. Lift one palm and wait.','Up high','Raise a palm slowly. Invite the partner to meet it in the air.','The hands stop at the same height.','Out wide','Slide one palm sideways. Invite the other person to follow like a mirror.','The space between the hands stays nearly the same.','Can you change who leads without breaking the mirror?','Pause together, then let the other partner start.','Rest both hands and repeat with a smaller gesture.'],
 high:['A place to land','Where will Lula land?','Hold one palm high and one low. Flutter fingers toward one.','High','Lift the fluttering hand until it touches the high perch.','Lula settles above the other palm.','Low','Lower the fluttering hand to the lower perch.','Lula settles below the other palm.','Can you change which perch is higher without moving Lula?','Move the empty palm past the occupied one.','Bring the palms close together before repeating.'],
 clock:['Turning hands','Can one arm move while the other rests?','Hold one arm still and sweep the other gently.','Together','Bring the moving hand beside the resting one.','The two hands point the same way.','Apart','Sweep the moving hand away to the opposite side.','The fingers point in opposite directions.','How can both hands point down?','Take turns moving each hand down.','Try with fingers on the table.'],
 water:['Still and moving','What makes the ripples stop?','An adult taps a taut blue cloth once. Watch it settle.','One touch','Tap once near the middle, then lift the hand.','A small wave fades away.','Many touches','Tap again before the cloth settles, then pause.','New ripples appear until the tapping stops.','Can you make the surface still without holding it?','Stop tapping and wait.','Watch one edge until it stops moving.'],
 tree:['A branching trail','Which tips share a stem?','Spread your fingers slowly like branches.','Outward','Trace from the wrist to a fingertip.','One path ends at a tip.','Inward','Start at a different fingertip and trace to the wrist.','Both paths share the same wrist.','Can you travel between two fingertips without jumping?','Trace back through the palm and out again.','Show just two fingers and try again.'],
 rhythm:['Sound and stillness','Can you hear the quiet space?','Pat a cushion once. Wait for a look, a pat or stillness.','Soft','Brush the cushion gently and stop.','The brushing fades into quiet.','Firm','Press a palm down once and lift it away.','There is a short thump, then quiet.','Can a hand move without making a sound?','Move above the cushion without touching it.','Offer a silent turn with a wave.'],
 balance:['A steady crossing','Where can the bridge rest?','Lay a wide foam plank across two low foam supports.','Near','Bring the supports together under the plank.','Both ends have support.','Far','An adult moves one support beyond the plank. Keep the plank in hand.','The end no longer reaches. Slide the support back.','Can a shorter plank cross the same gap?','Compare the length with the gap and move the blocks inward if needed.','Let the child feel both contact points.'],
 surface:['Two textures','Which surface did you feel?','Offer smooth cloth and a ribbed towel side by side.','Smooth','Slide a palm along the smooth cloth. Offer the same cloth again beside the towel.','The palm glides over the matching surface.','Ridges','Move a finger slowly across the ribs. Then follow one rib.','The bumps feel different across and along the ridges.','Can you find the same texture after the cloths trade places?','Feel both again and match by touch.','Keep both cloths visible and offer a second look.'],
}
const rules=[
 ['balance',/\b(bridges?|aqueducts?|viaducts?)\b/i],
 ['tunnel',/\b(caves?|caverns?|tunnels?|underground|grottoes|mines?)\b/i],
 ['tree',/\b(forests?|rainforests?|woodlands?|trees?|mangroves?|jungles?|gardens?)\b/i],
 ['water',/\b(lakes?|seas?|reefs?|islands?|wetlands?|bays?|coasts?|marine|waterfalls?|oceans?|lagoons?|fjords?|water|glaciers?)\b/i],
 ['path',/\b(roads?|canals?|routes?|rivers?|valleys?|railways?|trails?|paths?|walls?|streets?|channels?)\b/i],
 ['peak',/\b(mountains?|volcanoes?|volcanic|peaks?|alps|mount|pyramids?|hills?)\b/i],
 ['high',/\b(towers?|cliffs?|skyscrapers?|lighthouses?|birds?|heights?|waterbirds?)\b/i],
 ['loop',/\b(rings?|circles?|circular|enclosures?|fortifications?|fortified|stadium|walled|amphitheatre)\b/i],
 ['surface',/\b(textiles?|rock|stone|sandstone|paintings?|carvings?|mosaics?|art|silk|sand|fossils?|wooden)\b/i],
 ['mirror',/\b(palaces?|symmetry|façades?|temples?|dome|cathedrals?|churches|church|mosques?|monasteries|monastery|abbey|basilica|shrines?)\b/i],
 ['stack',/\b(terraces?|houses?|buildings?|architecture|castles?|settlements?|cities|city|towns?|villages?|urban|ruins?|forts?)\b/i],
 ['rhythm',/\b(music|radio station|theatres?|opera|mills?|dance|theaters?)\b/i]
]
const curated=[
 ['path','the route of water through the landscape','1207 1577 899 1432'],
 ['tree','growth from a central stem','1209 1563 1007 1121 930 1641 1118 1526'],
 ['path','movement across the landscape','1808 1589 1448 156 1540 749 475 227 284 928 955 1035 151 839 1174 967 1046 932 1571 1265 1545 1099 763 1044'],
 ['surface','a contrast in natural textures','1693 1505 447 966 71 1735 448 1248 1152 1343 449 1709 1382 1619 1623 1713'],
 ['high','changes in height along the skyline','701 1335 1299 859 1234 421 803 334'],
 ['path','the edges of the settlement or precinct','65 1008 1518 37 393 1502 184 849 560 1328 330 1716 89 550 828 569 1067 675 905 1733 743 229 1561 1731 1389 1671 193 1474 299 541 1718 1631 1533'],
 ['mirror','a pair of forms in a reviewed exterior view','927 1196 1239 1447 678 1097 980 1278 648 1702 1498 1636 1321 1052 832'],
 ['rhythm','a repeated motion in a workshop','1602 984 556 1464 203 1484'],
 ['tunnel','the idea of an underground passage','1215 1478 1610 951 130'],
 ['water','a water surface','1446 485 1751 387 1722 554'],
 ['loop','a curve seen from above','848 1435 373 700 1240'],
 ['clock','turning toward the sky','1594 1338'],
 ['balance','the span of the bridge','371']
]
function plan(site){
 const id=site.id,host=heritageDocent(site).name,desc=descriptions[id]||{}
 const base={id,site:site.name,country:site.countries.join(', '),host,model:site.models.length>0}
 if(["1280","977","744","558","12","1593","579","1581","1339"].includes(id)||sensitive.test([site.name,desc.description,desc.why].join(' ')))return {...base,status:'Hold for review',theme:'Quiet visit',focus:'Adult review of history and age suitability required.',opening:'No automatic child visit. An adult may skip this stop or prepare a separate, locally reviewed remembrance activity.',choices:[]}
 const custom=specific[id]
 const chosen=curated.find(([, ,ids])=>ids.split(' ').includes(id))
 let key,focus,opening,close
 if(custom)[key,focus,opening,close]=custom
 else if(chosen)[key,focus]=chosen
 else for(const source of [site.name,desc.description||'',desc.why||'']){
   const hit=rules.find(([,re])=>re.test(source))
   if(hit){key=hit[0];focus=source.match(hit[1])[0];break}
 }
 const status=custom?'Hand planned':chosen?'Assigned idea':key?'Suggested match':'Needs a site cue'
 if(!key){key=['high','mirror','surface','rhythm'][Number(id)%4];focus='Choose a verified local detail before staging.'}
 const [theme,question,demo,a,doA,resultA,b,doB,resultB,stretch,solution,retry]=puzzles[key]
 const lead=({high:'Lula',light:'Lula',stack:'Mimo',rhythm:'Pip',mirror:'Pip',path:'Bruno',tunnel:'Bruno',peak:'Bruno',tree:'Lula',water:'Mimo',balance:'Mimo',clock:'Mimo',loop:'Pip',surface:'Bruno'})[key]
 return {...base,music:musical(base,key),status,theme,focus,lead,opening:opening||host+' welcomes '+lead+'. Show one approved detail from this place. '+lead+' tries the action first.',question,demo,choices:[{label:a,action:doA,result:resultA},{label:b,action:doB,result:resultB}],retry,stretch,solution,close:close||'Return to the same view. '+host+' repeats the gesture once, then lets the child lead or wave goodbye.'}
}
const plans=sites.map(plan)
assert.equal(new Set(plans.map(p=>p.id)).size,sites.length)
for(const p of plans){
 assert(p.host&&p.opening&&p.focus)
 if(p.status==='Hold for review'){assert.equal(p.choices.length,0);continue}
 assert(sounds[p.music.kind]&&p.music.release)
 assert(p.question&&p.retry&&p.stretch&&p.solution&&p.close&&p.demo)
 assert.equal(p.choices.length,2)
 assert.notEqual(p.choices[0].result,p.choices[1].result)
}
const out='artifacts/docents/'
fs.mkdirSync(out,{recursive:true})
fs.writeFileSync(out+'Mission-plans.json',JSON.stringify(plans,null,2))
for(const field of ['status','theme'])console.log(Object.fromEntries(Object.entries(Object.groupBy(plans,p=>p[field])).map(([k,v])=>[k,v.length])))
console.log(plans.filter(p=>!p.choices.length).map(p=>p.site).join(' • '))
assert(!plans.some(p=>p.status==='Needs a site cue'))
const adapter=buildSync({entryPoints:['parent-pwa/mission-midi.mjs'],bundle:true,format:'iife',globalName:'Inputs',write:false,minify:true}).outputFiles[0].text
const page=readText('scripts/mission-planner.html').replace('/*AUDIO*/',key=>adapter+'\nconst sounds='+JSON.stringify(sounds)+'\n'+readText('scripts/mission-listening.js')+'\n'+readText('scripts/mission-challenges.js'))
function readText(path){return fs.readFileSync(path,'utf8')}
fs.writeFileSync(out+'Mission-planner.html',page.replace('/*DATA*/',()=>JSON.stringify(plans).replaceAll('<','\\u003c')))
const cols=['id','site','country','host','status','music.title','music.scene','music.question','music.match','music.other','music.yes','music.no','music.release','music.motion','music.episode','theme','focus','lead','opening','question','demo','choice A','choice B','retry','stretch','solution','close']
const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"'
fs.writeFileSync(out+'Mission-plans.csv','\ufeff'+[cols,...plans.map(p=>cols.map(k=>k.startsWith('music.')?p.music?.[k.slice(6)]:k.startsWith('choice')?Object.values(p.choices[k.endsWith('A')?0:1]||{}).join(' — '):p[k]))].map(row=>row.map(quote).join(',')).join('\r\n'))
