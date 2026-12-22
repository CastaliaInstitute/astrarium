"""Prepare new performances for the live festival script using the sibling cast."""
import sys, subprocess, wave, json, re
from pathlib import Path
import numpy as np
import parselmouth as pm
from parselmouth.praat import call
from piper_tts import PiperVoice,SynthesisConfig

# Caption number, delivery, dialogue. Keep the other cast recordings and score.
lines={
6:('excited',"Lula's in the show!"),
7:('excited',"The Shadow Festival!"),
15:('warm',"Your turn, Lula!"),
17:('soft',"Lula? Why'd you stop?"),
18:('soft',"I can barely see her wings."),
20:('warm',"They'll see you dance. I promise."),
21:('excited',"Let's fly to Mexico!"),
22:('play',"I can find you by your tune!"),
29:('warm',"I'd know those wings anywhere."),
64:('excited',"Tap with me. Can you feel it?"),
65:('play',"Finn! A cloud in your hair!"),
66:('play',"Can I have some?"),
89:('play',"Is that a pool in the trees?"),
90:('warm',"It's a cenote! Look down!"),
93:('warm',"Tap your drum. Watch the water."),
97:('play',"Look! I'm making moon shapes."),
98:('soft',"One more plip?"),
102:('excited',"Finn! We've got two Lulas!"),
103:('play',"Hello, upside-down Lula!"),
105:('play',"Quick! Go left!"),
106:('play',"Hey! She's copying!"),
111:('soft',"Is that her shadow?"),
113:('warm',"Let's find a shadow on land."),
124:('play',"Oops! That was my foot!"),
127:('play',"My toes are ready!"),
135:('play',"Can she borrow that one?"),
136:('play',"A round one? Try flapping it!"),
139:('play',"What if we shine it on a wall?"),
145:('play',"All those steps?"),
146:('excited',"Tap the steps with me!"),
154:('play',"A little door!"),
158:('warm',"Hello! Tap back!"),
159:('play',"Oh no! Two Finns!"),
171:('play',"Lula, we found your stage!"),
183:('play',"Her wings look all crinkly!"),
184:('play',"We need a smooth screen."),
185:('excited',"The curtain on Nautilus!"),
186:('soft',"Can you hear our ship?"),
187:('play',"Two curtains?"),
188:('play',"I'll hide too!"),
189:('soft',"Listen for my brother."),
190:('soft',"Now listen over here."),
191:('play',"Which side sounds like Finn?"),
192:('warm',"Point to Finn!"),
194:('excited',"Now find our ship!"),
212:('soft',"Too small. I can't see her."),
214:('excited',"Lula! You're HUGE!"),
219:('warm',"Just a little flutter."),
221:('soft',"I'll do it with you, Lula."),
222:('warm',"You start. I'll copy you."),
225:('soft',"Two taps. We'll follow you!"),
226:('warm',"I can dance to that!"),
227:('excited',"Tap to flap her wings!"),
230:('play',"Finn! You froze mid-wiggle!"),
232:('play',"I think I sat on mine!"),
233:('warm',"Slow taps. Sway with me."),
235:('soft',"One last dip, Lula!"),
236:('excited',"Even the back row saw you!"),
241:('soft',"See, Lula? I promised."),
265:('soft',"Now my shadow knows it, too."),
266:('play',"What about my toes?"),
267:('soft',"Two taps. Softly."),
268:('soft',"Night, little wings.")
}
# Retake individual phrases without changing previously approved deliveries.
retake=set(map(int,sys.argv[2:]))
assert retake<=lines.keys()
base=Path('artifacts/videos/voices/Children')
out=base/'Festival'
out.mkdir(exist_ok=True)
v=PiperVoice.load(sys.argv[1])
rows=[x.splitlines() for x in (base/'revised.srt').read_text().strip().split('\n\n')]
def ms(s):
 h,m,sec,f=map(int,re.split('[:,]',s))
 return ((h*60+m)*60+sec)*1000+f
