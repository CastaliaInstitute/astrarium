// Stable public keys are independent of gallery order and translated titles.
const paintings={
  0:'along-the-river-during-the-qingming-festival',1:'dwelling-in-the-fuchun-mountains',
  2:'view-of-toledo',3:'view-of-delft',4:'clearing-after-rain-on-mount-inwang',
  5:'the-hay-wain',6:'fine-wind-clear-morning',7:'the-oxbow',
  8:'the-heart-of-the-andes',9:'niagara',10:'impression-sunrise',
  11:'the-starry-night',12:'golden-summer-eaglemont',15:'the-great-wave-off-kanagawa',
  16:'the-rocky-mountains-landers-peak',17:'a-gorge-in-the-mountains',
  18:'the-lake-at-hakone',19:'sudden-shower-at-shono',
  20:'venice-from-the-porch-of-madonna-della-salute',21:'two-men-contemplating-the-moon',
  22:'sunshower-at-nihonbashi',23:'sudden-shower-over-shin-ohashi-bridge',
  24:'nevada-falls-yosemite',25:'merced-river-yosemite-valley',
  26:'view-of-yosemite-valley',27:'canadian-rockies-lake-louise',
  28:'grand-canyon-of-the-yellowstone',
  29:'mountain-of-the-holy-cross',30:'holy-cross-colorado-etching',
  31:'mountains-in-colorado',32:'colorado-grays-and-torreys-peaks',
  33:'mountain-gorge-colorado',
  34:'mont-sainte-victoire-and-the-viaduct',35:'wheat-field-with-cypresses',
  36:'the-harvesters',37:'ville-davray',38:'the-seine-at-bougival',
  39:'a-washerwoman-at-eragny',40:'river-wye-liber-studiorum'
};
const params=new URLSearchParams(location.search);
export const requested=params.has('projection')?'':params.get('mission')||'';
export function artKey(work) {
  const id=work.image.split('/').pop().split('.')[0];
  return 'art-'+(paintings[id]||id);
}
export function placeKey(item) {
  const slug=value=>String(value).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'');
  const key=item.coast??item.catalogId??item.id??item.name;
  return 'place-'+slug(item.kind)+'-'+slug(key);
}
export function missionURL(key) {
  const url=new URL('./saucer-world.html',location.href);
  url.searchParams.set('mission',key);
  return url.href;
}
export function remember(key) {
  if(!params.has('projection') && !params.has('display'))
    history.replaceState(history.state,'',missionURL(key));
}
export function copyButton(readKey,label='Copy link') {
  const b=document.createElement('button');
  b.type='button';
  b.className='copyMission';
  b.textContent=label;
  b.title='Copy direct mission link';
  let timer;
  b.onclick=async()=>{
    const key=readKey();
    if(!key)return;
    const url=missionURL(key);
    try {
      await navigator.clipboard.writeText(url);
      clearTimeout(timer);
      b.textContent='Copied';
      timer=setTimeout(()=>{b.textContent=label},1500);
    } catch {
      window.prompt('Copy this mission link',url);
    }
  };
  return b;
}
