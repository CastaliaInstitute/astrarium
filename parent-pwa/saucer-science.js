import {plates} from './saucer-collection.js?v=1'

// The Science station stays inside Reality View. One current plate and one
// look-ahead are retained, independent of the length of the tour.
const get=id=>document.getElementById(id)
const readout=get('scienceReadout'), drawer=get('scienceDrawer')
const panel=drawer.querySelector('.display-panel')
const gallery=document.createElement('section')
gallery.className='siteCollection'
gallery.hidden=true
gallery.innerHTML='<div class="plateImage"></div><div class="plateInfo"><small></small><strong></strong><div class="plateNote"></div><div class="plateKeys"><button aria-label="Previous exhibit">‹</button><button>Pause</button><button aria-label="Next exhibit">›</button></div></div>'
panel.append(gallery)
const [prev,play,next]=gallery.querySelectorAll('button')
const imageBox=gallery.firstChild, note=gallery.querySelector('.plateNote')
let active='',items=[],index=0,paused=false,due=0,current=null,upcoming=null,refresh
const wrap=n=>(n+items.length)%items.length
// Short, distinct captions for multi-image groups in the exhibit catalog.
const labels={
  10:['Lucy · front','Lucy · back'],
  87:['Bakery model','Bakery from above','Preparing the dough','At the oven'],
  150:['Cave entrance','Violet City','Gypsum crystals','Shark tooth','Shark jaw','Short-faced bear jaw'],
  276:['Glazed pottery','Cut glass'],
  304:['Marrella splendens','Walcott Quarry slab'],
  352:['Animal outlines','Engraved figure'],
  414:['Stone mask · front','Stone mask · back'],
  415:['Face jar','Spouted bottle'],
  560:['Painted jar','Stepped patterns'],
  575:['Excavation pit','Painted jar'],
  698:['Skull reconstruction','Cave formations','Marsupial lion'],
  720:['Darwinius fossil','Darwinius X-ray'],
  849:['Gold diadem','Gold ornaments'],
  966:['Panphagia skeleton','Lower jaw','Anterior tooth'],
  1076:['Animal outlines','Overlapping figures'],
  1090:['Neusticosaurus','Lariosaurus','Lariosaurus skull','Mixosaurus'],
  1145:['Animal figure','Human figures'],
  1186:['Dorudon skeleton','Whale vertebrae'],
  1502:['Stucco head','Bodhisattva head'],
  1527:['Lion Man','Carved mammoth'],
  1654:['Rock engravings','Round petroglyph'],
  1723:['Rock shelter','Stone tools'],
  1740:['Bangudae Terrace','Bangudae replica'],
  1743:['Animal paintings','Horse replica'],
  441:['Terracotta warriors']
}
const label=item=>labels[active]?.[index]||item.title.split(' · ').slice(1).join(' · ')||item.title
const originals='/unesco/nautilus/inspect/specimens/'
function load(item){
  if(!item?.file)return null
  const img=new Image()
  img.alt=item.alt
  img.decoding='async'
  img.onload=img.onerror=()=>{if(img===current)refresh?.()}
  img.src=window.NautilusGL?.scienceCache?.()
    ? new URL('./specimens/'+item.file+'.jpg',import.meta.url).href
    : originals+item.file
  return img
}
function select(n){
  const i=wrap(n)
  current=i===wrap(index+1)&&upcoming?upcoming:load(items[i])
  index=i
  upcoming=items.length>1?load(items[wrap(i+1)]):null
  due=performance.now()+4000
}
function controls(){
  play.textContent=paused?'Play':'Pause'
  play.setAttribute('aria-label',paused?'Resume exhibits':'Pause exhibits')
}
function step(delta){
  if(!items.length)return
  paused=true
  select(index+delta)
  controls()
  refresh()
}
prev.onclick=()=>step(-1)
next.onclick=()=>step(1)
play.onclick=()=>{paused=!paused;due=performance.now()+4000;controls()}
drawer.addEventListener('toggle',()=>{
  refresh?.()
  if(drawer.open&&!gallery.hidden&&window.NautilusGL)play.focus({preventScroll:true})
})
window.addEventListener('keydown',e=>{
  if(!drawer.open||gallery.hidden||e.defaultPrevented||!gallery.contains(document.activeElement))return
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){
    if(note.scrollHeight<=note.clientHeight)return
    const down=e.key==='ArrowDown'
    if((!down&&note.scrollTop<=0)||(down&&note.scrollTop+note.clientHeight>=note.scrollHeight-1))return
    e.preventDefault();e.stopPropagation()
    paused=true;controls()
    note.scrollTop+=(down?1:-1)*Math.max(24,note.clientHeight*.75)
  }else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();e.stopPropagation();step(e.key==='ArrowLeft'?-1:1)
  }
},true)
function updateDrawer(item,ready){
  if(!drawer.open)return
  const key=active+'-'+index+'-'+ready
  if(gallery.dataset.key===key)return
  gallery.dataset.key=key
  gallery.querySelector('small').textContent='SCIENCE   /   '+(index+1)+' OF '+items.length
  gallery.querySelector('strong').textContent=labels[active]?.[index]?item.title.split(' · ')[0]+' · '+label(item):item.title
  note.textContent=item.note
  note.scrollTop=0
  imageBox.replaceChildren()
  if(ready)imageBox.append(current)
  else imageBox.textContent=item.file?item.alt:item.value
  controls()
}
function cards(site,id){
  const record=readout.catalog?.get(id)
  const rows=[...(plates[id]||[])]
  const name=site.name||record?.name
  const meta=[record?.category||site.category,site.country||record?.countries?.join(', '),
    record?.year?'Inscribed '+record.year:''].filter(Boolean).join(' · ')
  if(rows.length<2){
    for(const model of (record?.models||[]).slice(0,3)){
      rows.push({title:'Collection record',value:model.name,note:[name,model.name,model.coverage,model.credit].filter(Boolean).join(' · ')})
    }
    rows.push({title:'World Heritage site',value:site.component||name,note:[name,meta].filter(Boolean).join(' · ')})
    if(rows.length<2){
      const value=record?.year||site.category||'UNESCO'
      rows.push({title:record?.year?'Inscription year':'Site category',value,note:[name,meta,record?.criteria].filter(Boolean).join(' · ')})
    }
  }
  return rows
}
function lines(ctx,value,y,max,width,px){
  const words=String(value).split(/\s+/),rows=[]
  ctx.font='bold '+px+'px system-ui'
  let line=''
  for(const word of words){
    if(line&&ctx.measureText(line+' '+word).width>width){rows.push(line);line=''}
    line+=(line?' ':'')+word
  }
  if(line)rows.push(line)
  const visible=rows.slice(0,max)
  if(rows.length>max)visible[max-1]+='…'
  visible.forEach((row,i)=>{
    const h=y+(i-(visible.length-1)/2)*(px+3)
    ctx.strokeText(row,233,h,width)
    ctx.fillText(row,233,h,width)
  })
}
export function drawSiteScience(ctx,repaint){
  refresh=repaint
  const site=readout.site
  const id=String(site?.catalogId||site?.id||'').replace(/^unesco-/,'')
  if(!/^\d+$/.test(id)||!get('objectInfo').hidden){
    gallery.hidden=true
    panel.classList.remove('showCollection')
    if(active)imageBox.replaceChildren()
    active='';current=upcoming=null;items=[]
    return false
  }
  if(id!==active){
    active=id;items=cards(site,id);paused=false;upcoming=null;index=0
    imageBox.replaceChildren()
    note.textContent='';gallery.querySelector('strong').textContent=''
    gallery.dataset.key=''
    select(0)
  }
  gallery.hidden=false
  panel.classList.add('showCollection')
  if(!paused&&performance.now()>=due && (!current||current.complete||performance.now()>due+4000))select(index+1)
  const item=items[index],ready=Boolean(current?.naturalWidth)
  updateDrawer(item,ready)
  ctx.save()
  ctx.beginPath();ctx.arc(233,233,233,0,Math.PI*2);ctx.clip()
  const bg=ctx.createRadialGradient(180,140,10,233,233,270)
  bg.addColorStop(0,'#16455a');bg.addColorStop(1,'#041325')
  ctx.fillStyle=bg;ctx.fillRect(0,0,466,466)
  if(ready){
    const w=current.naturalWidth,h=current.naturalHeight,fit=Math.max(466/w,466/h)
    ctx.drawImage(current,(466-w*fit)/2,(466-h*fit)/2,w*fit,h*fit)
    const fade=ctx.createLinearGradient(0,0,0,466)
    fade.addColorStop(0,'#03121eea');fade.addColorStop(.31,'#03121e00')
    fade.addColorStop(.60,'#03121e00');fade.addColorStop(1,'#03121efa')
    ctx.fillStyle=fade;ctx.fillRect(0,0,466,466)
  }
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round'
  ctx.strokeStyle='#031322dc';ctx.lineWidth=6;ctx.fillStyle='#ffd09b'
  lines(ctx,'SCIENCE  '+(index+1)+' / '+items.length,67,1,260,30)
  if(!ready){
    ctx.fillStyle='#e2fffb'
    lines(ctx,item.value||item.alt,216,4,354,40)
  }
  ctx.fillStyle='#fff6df'
  lines(ctx,label(item),365,2,308,33)
  for(let i=0;i<items.length;i++){
    ctx.beginPath();ctx.arc(233+(i-(items.length-1)/2)*20,420,i===index?6:4,0,Math.PI*2)
    ctx.fillStyle=i===index?'#78fff1':'#c2d5df99';ctx.fill()
  }
  ctx.restore()
  return true
}
const style=document.createElement('style')
style.textContent=`
#scienceDrawer .showCollection>#scienceEmpty,#scienceDrawer .showCollection>#scienceReadout{display:none!important}
#scienceDrawer .siteCollection:not([hidden]){display:grid;grid-template-columns:43% minmax(0,1fr);gap:3%;height:calc(100% - 46px);min-height:130px;color:#effaff;text-align:left}
#scienceDrawer .plateImage{min-height:0;display:grid;place-items:center;overflow:hidden;background:#0a2235;border-radius:12px;color:#9ff6f0;text-align:center;font-size:clamp(14px,2vw,28px)}
#scienceDrawer .plateImage img{width:100%;height:100%;min-height:0;object-fit:contain}
#scienceDrawer .plateInfo{display:flex;flex-direction:column;gap:5px;min-height:0;overflow:hidden}
#scienceDrawer .plateInfo small{color:#8ff2e4;letter-spacing:.07em}
#scienceDrawer .plateInfo strong{color:#ffcb8c;line-height:1.15}
#scienceDrawer .plateNote{overflow:auto;flex:1;min-height:0;font-size:clamp(12px,1.4vw,22px);line-height:1.33;white-space:normal}
#scienceDrawer .plateKeys{display:flex;gap:6px}
#scienceDrawer .plateKeys button{flex:1;min-width:0;min-height:34px;padding:3px 8px;font-size:16px}
#scienceDrawer .plateKeys button:focus{outline:2px solid #ffb673;outline-offset:-3px}
`
document.head.append(style)