def stamp(n):
 return f'{n//3600000:02}:{n//60000%60:02}:{n//1000%60:02},{n%1000:03}'
with wave.open(str(base/'dialogue.wav')) as w:
 audio=np.frombuffer(w.readframes(w.getnframes()),'<i2').copy()
manifest=[]
if retake:
 previous=[x.splitlines() for x in (out/'episode.srt').read_text().strip().split('\n\n')]
 saved={r[0]:r for r in json.loads((out/'takes.json').read_text())}
 with wave.open(str(out/'dialogue.wav')) as w:
  prior=np.frombuffer(w.readframes(w.getnframes()),'<i2')
for i,row in enumerate(rows):
 n=int(row[0])
 if n not in lines:continue
 mood,text=lines[n]
 role='Aleia' if n in (20,191) else row[2].split(':')[0]
 assert role in ['Finn','Aleia'],row
 boy=role=='Finn'
 a,b=map(ms,row[1].split(' --> '))
 stop=min(ms(rows[i+1][1][:12])-100,max(b,a+2850),{6:21580,192:971440,194:980520,235:1233030,267:1413300}.get(n,1430000))
 if retake and n not in retake:
  assert previous[i][2]==role+': '+text
  audio[a*24:stop*24]=prior[a*24:stop*24]
  row[:]=previous[i];manifest.append(saved[n]);continue
 speaker=110 if boy else 66
 speed={'soft':1.38,'warm':1.27,'excited':1.16,'play':1.22}[mood]
 rate=(25400 if boy else 24400)+{'soft':-400,'warm':0,'excited':500,'play':270}[mood]
 words=text.replace('cenote','seh no tay').replace('Nautilus','Naw tih lus')
 cfg=SynthesisConfig(speaker_id=speaker,length_scale=speed,noise_scale=.34,noise_w_scale=.38)
 ids=[v.phonemes_to_ids(p) for p in v.phonemize(words) if p]
 parts=[]
 for ph in ids:
  x=v.phoneme_ids_to_audio(ph,cfg).flatten()
  ix=np.flatnonzero(abs(x)>.005)
  if len(ix):parts.extend([x[max(0,ix[0]-460):ix[-1]+680],np.zeros(2450)])
 x=np.concatenate(parts[:-1])
 def sox(samples,hz,*fx):
  return np.frombuffer(subprocess.check_output(['sox','-t','f32','-r',str(hz),'-c','1','-','-t','f32','-r','24000','-',*fx],input=samples.astype('<f4').tobytes()),'<f4').copy()
 snd=pm.Sound(sox(x,rate),24000)
 pitch=(238 if boy else 284)+{'soft':-13,'warm':0,'excited':18,'play':9}[mood]
 x=call(snd,'Change gender',85,530,1.085 if boy else 1.055,pitch,1.12,1.01).values[0]
 length=(stop-a)*24
 if len(x)>length:x=sox(x,24000,'tempo','-s',str(len(x)/length))[:length]
 assert len(x)>5000 and np.isfinite(x).all()
 x*=min(.69/np.max(abs(x)),(.095 if mood=='soft' else .116)/np.sqrt(np.mean(x*x)))
 x[:140]*=np.linspace(0,1,140);x[-140:]*=np.linspace(1,0,140)
 audio[a*24:b*24]=0
 audio[a*24:a*24+len(x)]=(x*32000).astype('<i2')
 row[1]=stamp(a)+' --> '+stamp(a+len(x)//24)
 row[2]=role+': '+text
 manifest.append([n,role,speaker,rate,ids,stop-a,speed])
 print(n,role,round(len(x)/24000,2),text,flush=True)
assert len(manifest)==len(lines)
(out/'takes.json').write_text(json.dumps(manifest))
(out/'episode.srt').write_text('\n\n'.join('\n'.join(row) for row in rows)+'\n')
with wave.open(str(out/'dialogue.wav'),'wb') as w:
 w.setparams((1,2,24000,0,'NONE',''));w.writeframes(audio.tobytes())
