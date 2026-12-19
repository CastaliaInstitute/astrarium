// Holst, The Planets, Op. 32. Each cue uses the viewer's orchestral
// MIDI performance (see planets/README.md). Keys are image IDs, not order.
// Movement, first bar (one-based), seconds from planets/suite.json.
export const cues = {
  0: ['mercury', 1, 0.0],
  1: ['neptune', 1, 0.0],
  2: ['mars', 26, 61.4754],
  3: ['venus', 1, 0.0],
  4: ['saturn', 1, 0.0],
  5: ['jupiter', 166, 186.5338],
  6: ['jupiter', 191, 211.1239],
  7: ['venus', 37, 144.2044],
  8: ['jupiter', 149, 166.3699],
  9: ['mars', 91, 221.3114],
  10: ['venus', 17, 66.0482],
  11: ['neptune', 65, 319.3953],
  12: ['jupiter', 95, 93.436],
  15: ['mars', 151, 368.8523],
  16: ['jupiter', 211, 248.4245],
  17: ['saturn', 22, 78.75],
  18: ['venus', 58, 206.2674],
  19: ['mercury', 84, 65.9022],
  20: ['mercury', 148, 120.7592],
  21: ['neptune', 40, 190.2586],
  22: ['mercury', 196, 161.5017],
  23: ['uranus', 45, 66.3832],
  24: ['uranus', 112, 155.0596],
  25: ['venus', 81, 281.0784],
  26: ['jupiter', 260, 321.1103],
  27: ['neptune', 24, 109.1363],
  28: ['mars', 110, 268.0326],
  29: ['saturn', 93, 310.568],
  30: ['saturn', 122, 412.6133],
  31: ['venus', 109, 393.2972],
  32: ['jupiter', 333, 395.8006],
  33: ['uranus', 166, 229.0317],
};

// Play the same render as the planet tour. A blocked deep link can be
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
      const [name,barNumber,start]=cue;
      button.title='Holst · '+name[0].toUpperCase()+name.slice(1)+' · bar '+barNumber;
      // Android asset interception and simple servers return the whole
      // movement. A blob URL permits accurate seeks without HTTP ranges.
      const controller=request=new AbortController();
      fetch('./planets/'+name+'.m4a',{signal:controller.signal})
        .then(response=>{
          if(!response.ok)throw Error('Missing movement');
          return response.blob();
        }).then(data=>{
          if(request!==controller)return;
          url=URL.createObjectURL(data);
          audio=new Audio(url);
          audio.volume=.65;
          audio.currentTime=start;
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
    reset(){if(audio){audio.currentTime=cue[2];audio.volume=.65;}},
    step(progress){
      if(audio&&playing)audio.volume=.65*Math.min(1,Math.max(0,(1-progress)*16));
    },
    close
  };
}
