import {noteAt} from './field-notes.js';
import {groveView} from './brachiosaurus-grove.js';
import { MathUtils, Vector3 } from '../vendor/three.module.js';
import { createReel } from './island-reel-scene.js';
import { flightDuration, islandFootprintScale } from './island-continuous-flight.js';
import { reelGroundHeight } from './island-reel-walk.js';
import { landingRideHeight } from './island-reel-landing.js';
import { ellipse, lagoon, riverDistance, riverLevel } from './island-geography.js';
import { animatedModels } from './animated-models.js';
import { habitats } from './island-habitats.js';

const byId=id=>document.getElementById(id);
const view=byId('view'), drawer=byId('drawer'), list=byId('nearby');
const tour=byId('tour'), projector=byId('projector');
const animalTip=byId('animal-tip');
const chapter=byId('chapter'), pause=byId('pause'), pilotButton=byId('pilot');
const navigation=byId('navigation-screen'), mapFrame=byId('navigation-map');
const handles=[...tour.querySelectorAll('.handles button')];
function openPanel(id){
  if(id!=='science-panel'&&labReturn)leaveLab();
  const previous=handles.find(h=>h.getAttribute('aria-expanded')==='true');
  if(id)tour.dataset.panel=id;
  else delete tour.dataset.panel;
  for(const handle of handles){
    const panel=byId(handle.getAttribute('aria-controls'));
    const active=panel.id===id;
    if(panel.hidden===active){
      panel.hidden=!active;
      panel.inert=!active;
      handle.setAttribute('aria-expanded',String(active));
      if(active)panel.scrollTop=0;
    }
  }
  if(!id&&previous)previous.focus({preventScroll:true});
  tour.scrollLeft=0;
  keys.clear();
  clearHover();
  if(!navigation.hidden){
    if(!mapFrame.hasAttribute('src'))mapFrame.src=mapFrame.dataset.src;
    else sendPosition();
  }
}
const music=byId('tour-music'), musicToggle=byId('music-toggle');
let musicChosen=false;
const models=new Map(animatedModels.map(model=>[model.taxon,model]));
const flying=new Set(['Archaeopteryx','Microraptor']);
const facts=fetch(new URL('./tour-fossils.json',import.meta.url)).then(response=>response.ok?response.json():{}).catch(()=>({}));
const keys=new Set();
const flightKeys=new Set(['w','a','s','d','q','e','arrowleft','arrowright','arrowup','arrowdown']);
const forward=new Vector3(), right=new Vector3(), displacement=new Vector3();
const state={position:new Vector3(),eye:new Vector3(),target:new Vector3(),heading:0,bank:0,ground:false,gateOpen:false,gear:0};
const habitatFor=name=>habitats.find(habitat=>habitat.taxa.includes(name));
let live,reel,piloting=false,stopped=false,tourTime=0,renderTime=0,wildlifeTime=0;
// Give the opening herd time to decode while the scene and controls stay live.
const grove=groveView(islandFootprintScale);
grove.position.watch=true;
// The right-hand field notes leave about half the projector for observation.
// Keep both sets of feet, the neck and the feeding tree in the exposed area.
const studyView=groveView(islandFootprintScale);
studyView.eye.x+=14;
studyView.eye.y+=1.7;
studyView.target.z-=6;
studyView.position.copy(studyView.eye);
studyView.position.watch=true;
const feedingView=()=>labReturn?studyView:grove;
let watching=false;
let waitingForHerd=false,openingDeadline=0;
const canopyOffset=3.28;
let yaw=0,pitch=.21,zoom=22,updated=0,lastFrame=0,nearbyKey='',drag;
let selected;
let hoverPoint,lastHover=0,hovered;
let renderScale=1, averageFrame=20, scaleCheck=0;

const projectorActive=()=>tour.classList.contains('projector-active');

