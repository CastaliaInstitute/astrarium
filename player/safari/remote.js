// Android TV directional focus for the two pairs of drawer handles.
const rail = document.querySelector('.handles');
const tabs = Array.from(rail.querySelectorAll('button'));
const map = document.querySelector('#navigation-map');
const activeTab = () => rail.querySelector('[aria-expanded=true]');
const panelFor = tab => document.getElementById(tab.getAttribute('aria-controls'));

function items(tab) {
  const panel = panelFor(tab);
  const controls = Array.from(panel.querySelectorAll('select,button,a[href]'));
  if (panel.contains(map) && map.contentDocument) {
    controls.push(...map.contentDocument.querySelectorAll('.pin,#watch[href]'));
  }
  // Put the main action first. Keep close reachable with Up and Back.
  const available=controls.filter(item=>item.getClientRects().length&&!item.disabled);
  return available.filter(item=>!item.classList.contains('panel-close'))
    .concat(available.filter(item=>item.classList.contains('panel-close')));
}

function step(list, current, direction) {
  const index = list.indexOf(current);
  const next=list[(index + direction + list.length) % list.length];
  if(!next)return;
  next.focus({preventScroll:true});
  if(next.closest('.console-panel'))next.scrollIntoView({block:'nearest'});
}

function remote(event) {
  const key = event.key;
  if(event.target.tagName==='CANVAS'&&key==='Enter'){
    event.preventDefault();
    tabs[0].focus({preventScroll:true});
    return;
  }
  if (!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(key)) return;
  const tab = activeTab();
  const target = event.target;
  if (target.tagName === 'CANVAS' && !tab) return;
  event.preventDefault();
  event.stopPropagation();
  if (tab && !tabs.includes(target)) {
    const outward=tab.dataset.edge==='left'?'ArrowLeft':'ArrowRight';
    if(key===outward)tab.click();
    else if(key==='ArrowUp'||key==='ArrowDown'){
      step(items(tab),target,key==='ArrowDown'?1:-1);
    }
    return;
  }
  if (!tabs.includes(target)) {
    (tab || tabs[0]).focus({preventScroll:true});
    return;
  }
  const horizontal=key==='ArrowRight'||key==='ArrowLeft';
  const edge=horizontal?(key==='ArrowRight'?'right':'left'):target.dataset.edge;
  const row=horizontal?target.dataset.row:(target.dataset.row==='upper'?'lower':'upper');
  const next=tabs.find(t=>t.dataset.edge===edge&&t.dataset.row===row);
  if(tab)tab.click();
  next?.focus({preventScroll:true});
}

window.addEventListener('keydown', remote, true);
function focusPanel(tab){
  const first=items(tab)[0];
  if(first)first.focus({preventScroll:true});
}
new MutationObserver(()=>{
  const tab=activeTab();
  if(tab)focusPanel(tab);
}).observe(rail,{subtree:true,attributes:true,attributeFilter:['aria-expanded']});
map.addEventListener('load', () => {
  const doc = map.contentDocument;
  if (!doc) return;
  doc.defaultView.addEventListener('keydown',remote,true);
  const style = doc.createElement('style');
  style.textContent = '.embedded .map-panel{width:min(100%,calc((100vh - 52px)*.8835))}.map{height:min(calc(100vh - 52px),113.2vw)}.pins{left:0;right:0;top:0;bottom:0}.pin:focus,#watch:focus{outline:3px solid white}';
  doc.head.appendChild(style);
  const pins=doc.querySelector('#pins');
  if(!pins)return;
  const focusMap=()=>{
    const tab=activeTab();
    if(tab?.id==='navigation-toggle' && document.activeElement?.id==='navigation-close')focusPanel(tab);
  };
  if(pins.children.length)focusMap();
  else {
    const observer=new MutationObserver(()=>{observer.disconnect();focusMap();});
    observer.observe(pins,{childList:true});
  }
});
