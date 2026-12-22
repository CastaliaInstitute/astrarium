// Keep a DOM caption above both the WebGL canvas and the native projector surface.
function createSiteCaption() {
  const caption = document.createElement('div');
  caption.id = 'tour-site-caption';
  caption.hidden = true;
  caption.setAttribute('dir', 'auto');
  const style = document.createElement('style');
  style.textContent = `
    #tour-site-caption {
      position: fixed; z-index: 3; pointer-events: none; left: 50%;
      bottom: calc(18px + env(safe-area-inset-bottom, 0px));
      transform: translateX(-50%); width: max-content;
      max-width: min(780px, calc(100vw - 190px)); box-sizing: border-box;
      padding: 8px 16px; border-radius: 8px; background: rgba(7,52,83,.88);
      color: white; text-align: center; font: 600 clamp(15px,1.45vw,26px)/1.24 system-ui;
      overflow-wrap: anywhere; text-wrap: balance; box-shadow: 0 2px 8px #001b3138;
    }
    @media(max-width:600px) {
      #tour-site-caption {max-width:calc(100vw - 28px); bottom:calc(84px + env(safe-area-inset-bottom,0px)); font-size:14px; padding:6px 10px}
    }
    @media(max-height:450px) {
      #tour-site-caption {max-width:calc(100vw - 178px); bottom:8px; font-size:13px; padding:4px 8px}
    }
  `;
  document.head.append(style);
  document.body.append(caption);
  const property = document.getElementById('property');
  let name = '';
  const read = () => { name = property.textContent.trim(); };
  read();
  new MutationObserver(read).observe(property, {childList:true, subtree:true, characterData:true});
  let last = '';
  return (home, flight) => {
    const next = home ? '' : flight?.destination ? 'To ' + flight.destination : name;
    if (next === last) return;
    caption.textContent = last = next;
    caption.hidden = !next;
  };
}
