import {regionalCues} from './regional-art-cues.js';

// Art MIDI selections. Each cue begins at the indicated score bar.
export const cues = {
  0: ["Chinese traditional · Shier Chonglou", 1, 0],
  1: ["Chinese traditional · Mo Li Hua", 1, 0],
  2: ["Rimsky-Korsakov · Capriccio espagnol", 1, 0.0],
  3: ["Mozart · Clarinet Concerto", 360, 718.0],
  4: ["Korean traditional · Arirang", 1, 0],
  5: ["Handel · Organ Concerto, Op. 4 No. 6 · Larghetto", 1, 0.0],
  6: ["Japanese traditional · Medeta", 1, 0],
  7: ["Dvořák · New World Symphony · Largo", 7, 36.0],
  8: ["Rossini · William Tell Overture", 176, 298.889],
  9: ["Wagner · Das Rheingold · Prelude", 91, 187.2501],
  10: ["Debussy · The Girl with the Flaxen Hair", 1, 0.0],
  11: ["Debussy · Clair de lune", 2, 2.25],
  12: ["Tchaikovsky · Violin Concerto · Canzonetta", 13, 29.3462],
  15: ["Japanese traditional · Matsuri-bayashi", 1, 0],
  16: ["Beethoven · Symphony No. 7 · Poco sostenuto", 1, 0.0],
  17: ["Wagner · Forest Murmurs", 12, 22.0],
  18: ["Japanese traditional · Sakura", 1, 0],
  19: ["Japanese traditional · Gombei ga tane maku", 1, 0],
  20: ["Rossini · The Barber of Seville", 26, 103.125],
  21: ["Fauré · Pavane", 5, 9.6],
  22: ["Ryukyuan song · Dittrich · Ryūkyū-bushi", 1, 0],
  23: ["Japanese traditional · Jizuki-uta", 1, 0],
  24: ["Dvořák · Slavonic Dance, Op. 72 No. 1", 1, 0.0],
  25: ["Handel · Organ Concerto, Op. 4 No. 6 · Andante allegro", 1, 0.0],
  26: ["Mozart · Jupiter Symphony", 1, 0.0],
  27: ["Grieg · Piano Concerto · Adagio", 1, 0.0],
  28: ["Beethoven · Coriolan Overture", 1, 0.0],
  29: ["Wagner · Parsifal · Prelude", 5, 45.3],
  30: ["Mozart · Masonic Funeral Music", 1, 0.0],
  31: ["Johann Strauss II · Artists’ Life", 17, 45.7143],
  32: ["Tchaikovsky · Waltz of the Snowflakes", 9, 8.0833],
  33: ["Tchaikovsky · Pathétique · Finale", 1, 0.0],
  34: ["Bizet · The Pearl Fishers · Prelude", 1, 0],
  35: ["Brahms · Symphony No. 1 · Andante sostenuto", 1, 0],
  36: ["Handel · Organ Concerto, Op. 4 No. 6 · Allegro moderato", 1, 0],
  37: ["Elgar · Enigma Variations · Dorabella", 1, 0],
  38: ["Saint-Saëns · Aquarium", 1, 0],
  39: ["Mozart · Oboe Concerto, K. 314", 1, 0],
  40: ["Elgar · Enigma Variations · Nimrod", 1, 0],
  ...regionalCues,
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
      button.title=name+' · bar '+barNumber;
      // Android asset interception and simple servers return the whole
      // cue. A blob URL permits accurate seeks without HTTP ranges.
      const controller=request=new AbortController();
      fetch('./art-flight/audio/'+id+'.m4a?v=regional1',{signal:controller.signal})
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
    step(progress,tempo=1,expression=1){
      if(audio&&playing&&Math.abs(audio.playbackRate-tempo)>.01)audio.playbackRate=tempo;
      if(audio&&playing)audio.volume=.65*expression*Math.min(1,Math.max(0,(1-progress)*16));
    },
    close
  };
}
