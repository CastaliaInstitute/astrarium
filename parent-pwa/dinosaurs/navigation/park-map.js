const canvas=document.querySelector('#map');
const ctx=canvas.getContext('2d');
const inputs=['roads','fences','habitats'].map(id=>document.getElementById(id));
const list=document.getElementById('locations');
const filter=document.getElementById('filter');
const pinLayer=document.getElementById('pins');
const roster=document.getElementById('residents');
const residents=document.getElementById('resident-list');
const watch=document.getElementById('watch');
const positionMarker=document.getElementById('position-marker');
const embedded=window.parent!==window&&new URLSearchParams(location.search).get('embed')==='1';
document.body.classList.toggle('embedded',embedded);
const selectedButtons=new Map();
let data, selected, terrain;
const palette={visitor:'#fae7b4',service:'#d5b88f',electric:'#ffb66f',marine:'#77d8dc',aviary:'#cab8fc'};
const markers={canopy:'C',plains:'F',ridge:'R',bluff:'B',river:'D',lagoon:'K',reserve:'S',gate:'G',pier:'P',station:'L',bridge:'↔',ranger:'+',power:'⚡',quarantine:'Q',volcano:'▲'};
const art=new Image();
art.src='park-map-terrain.jpg';

function project([x,z]){
  const {left,right,top,bottom}=data.bounds;
  return [(x-left)/(right-left)*canvas.width,(z-top)/(bottom-top)*canvas.height];
}
if(embedded){
  window.addEventListener('message',event=>{
    if(event.origin!==location.origin||event.source!==window.parent||!data)return;
    const {type,x,z,heading}=event.data??{};
    if(type!=='saurian-position'||![x,z,heading].every(Number.isFinite))return;
    const point=project([x,z]);
    positionMarker.style.left=Math.max(2,Math.min(98,point[0]/canvas.width*100))+'%';
    positionMarker.style.top=Math.max(2,Math.min(98,point[1]/canvas.height*100))+'%';
    positionMarker.style.setProperty('--bearing',(Math.PI/2-heading)+'rad');
    positionMarker.hidden=false;
  });
  watch.textContent='Fly here';
  watch.addEventListener('click',event=>{
    event.preventDefault();
    const location=data?.features.find(feature=>feature.id===selected);
    if(Number.isFinite(location?.time)){
      window.parent.postMessage({type:'saurian-destination',id:location.id,time:location.time},window.location.origin);
    }
  });
}
function trace(points,close=false){
  ctx.beginPath();
  points.forEach((point,index)=>{const xy=project(point);if(index===0)ctx.moveTo(...xy);else ctx.lineTo(...xy);});
  if(close)ctx.closePath();
}
function line(points,color,width,dashes=[],close=false){
  trace(points,close);
  ctx.strokeStyle=color;
  ctx.lineWidth=width;
  ctx.setLineDash(dashes);
  ctx.stroke();
  ctx.setLineDash([]);
}
function midpointRoad(){
  const x=canvas.width*.088,y=canvas.height*.906;
  ctx.font='700 21px system-ui';
  ctx.fillStyle='#8fbbb9';
  ctx.fillText('PACIFIC OCEAN',x,y);
}
function paint(){
  if(!data)return;
  ctx.fillStyle='#102e38';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  if(terrain)ctx.drawImage(terrain,0,0,canvas.width,canvas.height);
  midpointRoad();
  ctx.lineCap='round';
  ctx.lineJoin='round';
  line(data.river,'#71a9ad',2.1);
  if(inputs[2].checked){
    for(const feature of data.features.filter(f=>f.kind==='habitat')){
      trace(feature.outline,true);
      ctx.fillStyle=feature.marine?'#5ecddc25':'#edc89221';
      if(feature.id===selected)ctx.fillStyle=feature.marine?'#79dce654':'#f2bb6661';
      ctx.fill();
      if(!inputs[1].checked){
        ctx.strokeStyle=feature.marine?'#7bb4bc':'#9caa7b';
        ctx.lineWidth=1.5;
        ctx.stroke();
      }
    }
  }
  if(inputs[0].checked){
    for(const road of data.roads){
      line(road.line,'#263437',road.kind==='visitor'?7:6);
      line(road.line,palette[road.kind],road.kind==='visitor'?4.2:2.9,road.kind==='service'?[5,5]:[]);
    }
  }
  if(inputs[1].checked){
    for(const item of data.features.filter(f=>f.kind==='habitat')){
      line(item.outline,'#0d292f',4,[],true);
      line(item.outline,palette[item.marine?'marine':'electric'],2.1,[5,4],true);
    }
    for(const {line:path,kind,closed} of data.fences){
      line(path,palette[kind],kind==='aviary'?2.1:1.9,kind==='aviary'?[2,4]:[4,4],closed);
    }
    for(const gate of data.checkpoints){
      const [x,z]=project(gate);
      ctx.beginPath();
      ctx.moveTo(x,z-5);ctx.lineTo(x+5,z);ctx.lineTo(x,z+5);ctx.lineTo(x-5,z);ctx.closePath();
      ctx.fillStyle=palette.electric;ctx.fill();
      ctx.lineWidth=1.5;ctx.strokeStyle='#152424';ctx.stroke();
    }
  }
}
function select(feature){
  selected=feature.id;
  document.getElementById('category').textContent=feature.kind==='facility'?'Facility':feature.marine?'Marine enclosure':'Habitat enclosure';
  document.getElementById('place').textContent=feature.name;
  document.getElementById('description').textContent=feature.detail;
  watch.hidden=feature.time===undefined;
  if(!watch.hidden)watch.href=embedded?'#place':'../?start='+feature.time;
  residents.replaceChildren();
  roster.hidden=!feature.taxa?.length;
  roster.open=false;
  if(!roster.hidden){
    document.getElementById('resident-count').textContent=feature.taxa.length+' '+(feature.marine?'marine reptiles':'dinosaur taxa');
    for(const name of [...feature.taxa].sort()){
      const row=document.createElement('li');
      row.textContent=name;
      residents.append(row);
    }
  }
  for(const [id,buttons] of selectedButtons)buttons.forEach(button=>button.setAttribute('aria-pressed',id===selected));
  paint();
}
function setup(feature){
  const [x,z]=project(feature.point);
  const pin=document.createElement('button');
  pin.type='button';
  pin.className='pin';
  pin.style.left=(x/canvas.width*100)+'%';
  pin.style.top=(z/canvas.height*100)+'%';
  pin.title=feature.name;
  pin.textContent=markers[feature.id];
  pin.setAttribute('aria-label',feature.name);
  pin.addEventListener('click',()=>select(feature));
  pinLayer.append(pin);
  const row=document.createElement('li');
  const button=document.createElement('button');
  button.type='button';
  const mark=document.createElement('span');
  mark.className='symbol';
  mark.setAttribute('aria-hidden','true');
  mark.textContent=markers[feature.id];
  button.append(mark,document.createTextNode(feature.name));
  button.addEventListener('click',()=>select(feature));
  row.append(button);
  row.dataset.query=feature.name.toLowerCase();
  list.append(row);
  selectedButtons.set(feature.id,[pin,button]);
}
try{
  const response=await fetch('park-map-data.json');
  if(!response.ok)throw Error('Could not load park locations');
  data=await response.json();
  for(const feature of data.features)setup(feature);
  if(embedded)window.parent.postMessage({type:'saurian-map-ready'},location.origin);
  else select(data.features.find(feature=>feature.id==='gate'));
  // Paint vector features immediately, even if image decoding is delayed.
  paint();
  const drawTerrain=()=>{terrain=art;paint();};
  if(art.complete&&art.naturalWidth)drawTerrain();
  else art.addEventListener('load',drawTerrain,{once:true});
  inputs.forEach(input=>input.addEventListener('change',paint));
  filter.addEventListener('input',()=>{
    const query=filter.value.trim().toLowerCase();
    let matches=0;
    for(const row of list.children){
      row.hidden=!row.dataset.query.includes(query);
      if(!row.hidden)matches++;
    }
    document.getElementById('empty').hidden=matches>0;
  });
}catch(error){
  document.getElementById('description').textContent='The park map data could not load. Reload the page to try again.';
  console.error(error);
}
