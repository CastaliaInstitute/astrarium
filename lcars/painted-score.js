// Holst, The Planets, Op. 32. Each cue uses the viewer's orchestral
// MIDI performance (see planets/README.md). Keys are image IDs, not order.
// Movement, first bar (one-based), seconds from planets/suite.json.
export const cues = {
  0: ['mercury', 1, 0.0],
  1: ['venus', 37, 144.2044],
  2: ['saturn', 64, 219.7578],
  3: ['jupiter', 166, 186.5338],
  4: ['saturn', 22, 78.75],
  5: ['venus', 58, 206.2674],
  6: ['jupiter', 149, 166.3699],
  7: ['jupiter', 191, 211.1239],
  8: ['jupiter', 211, 248.4245],
  9: ['mars', 151, 368.8523],
  10: ['venus', 1, 0.0],
  11: ['neptune', 40, 190.2586],
  12: ['venus', 81, 281.0784],
  15: ['mars', 110, 268.0326],
  16: ['jupiter', 229, 284.4245],
  17: ['saturn', 1, 0.0],
  18: ['venus', 17, 66.0482],
  19: ['mars', 26, 61.4754],
  20: ['mercury', 196, 161.5017],
  21: ['neptune', 1, 0.0],
  22: ['mercury', 148, 120.7592],
  23: ['mercury', 84, 65.9022],
  24: ['uranus', 112, 155.0596],
  25: ['venus', 98, 354.272],
  26: ['jupiter', 248, 308.6965],
  27: ['venus', 109, 393.2972],
  28: ['mars', 91, 221.3114],
  29: ['saturn', 93, 310.568],
  30: ['jupiter', 260, 321.1103],
  31: ['jupiter', 333, 395.8006],
  32: ['venus', 123, 445.2013],
  33: ['neptune', 65, 319.3953],
};

// Each sampled cue starts at its selected score bar. A blocked deep link can be
// started explicitly in Flight without interrupting the visual route.
export function installArtScore(bar) {
  const button=document.createElement('button');
  button.type='button';
  bar.querySelector('output').before(button);
  let request, url, audio, cue, playing=false, blocked=false, enabled=true;
  function paint(){
    button.hidden=!cue;
    button.textContent=blocked?'Play music':enabled?'Music on':'Music off';
    button.setAttribute('aria-pressed',String(enabled&&!blocked));
  }
  function resume(){
    if(!audio || !playing || !enabled)return;
    const track=audio;
    track.play().catch(error=>{
      if(audio!==track || !playing || !enabled || error.name==='AbortError')return;
      blocked=true;
      paint();
    });
  }
  button.onclick=()=>{
    enabled=blocked||!enabled;
    blocked=false;
    if(enabled)resume();else audio?.pause();
    paint();
  };
  function close(){
    playing=false;
    request?.abort();
    request=null;
    if(url)URL.revokeObjectURL(url);
    url=null;
    if(audio){
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      audio=null;
    }
    cue=null;
    blocked=false;
    paint();
  }
  return {
    select(id){
      close();
      cue=cues[id];
      if(!cue)return;
      const [name,barNumber]=cue;
      button.title='Holst · '+name[0].toUpperCase()+name.slice(1)+' · bar '+barNumber;
      // Android asset interception and simple servers return the whole
      // cue. A blob URL permits accurate seeks without HTTP ranges.
      const controller=request=new AbortController();
      fetch('./art-flight/audio/'+id+'.m4a',{signal:controller.signal})
        .then(response=>{
          if(!response.ok)throw Error('Missing art cue');
          return response.blob();
        }).then(data=>{
          if(request!==controller)return;
          url=URL.createObjectURL(data);
          audio=new Audio(url);
          audio.volume=.65;
          audio.currentTime=0;
          resume();
        }).catch(()=>{
          if(request===controller){
            button.textContent='Audio unavailable';
            button.disabled=true;
          }
        });
      button.disabled=false;
      paint();
    },
    play(){playing=true;blocked=false;paint();resume();},
    pause(){playing=false;audio?.pause();},
    reset(){if(audio){audio.currentTime=0;audio.volume=.65;}},
    step(progress){
      if(audio&&playing)audio.volume=.65*Math.min(1,Math.max(0,(1-progress)*16));
    },
    close
  };
}
