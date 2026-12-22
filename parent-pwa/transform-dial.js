// Watercraft and Train share the Nautilus starting pose in the movie.
const forms=[
  ['Nautilus',0,'M3 21Q24 9 45 21Q24 31 3 21ZM13 16C14 2 34 2 35 16M24 6V2M18 25L15 29M30 25L33 29'],
  ['Xolotl',7,'M7 9H37L43 16L36 19H9L5 14ZM11 19L15 24L10 32M20 19L23 25L21 32M31 19L28 26L33 32M37 19L40 26L38 32M36 13h2'],
  ['Axolotl',29.85,'M6 21Q21 6 37 13Q49 18 38 23Q28 27 18 21L3 28L9 21ZM31 12L27 4M34 12L34 3M37 12L41 5M29 24L33 31M19 22L15 29M39 17h1'],
  ['Humanoid',37.5,'M19 9Q18 1 24 1Q30 1 29 9ZM16 13H32L28 23H20ZM16 13L10 16L8 24M32 13L38 16L40 24M21 23L17 32M27 23L31 32'],
  ['Quetzalcoatl',50.8,'M24 17L14 7L2 4L8 15L20 22M24 17L34 7L46 4L40 15L28 22M20 22Q34 30 17 32M21 16L24 9L27 16M7 10L17 16M41 10L31 16'],
  ['Boat',0,'M4 17H44L36 26H12ZM12 17L17 9H31L36 17M24 9V3M4 30Q9 26 14 30T24 30T34 30T44 30'],
  ['Submarine',0,'M12 13H34Q44 13 46 21Q44 29 34 29H12Q5 28 5 21Q5 14 12 13ZM17 13V8H29V13M23 8V3H29M5 19L1 15V27L5 23M15 21H17M23 21H25M31 21H33'],
  ['Train',0,'M4 23H43L39 17H35V10H29V16H20V6H6V19H4ZM4 6H22M27 10H37M10 10H16V15H10ZM18 27A4 4 0 1 1 10 27A4 4 0 1 1 18 27M36 27A4 4 0 1 1 28 27A4 4 0 1 1 36 27M14 27H32M3 32H45']
];
export function installTransformDial(dial,select){
  const center=dial.querySelector('[data-select]');
  const icon=center.querySelector('path'), label=center.querySelector('strong');
  const status=center.querySelector('small');
  let current=0,preview=0,browsing=false,drag=null,suppress=false;
  function paint(){
    const [name,,path]=forms[preview];
    icon.setAttribute('d',path);
    label.textContent=name;
    status.textContent=(preview+1)+' / '+forms.length+' · '+(preview===current?'VIEW':'SELECT');
    center.setAttribute('aria-label','Select '+name);
    dial.style.setProperty('--angle',((preview-(forms.length-1)/2)*30)+'deg');
  }
  function browse(step){
    browsing=true;
    preview=(preview+step+forms.length)%forms.length;
    paint();
  }
  dial.querySelector('[data-prev]').onclick=()=>browse(-1);
  dial.querySelector('[data-next]').onclick=()=>browse(1);
  center.onclick=()=>{
    select(preview);
    center.blur();
    current=preview;
    browsing=false;
    paint();
  };
  dial.addEventListener('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0) return;
    suppress=false;
    drag={x:e.clientX,y:e.clientY,id:e.pointerId};
    e.target.setPointerCapture(e.pointerId);
  });
  dial.addEventListener('pointermove',e=>{
    if(!drag || drag.id!==e.pointerId || suppress) return;
    const dx=drag.x-e.clientX,dy=drag.y-e.clientY;
    const delta=Math.abs(dx)>Math.abs(dy)?dx:dy;
    if(Math.abs(delta)<Math.min(26,dial.clientWidth*.2)) return;
    suppress=true;
    browse(Math.sign(delta));
  });
  dial.addEventListener('click',e=>{
    if(suppress && e.detail){ e.preventDefault(); e.stopPropagation(); }
    suppress=false;
  },true);
  for(const type of ['pointerup','pointercancel']) dial.addEventListener(type,()=>{drag=null});
  dial.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.key.startsWith('Arrow')){
      e.preventDefault();
      browse(['ArrowLeft','ArrowDown'].includes(e.key)?-1:1);
      center.focus();
    }
    if(e.key==='Escape') sync(current,true);
  });
  function sync(index,reset=false){
    if(!reset && current===index) return;
    current=index;
    if(reset) browsing=false;
    if(!browsing) preview=current;
    paint();
  }
  paint();
  return {sync,count:forms.length,name:i=>forms[i][0],time:i=>forms[i][1]};
}
