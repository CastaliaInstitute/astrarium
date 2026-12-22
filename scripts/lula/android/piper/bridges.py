from pathlib import Path
from piper_tts import PiperVoice,SynthesisConfig
import sys, wave,numpy as np, json
d=Path('artifacts/videos/voices/Children')
v=PiperVoice.load(sys.argv[1])
bridges=[
 (86750,89950,"Tonight, Lula had a show in a secret theatre."),
 (721150,725000,"To get in, they had to find a door that answered back."),
 (910350,915900,"The ball blocked the light. Could Lula do that with her wings?")]
for start,end,text in bridges:
 parts=[]
 for a in v.synthesize(text,SynthesisConfig(speaker_id=v.config.speaker_id_map['p225'],length_scale=.96,noise_scale=.31,noise_w_scale=.34)):
  x=a.audio_float_array
  ix=np.flatnonzero(abs(x)>.004)
  parts.append(x[max(0,ix[0]-330):ix[-1]+810]);parts.append(np.zeros(3500))
 x=np.concatenate(parts[:-1])
 print(start,len(x)/22050,(end-start)/1000)
 x*=min(.76/max(abs(x)),.112/np.sqrt(np.mean(x*x)))
 with wave.open(str(d/f'{start}.wav'),'wb') as w:
  w.setparams((1,2,22050,0,'NONE',''));w.writeframes((x*32000).astype('<i2').tobytes())
(d/'bridges.json').write_text(json.dumps(bridges))