function resizeView(){
  const box=view.getBoundingClientRect();
  if(!box.width||!box.height)return;
  if(window.NautilusGL){live.resize(1920,1080);return;}
  if(projectorActive()){
    const fit=Math.min(1920/box.width,1080/box.height);
    live.resize(Math.round(box.width*fit),Math.round(box.height*fit));
    return;
  }
  const scale=renderScale*Math.min(1,1024/box.width,640/box.height);
  live.resize(Math.max(1,Math.round(box.width*scale)),Math.max(1,Math.round(box.height*scale)));
}

function closeDrawer(){
  selected=undefined;
  drawer.classList.remove('open');
  drawer.inert=true;
  list.value='';
}
function animalKind(name,habitat){
  return habitat?.marine?'Marine reptile':flying.has(name)?'Flying dinosaur':'Dinosaur';
}

function pickAnimal(x,y){
  const rect=live.canvas.getBoundingClientRect();
  return live.pick((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2);
}

function clearHover(){
  animalTip.hidden=true;
  hoverPoint=undefined;
}

function updateHover(now){
  if(!hoverPoint||now-lastHover<200)return;
  lastHover=now;
  const {x,y}=hoverPoint;
  if(drag||document.elementFromPoint(x,y)!==live.canvas){
    clearHover();
    return;
  }
  const name=pickAnimal(x,y);
  animalTip.hidden=!name;
  if(!name)return;
  if(name!==hovered){
    hovered=name;
    const habitat=habitatFor(name);
    byId('tip-name').textContent=name;
    byId('tip-detail').textContent=[animalKind(name,habitat),habitat?.name].filter(Boolean).join(' · ');
  }
  const rect=view.getBoundingClientRect();
  animalTip.style.left=Math.max(6,Math.min(x-rect.left+14,rect.width-animalTip.offsetWidth-6))+'px';
  const below=y-rect.top+16;
  animalTip.style.top=Math.max(6,below+animalTip.offsetHeight>rect.height
    ?y-rect.top-animalTip.offsetHeight-10:below)+'px';
}

function showAnimal(name){
  if(labReturn)leaveLab();
  const model=models.get(name);
  if(!model)return;
  const habitat=habitatFor(name);
  const kind=animalKind(name,habitat);
  clearHover();
  openPanel('science-panel');
  selected=name;
  byId('animal-kind').textContent=kind;
  byId('animal-name').textContent=name;
  byId('animal-habitat').textContent=habitat?.description??'A resident of Saurian Safari.';
  const source=byId('animal-source');
  source.href=model.source;
  source.textContent=model.credit?('Model by '+model.credit+' ↗'):'Model source ↗';
  drawer.inert=false;
  drawer.classList.add('open');
  if([...list.options].some(option=>option.value===name))list.value=name;
  const pairs=[['Park zone',habitat?.name??'South Reserve']];
  const recordLink=byId('fossil-source');
  recordLink.hidden=true;
  const note=byId('collection-note');
  note.textContent='Checking the fossil atlas…';

  const details=byId('animal-facts');
  const fill=()=>details.replaceChildren(...pairs.flatMap(([label,value])=>{
    const term=document.createElement('dt'), description=document.createElement('dd');
    term.textContent=label;description.textContent=value;
    return [term,description];
  }));
  fill();
  facts.then(catalog=>{
    if(selected!==name)return;
    const record=catalog[name];
    if(!record?.example){
      note.textContent='No matching collection is available in this atlas snapshot. This does not mean no fossils exist.';
      return;
    }
    const site=record.example;
    let country=site.country;
    try{if(country&&Intl.DisplayNames)country=new Intl.DisplayNames(['en'],{type:'region'}).of(country);}catch{}
    pairs.push(['Collections',record.sites.toLocaleString()],['Example',site.name],
      ['Location',[site.region,country].filter(Boolean).join(', ')||'Unspecified']);
    if(site.formation)pairs.push(['Rock unit',site.formation]);
    fill();
    note.textContent='These are matching fossil collections in our atlas. Several collections can come from one site.';
    recordLink.href='https://paleobiodb.org/classic/basicCollectionSearch?collection_no='+site.id;
    recordLink.textContent='Paleobiology Database #'+site.id+' · CC BY 4.0 ↗';
    recordLink.hidden=false;
  });
}

let labReturn=null;
const lab=byId('field-lab');
const investigations=[
  {
    title:'How high could it reach?',
    clue:'Watch Brachiosaurus feed. Follow the slope of its back from its hips to its shoulders. Its front legs were longer than its back legs.',
    question:'Which claim does its skeleton support?',
    choices:['It could reach high branches.','It ate only one kind of tree.'],answer:0,
    hint:'Leg length tells us about reach. What evidence would identify the plant?',
    why:'Long forelimbs raised the shoulders. Together with a long neck, they put high leaves within reach. The exact feeding motion is our reconstruction.',
    credit:'Natural History Museum, London · Brachiosaurus'
  },{
    title:'What did the fossil tell us?',
    clue:'A collection from Bone Cabin Quarry in Wyoming lists Brachiosaurus. Compare that record with the animal on screen.',
    question:'Which detail can you check in the collection record?',
    choices:['The exact color of its skin','Where researchers found the fossil'],answer:1,
    hint:'The record names a quarry and a state. Which claim does that help you test?',
    why:'The quarry links the animal to a real place. Our artists chose the colors. Finding a fossil in Wyoming does not tell us that it lived only there.',
    credit:'Paleobiology Database · Collection 22648 · Occurrence 632806 · CC BY 4.0'
  },{
    title:'Who swims here?',
    clue:'Look at the limbs of a swimmer. Compare them with a plesiosaur’s four flippers. Plesiosaurs lived alongside some dinosaurs.',
    question:'How do scientists classify plesiosaurs?',
    choices:['As a separate group of marine reptiles','As dinosaurs because they lived at the same time'],answer:0,
    hint:'Sharing a time period does not establish a family relationship. Think about ancestry.',
    why:'Plesiosaurs belonged to a different branch of the reptile family tree. Flippers help explain how they moved. Classification depends on ancestry.',
    credit:'Natural History Museum, London · What is a plesiosaur?'
  }
];

function leaveLab(){
  if(!labReturn)return;
  const saved=labReturn;
  labReturn=null;
  lab.hidden=true;
  byId('science-home').hidden=byId('tray').hidden=false;
  ({tourTime,renderTime,wildlifeTime,watching,stopped,waitingForHerd}=saved);
  openingDeadline=performance.now()+8000;
  chapter.value=saved.chapter;
  piloting=saved.piloting;
  setPilot(saved.piloting);
  pause.textContent=saved.pause;
  byId('mode').textContent=saved.mode;
  refreshResidents();
}
function labStep(index){
  const item=investigations[index],next=byId('lab-next'),feedback=byId('lab-feedback');
  const options=byId('lab-options');
  byId('science-panel').scrollTop=0;
  options.replaceChildren();
  feedback.textContent='';
  byId('lab-clue').hidden=false;
  next.hidden=true;
  byId('lab-step').textContent=item?'Field lab · '+(index+1)+' of 3':'Field lab · 3 of 3 complete';
  byId('lab-title').textContent=item?.title??'Make a case';
  byId('lab-clue').textContent=item?.clue??'Tell a partner one claim you can support with evidence and one detail the model maker had to imagine.';
  byId('lab-question').textContent=item?.question??'What new fossil would help you test your idea?';
  byId('lab-credit').textContent=item?.credit??'Use a bone, a fossil location or a feature of the swimming reptiles as your example.';
  if(!item){byId('lab-exit').focus();return;}
  if(index===0)goTo(-1);
  if(index===2){
    goTo(reel.chapters.find(c=>c.name==='Kelp Lagoon').start);
    stopped=true;
    pause.textContent='Play';
    byId('mode').textContent='Kelp Lagoon · Observation';
  }
  for(const [i,label] of item.choices.entries()){
    const choice=document.createElement('button');
    choice.textContent=label;
    choice.onclick=()=>{
      if(i!==item.answer){
        feedback.textContent=item.hint;
        choice.disabled=true;
        options.children[item.answer].focus();
      }else{
        byId('lab-clue').hidden=true;
        feedback.textContent=item.why;
        for(const button of options.children)button.disabled=true;
        choice.classList.add('supported');
        next.textContent=index===2?'Discuss your evidence':'Next question';
        next.hidden=false;
        next.focus();
      }
      feedback.scrollIntoView({block:'nearest'});
    };
    options.append(choice);
  }
  next.onclick=()=>labStep(index+1);
  options.firstChild.focus({preventScroll:true});
}
function startLab(){
  labReturn={tourTime,renderTime,wildlifeTime,watching,stopped,piloting,waitingForHerd,
    pause:pause.textContent,chapter:chapter.value,mode:byId('mode').textContent};
  byId('science-home').hidden=byId('tray').hidden=true;
  lab.hidden=false;
  labStep(0);
}

const noteToggle=byId('notes-toggle'),noteBox=byId('field-note');
function updateNotes(current){
  if(piloting||watching||labReturn||noteToggle.getAttribute('aria-pressed')!=='true'){
    noteBox.hidden=true;
    return;
  }
  const note=noteAt(reel.chapters,reel.chapters.indexOf(current),tourTime,reel.duration);
  if(!note){noteBox.hidden=true;return;}
  const label=note.title+' · '+note.action;
  if(byId('note-text').textContent!==note.text){
    byId('note-label').textContent=label;
    byId('note-text').textContent=note.text;
  }
  if(noteBox.hidden)noteBox.hidden=false;
}
noteToggle.onclick=()=>{
  const enabled=noteToggle.getAttribute('aria-pressed')!=='true';
  noteToggle.setAttribute('aria-pressed',String(enabled));
  noteToggle.textContent=enabled?'Field notes on':'Field notes off';
  updated=0;
};

const arrived=()=>tourTime>=reel.duration;

function setPilot(value){
  if(value&&watching){
    watching=false;
    pause.textContent='Pause';
  }
  if(value)waitingForHerd=false;
  if(value&&!piloting){
    const pose=live.pose();
    state.position.copy(pose.position);
    state.eye.copy(pose.eye);
    state.heading=pose.heading;
    displacement.subVectors(pose.eye,pose.position);
    state.gateOpen=arrived();
    state.ground=state.gateOpen;
    state.gear=state.ground?1:0;
    yaw=state.ground?pose.heading-Math.PI/2:Math.atan2(displacement.x,displacement.z);
    pitch=MathUtils.clamp(Math.atan2(displacement.y,Math.hypot(displacement.x,displacement.z)),.04,1.04);
    zoom=MathUtils.clamp(displacement.length(),9,66);
  }
  piloting=value;
  pilotButton.textContent=value?(arrived()?'Return to landing':'Resume guided flight')
    :arrived()?'Drive in':'Take controls';
  pause.hidden=value||arrived();
  byId('touch').hidden=!value;
  byId('mode').textContent=value?(state.ground?'Ground driving':'Manual flight')
    :arrived()?'Landed at the front gate':'Guided flight';
  updated=0;
}
function terrain(x,z){
  return reelGroundHeight(x/islandFootprintScale,z/islandFootprintScale);
}
function drivingSurface(x,z){
  const gate=live.gate;
  const approach=x-gate.x;
  const apron=(1-MathUtils.smoothstep(Math.abs(z-gate.z),8.2,10))*
    MathUtils.smoothstep(approach,-20,-8.8)*(1-MathUtils.smoothstep(approach,37,44));
  return MathUtils.lerp(terrain(x,z),gate.y,apron);
}
function setGround(ground){
  state.ground=ground;
  byId('mode').textContent=ground?'Ground driving':'Manual flight';
}
function control(key,direction){
  if(direction)keys.add(key);else keys.delete(key);
}
function fly(dt){
  const climbing=keys.has('e'), descending=keys.has('q')&&!climbing;
  if(state.ground&&climbing)setGround(false);
  yaw+=((keys.has('arrowleft')?1:0)-(keys.has('arrowright')?1:0))*dt*1.5;
  pitch=MathUtils.clamp(pitch+((keys.has('arrowup')?1:0)-(keys.has('arrowdown')?1:0))*dt,.04,1.12);
  forward.set(-Math.sin(yaw),0,-Math.cos(yaw));
  right.set(Math.cos(yaw),0,-Math.sin(yaw));
  displacement.set(0,0,0);
  displacement.addScaledVector(forward,(keys.has('w')?1:0)-(keys.has('s')?1:0));
  displacement.addScaledVector(right,(keys.has('d')?1:0)-(keys.has('a')?1:0));
  const moving=displacement.lengthSq()>0;
  if(moving){
    displacement.normalize();
    const heading=Math.atan2(-displacement.z,displacement.x);
    const turn=Math.atan2(Math.sin(heading-state.heading),Math.cos(heading-state.heading));
    state.heading+=turn*Math.min(1,dt*5.5);
    state.bank=MathUtils.lerp(state.bank,state.ground?0:-turn*.22,dt*4);
    const distance=dt*(state.ground?8:keys.has('shift')?76:39);
    const nextX=state.position.x+displacement.x*distance;
    const nextZ=state.position.z+displacement.z*distance;
    if(state.ground&&state.position.x>=live.gate.x+4&&nextX<live.gate.x+4&&
      (!state.gateOpen||Math.abs(nextZ-live.gate.z)>3.8)&&Math.abs(nextZ-live.gate.z)<60){
      state.position.z=nextZ;
    }else state.position.addScaledVector(displacement,distance);
  }else state.bank=MathUtils.lerp(state.bank,0,dt*4);
  state.position.y+=(Number(climbing)-Number(descending))*dt*20;
  const limit=555*islandFootprintScale;
  state.position.x=MathUtils.clamp(state.position.x,-limit,limit);
  state.position.z=MathUtils.clamp(state.position.z,-limit,limit);
  const {x,z}=state.position;
  const floor=drivingSurface(x,z);
  const high=Math.max(floor,...[[3,0],[-3,0],[0,3],[0,-3]].map(([dx,dz])=>drivingSurface(x+dx,z+dz)));
  const islandX=x/islandFootprintScale,islandZ=z/islandFootprintScale;
  const wet=floor<.45||
    (floor<lagoon.y+.22&&ellipse(islandX,islandZ,lagoon.x,lagoon.z,lagoon.rx,lagoon.rz)<1.2)||
    (floor<riverLevel(islandZ)+.22&&riverDistance(islandX,islandZ,11)<11);
  const canLand=!wet&&high-floor<.85;
  const touchdown=floor+landingRideHeight;
  if(state.ground&&wet)setGround(false);
  if(!state.ground&&descending&&canLand&&state.position.y<=touchdown)setGround(true);
  if(state.ground){
    state.position.y=touchdown;
    state.bank=0;
    state.gear=1;
  }else{
    const clearance=canLand&&(descending||state.gear>0)?touchdown:Math.max(high+4.3,3);
    state.position.y=MathUtils.clamp(state.position.y,clearance,430);
    state.gear=canLand&&(descending||state.gear>0)?
      1-MathUtils.smoothstep(state.position.y-touchdown,1.9,5.4):0;
  }
  state.eye.copy(state.position).addScaledVector(forward,-zoom*Math.cos(pitch));
  state.eye.y=Math.max(state.eye.y+zoom*Math.sin(pitch),terrain(state.eye.x,state.eye.z)+2);
  state.target.copy(state.position).addScaledVector(forward,4.5);
}
function updateNearby(){
  const names=[...new Set(live.nearby())];
  if(selected&&!names.includes(selected))names.push(selected);
  const signature=names.slice().sort().join('|');
  if(signature===nearbyKey)return;
  nearbyKey=signature;
  list.replaceChildren(new Option('Select an animal',''),...names.map(name=>new Option(name,name)));
  if(selected&&names.includes(selected))list.value=selected;
}

function sendPosition(){
  if(navigation.hidden||!mapFrame.contentWindow)return;
  const {position,heading}=live.pose();
  mapFrame.contentWindow.postMessage({
    type:'saurian-position',x:position.x/islandFootprintScale,z:position.z/islandFootprintScale,heading,
  },location.origin);
}

function goTo(time){
  if(time===-1){
    watching=true;
    stopped=false;
    waitingForHerd=false;
    tourTime=renderTime=33.28;
    setPilot(false);
    byId('mode').textContent='Brachiosaurus · Feeding';
    pause.textContent='Resume flight';
    chapter.value='-1';
    closeDrawer();
    clearHover();
    refreshResidents();
    return;
  }
  if(!Number.isFinite(time)||time<0||time>=reel.duration)return;
  if(watching){watching=false;pause.textContent='Pause';}
  const wasLanded=arrived();
  const lagoonChapter=reel.chapters.find(item=>item.name==='Kelp Lagoon');
  const canopy=time===reel.chapters[1].start;
  const destination=time+(canopy?canopyOffset:time===lagoonChapter?.start?3.5:.08);
  waitingForHerd=canopy;
  openingDeadline=performance.now()+8000;
  tourTime=renderTime=wildlifeTime=destination;
  if(wasLanded){stopped=false;pause.textContent='Pause';}
  setPilot(false);
  clearHover();
  closeDrawer();
  refreshResidents();
}

async function refreshResidents(){
  try{
    await reel.prepare(tourTime,watching?feedingView().position:piloting?state.position.clone():undefined);
    byId('status').textContent='';
  }catch(error){
    console.error(error);
  }
}
function frame(now){
  const elapsed=Math.max(0,now-lastFrame);
  const dt=Math.min(.10,elapsed/1000);
  lastFrame=now;
  wildlifeTime+=Math.min(.25,elapsed/1000);
  if(elapsed>0)averageFrame+=.045*(Math.min(elapsed,150)-averageFrame);
  if(now-scaleCheck>2500){
    scaleCheck=now;
    const next=averageFrame>34?Math.max(.58,renderScale-.12)
      :averageFrame<22?Math.min(1,renderScale+.06):renderScale;
    if(next!==renderScale){
      renderScale=next;
      if(next<=.76)live.setEffects(false);
      else if(next>=.9)live.setEffects(true);
      if(!projectorActive())resizeView();
    }
  }
  if(piloting){
    fly(dt);
    renderTime+=dt;
  }else if(!watching&&!stopped&&!waitingForHerd){
    tourTime=Math.min(tourTime+dt,reel.duration);
    renderTime=tourTime;
    if(arrived()){
      stopped=true;
      setPilot(false);
      if(!tour.dataset.panel)handles.find(h=>h.getAttribute('aria-controls')==='control-panel').focus({preventScroll:true});
    }
  }
  live.draw(renderTime,watching?feedingView():piloting?state:null,wildlifeTime);
  updateHover(now);
  if(now-updated>500){
    updated=now;
    updateNearby();
    if(waitingForHerd&&(list.options.length>1||now>=openingDeadline))waitingForHerd=false;
    const current=reel.chapters.findLast(item=>tourTime>=item.start);
    updateNotes(current);
    if(!watching&&!piloting&&byId('warp-panel').hidden)chapter.value=String(current.start);
    refreshResidents();
    sendPosition();
  }
  requestAnimationFrame(frame);
}
function bind(){
  const canFullscreen=!!(document.fullscreenEnabled&&tour.requestFullscreen);
  if(!canFullscreen)projector.textContent='High resolution';
  const setProjector=active=>{
    tour.classList.toggle('projector-active',active);
    document.body.classList.toggle('projector-active',active);
    projector.setAttribute('aria-pressed',String(active));
    projector.textContent=canFullscreen?(active?'Exit full screen':'Full screen'):(active?'Exit high resolution':'High resolution');
    averageFrame=20;
    scaleCheck=performance.now();
    resizeView();
  };
  projector.onclick=async()=>{
    if(projectorActive()){
      if(document.fullscreenElement===tour)await document.exitFullscreen();
      setProjector(false);
    }else{
      setProjector(true);
      if(canFullscreen)await tour.requestFullscreen().catch(()=>{});
      if(!document.fullscreenElement)projector.textContent='Exit high resolution';
      openPanel(null);
    }
  };
  tour.addEventListener('fullscreenchange',()=>{
    if(!document.fullscreenElement)setProjector(false);
  });
  const viewport=live.canvas;
  mapFrame.addEventListener('load',()=>{
    mapFrame.contentWindow.addEventListener('keydown',event=>{
      if(event.key==='Escape'){event.preventDefault();openPanel(null);}
    });
  });
  viewport.tabIndex=0;
  viewport.setAttribute('aria-label','Live park view. Click an animal, or take controls and fly with the keyboard.');
  music.volume=.60;
  const setMusicState=()=>{
    musicToggle.setAttribute('aria-pressed',String(!music.paused));
    musicToggle.textContent=music.paused?'Music':'Mute music';
  };
  music.addEventListener('play',setMusicState);
  music.addEventListener('pause',setMusicState);
  const startMusic=()=>{
    if(musicChosen)return;
    musicChosen=true;
    music.play().catch(()=>{musicChosen=false;});
  };
  musicToggle.onclick=()=>{
    musicChosen=true;
    if(music.paused)music.play().catch(()=>{musicToggle.textContent='Retry music';});
    else music.pause();
  };
  pilotButton.onclick=()=>{startMusic();setPilot(!piloting);openPanel(null);viewport.focus();};
  pause.onclick=()=>{
    if(watching){goTo(reel.chapters[1].start);openPanel(null);return;}
    stopped=!stopped;
    if(!stopped)startMusic();
    pause.textContent=stopped?'Play':'Pause';
  };
  for(const handle of handles){
    handle.onclick=()=>{
      const id=handle.getAttribute('aria-controls');
      openPanel(byId(id).hidden?id:null);
    };
  }
  byId('warp-go').onclick=()=>{
    goTo(Number(chapter.value));
    openPanel(null);
    viewport.focus();
  };
  for(const button of tour.querySelectorAll('.panel-close'))button.onclick=()=>openPanel(null);
  window.addEventListener('message',event=>{
    if(event.origin!==location.origin||event.source!==mapFrame.contentWindow||navigation.hidden)return;
    if(event.data?.type==='saurian-map-ready')sendPosition();
    if(event.data?.type==='saurian-destination'){
      // The map also links to the original movie. Resolve live stops by chapter.
      const stop=event.data.id==='station'?'lagoon':event.data.id;
      const destination=stop&&reel.chapters.find(item=>item.id===stop);
      const time=event.data.time;
      if(!Number.isFinite(time))return;
      goTo(destination?.start??time*flightDuration/102);
      openPanel(null);
    }
  });

  byId('start-lab').onclick=startLab;
  byId('lab-exit').onclick=()=>openPanel(null);
  list.onchange=()=>list.value?showAnimal(list.value):closeDrawer();
  window.addEventListener('keydown',event=>{
    const key=event.key.toLowerCase();
    if(key==='escape'){if(tour.dataset.panel){event.preventDefault();openPanel(null);}else if(projectorActive()&&!document.fullscreenElement)setProjector(false);else if(piloting)setPilot(false);return;}
    if(!navigation.hidden)return;
    const onHandle=event.target.closest?.('.handles button')&&!tour.dataset.panel;
    if((!onHandle&&event.target.matches?.('input,select,button,textarea'))||event.metaKey||event.ctrlKey||event.altKey)return;
    if(flightKeys.has(key)||key==='shift'){
      if(!piloting&&key!=='shift')setPilot(true);
      if(piloting){event.preventDefault();control(key,true);}
    }
  });
  window.addEventListener('keyup',event=>control(event.key.toLowerCase(),false));
  window.addEventListener('blur',()=>keys.clear());
  for(const button of byId('touch').querySelectorAll('[data-key]')){
    button.onpointerdown=event=>{
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      control(button.dataset.key,true);
    };
    button.onlostpointercapture=()=>control(button.dataset.key,false);
    button.onpointerup=()=>control(button.dataset.key,false);
  }
  viewport.onpointerdown=event=>{
    if(event.button!==0)return;
    if(tour.dataset.panel){event.preventDefault();openPanel(null);return;}
    clearHover();
    viewport.focus({preventScroll:true});
    viewport.setPointerCapture(event.pointerId);
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,dx:0,dy:0,moved:false};
  };
  viewport.onpointermove=event=>{
    if(!drag){
      if(event.pointerType==='mouse')hoverPoint={x:event.clientX,y:event.clientY};
      return;
    }
    if(drag.id!==event.pointerId)return;
    const x=event.clientX-drag.x,y=event.clientY-drag.y;
    if(!drag.moved&&Math.hypot(x,y)<5)return;
    if(!piloting)setPilot(true);
    drag.moved=true;
    yaw-=(x-drag.dx)*.008;
    pitch=MathUtils.clamp(pitch+(y-drag.dy)*.006,.04,1.12);
    drag.dx=x;drag.dy=y;
  };
  viewport.onpointerup=event=>{
    if(drag?.id!==event.pointerId)return;
    if(!drag.moved){
      const hit=pickAnimal(event.clientX,event.clientY);
      if(hit)showAnimal(hit);
    }
    drag=undefined;
  };
  viewport.onpointerleave=clearHover;
  viewport.onpointercancel=()=>{drag=undefined;clearHover();};
  viewport.addEventListener('wheel',event=>{
    event.preventDefault();
    if(!piloting)setPilot(true);
    zoom=MathUtils.clamp(zoom+event.deltaY*.026,9,66);
  },{passive:false});
}
try{
  reel=await createReel(960,540,{continuous:true,interactive:true});
  live=reel.live;
  view.append(live.canvas);
  resizeView();
  new ResizeObserver(resizeView).observe(view);
  tourTime=renderTime=wildlifeTime=reel.chapters[1].start+canopyOffset;
  const requested=Number(new URLSearchParams(location.search).get('start'));
  if(requested>0&&requested<reel.duration)tourTime=renderTime=wildlifeTime=requested;
  waitingForHerd=!(requested>0);
  openingDeadline=performance.now()+8000;
  chapter.replaceChildren(new Option('Brachiosaurus · Feeding','-1'),...reel.chapters.map(item=>new Option(item.name,item.start)));
  refreshResidents();
  chapter.value=String(reel.chapters.findLast(item=>tourTime>=item.start).start);
  live.draw(tourTime);
  updateNearby();
  bind();
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){stopped=true;pause.textContent='Play';}
  byId('loading').hidden=true;
  byId('controls').hidden=false;

  lastFrame=performance.now();
  scaleCheck=lastFrame;
  requestAnimationFrame(frame);
}catch(error){
  const text=/webgl|context/i.test(error?.message??'')
    ?'This browser could not start WebGL. Try a browser with graphics acceleration enabled, or '
    :'The 3D tour could not start. Reload the page to retry, or ';
  const reelLink=document.querySelector('header nav a:last-child').cloneNode();
  byId('status').replaceChildren(text,reelLink,'.');
  console.error(error);
}
