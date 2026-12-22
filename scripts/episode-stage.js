// Playback clock drives only the display. No synthetic accompaniment, tempo
// changes or edits to the recorded performance.
const packed=/*MIDI*/;
const mediaRoot=location.pathname.includes('/artifacts/docents/')?'../../parent-pwa/':'./';
const clip=document.createElement('audio'),msg=document.createElement('span'),halt=document.createElement('button');
clip.preload='metadata';clip.controls=true;clip.hidden=halt.hidden=true;
halt.textContent='Stop';msg.role='status';
const bank=document.createElement('select');
bank.setAttribute('aria-label','MIDI instruments');
bank.add(new Option('Basic MIDI','basic'));
if(location.protocol!=='file:'&&window.isSecureContext&&mediaRoot==='./'){
 bank.add(new Option('GeneralUser GS · 30 MiB','gm'));
 bank.value='gm';
}
const soundtrack=Music.createMissionMusic(clip,msg,halt,bank);
const pad=v=>String(v).padStart(2,'0');
const stamp=t=>Number.isFinite(t)?Math.floor(t/60)+':'+pad(Math.floor(t%60)):'–';
let refreshStage=()=>{},animation;
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&$('.stage.expanded'))$('.toolbar button:last-child').click();
});
document.addEventListener('fullscreenchange',()=>{
 const button=$('.toolbar button:last-child');
 if(button)button.textContent=document.fullscreenElement?'Exit':'Full screen';
});
function leaveStage(){
 cancelAnimationFrame(animation);
 soundtrack.stop();
 msg.textContent='';
 refreshStage=()=>{};
}
function renderStage(parent,r){
 const stage=node(parent,'div','','stage');
 const view=node(stage,'div','','view');
 const heading=node(view,'div','','stageHeading');
 const map=node(view,'div','','map');
 const image=node(map,'img');
 const marker=node(map,'i');
 const detail=node(view,'img','','detail');
 detail.hidden=true;detail.alt='Site preview';detail.draggable=false;
 let elapsedTime=0;
 function siteFrame(){
  const frames=stops[showing]?.frames;
  const visible=!!frames&&(elapsedTime>=4||last!==undefined);
  detail.hidden=!visible;
  if(!visible)return;
  const index=last===undefined?0:Math.min(frames.length-1,last+1);
  if(detail.dataset.url!==frames[index]){
   detail.dataset.url=frames[index];
   detail.src=mediaRoot+frames[index];
  }
 }
 const cue=node(view,'div','','cue');
 const reveal=node(view,'div','','reveal');
 reveal.setAttribute('aria-hidden','true');
 const rail=node(stage,'div','','rail'),fill=node(rail,'div');
 const toolbar=node(stage,'div','','toolbar');
 const start=node(toolbar,'button','Play');
 const clock=node(toolbar,'span','0:00');
 toolbar.append(halt);
 const full=node(toolbar,'button','Full screen');
 full.onclick=async()=>{
  if(document.fullscreenElement)return document.exitFullscreen();
  if(!stage.classList.contains('expanded')&&stage.requestFullscreen){
   try{await stage.requestFullscreen();return}catch{/* Embedded browsers may deny native fullscreen. */}
  }
  full.textContent=stage.classList.toggle('expanded')?'Exit':'Full screen';
 };
 stage.append(clip,input.tempo.panel);
 input.tempo.reset();
 const branch=node(stage,'div','','branch');
 const buttons=r.choices.map((c,i)=>{
  const btn=node(branch,'button');
  node(btn,'span',c.symbol).setAttribute('aria-hidden','true');
  node(btn,'span',c.label);
  btn.onclick=()=>input.tap(i);
  return btn;
 });
 const sources=node(parent,'div','','sources');
 const selector=node(sources,'select');selector.setAttribute('aria-label','Listening edition');
 r.playback.forEach((t,i)=>selector.add(new Option(t.format+' · '+t.fit,String(i))));
 selector.hidden=r.playback.length<2;
 const note=node(sources,'div'),info=node(sources,'div','','small');
 sources.append(bank,msg);
 let track,showing=-1,phase='',running=false;
 const stops=r.courses.length?r.courses:[{name:r.places,query:''}];
 function stopAt(index){
  if(showing===index)return;
  showing=index;
  const point=stops[index],q=new URLSearchParams(point.query);
  const planet=q.get('course')==='solar'?q.get('destination'):'earth';
  heading.textContent=(stops.length>1?(index+1)+' / '+stops.length+'    ·    ':'')+point.name;
  map.classList.toggle('studio',!point.query);
  map.classList.toggle('planet',planet!=='earth');
  image.hidden=!point.query;
  if(point.query)image.src=mediaRoot+'sky/planets/'+planet+'.jpg';
  image.alt=point.query?'NASA/JPL · '+planet+' map':'';
  marker.hidden=!point.point;
  if(!marker.hidden){
   marker.style.left=(50+point.point[1]/3.6)+'%';
   marker.style.top=(50-point.point[0]/1.8)+'%';
  }
 }
 function showTrack(){
  track=r.playback[Number(selector.value)];
  bank.hidden=track.format!=='MIDI'||bank.length<2;
  note.textContent=track.fit+' · '+track.title+' · '+track.format;
  info.replaceChildren();
  link(info,'Source',track.source);
  for(const part of track.credit.split(/(\[[^\]]+\]\(https:[^)]+\))/)){
   const m=part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
   if(m)link(info,m[1],m[2]);else info.append(' '+part);
  }
  if(track.licenseURL)link(info,' · '+track.license,track.licenseURL);
  else if(track.license)info.append(' · '+track.license);
  info.append(' · Maps ');link(info,'NASA/JPL','https://maps.jpl.nasa.gov/tmaps/');
 }
 let finger;
 view.style.touchAction='pan-y';
 view.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  view.setPointerCapture(e.pointerId);
  finger={id:e.pointerId,x:e.clientX,y:e.clientY};
 };
 view.onpointercancel=()=>{finger=null};
 view.onpointerup=e=>{
  if(finger?.id!==e.pointerId)return;
  const dx=e.clientX-finger.x,dy=e.clientY-finger.y;
  finger=null;
  if(Math.abs(dx)>Math.max(36,Math.abs(dy)*1.4))input.tap(dx>0?1:0);
 };
 image.draggable=false;
 function reset(){
  running=false;elapsedTime=0;cancelAnimationFrame(animation);soundtrack.stop();
  clock.textContent='0:00';fill.style.width='0%';start.textContent='Play';msg.textContent='';
  stopAt(0);refreshStage();
 }
 refreshStage=()=>{
  siteFrame();
  const c=r.choices[last];
  cue.textContent=c?c.result:phase||r.question;
  reveal.textContent=c?.symbol||'';
  reveal.hidden=!c;
  if(c)reveal.style.left=last?'74%':'26%';
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===last)));
 };
 function tick(){
  if(!running)return;
  const position=soundtrack.position();
  if(halt.hidden){
   running=false;start.textContent='Play';
   phase=msg.textContent.includes('finished')?r.close:r.question;
   refreshStage();return;
  }
  if(position){
   const {elapsed,duration}=position;
   elapsedTime=elapsed;
   const progress=duration?Math.min(1,elapsed/duration):0;
   fill.style.width=progress*100+'%';
   const time=stamp(elapsed)+' / '+stamp(duration);
   if(clock.textContent!==time)clock.textContent=time;
   const next=elapsed<4?r.goal:elapsed<9?r.demo:r.question;
   if(next!==phase){phase=next;refreshStage()}
   stopAt(Math.min(stops.length-1,Math.floor(elapsed/12)));
   siteFrame();
  }
  animation=requestAnimationFrame(tick);
 }
 start.onclick=()=>{
  reset();last=undefined;phase=r.goal;refreshStage();
  $('output').textContent=r.demo;
  document.querySelectorAll('article .grid button').forEach(b=>b.setAttribute('aria-pressed','false'));
  const item={name:track.title};
  if(track.format==='MIDI'){
   item.file=new Blob([Uint8Array.from(atob(packed[track.key]),c=>c.charCodeAt(0))]);
   item.midi=true;
  }else item.url=mediaRoot+'missions/recordings/'+track.file;
  running=true;start.textContent='Restart';soundtrack.play(item);tick();
 };
 selector.onchange=()=>{phase='';reset();showTrack()};
 halt.onclick=()=>{phase='';reset();msg.textContent='Stopped.'};
 showTrack();stopAt(0);refreshStage();
}
window.addEventListener('pagehide',leaveStage);
