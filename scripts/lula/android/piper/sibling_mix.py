"""Fit the children's Android takes around the existing music, reactions and captions."""
from pathlib import Path
from child_script import changes
import json,wave,sys,re,subprocess as sp,numpy as np
import parselmouth as pm
from parselmouth.praat import call
# Pitch change in semitones at successive points in the voiced portion.
reading={
 1:[2,0,.2,1,-1],2:[-.5,1.7,2,.4],3:[1,0,-.5,1.6,.4],4:[.4,1.7,-.4],
 8:[1.3,0,-1,.6,2.6],9:[2.7,.4,1.2,0],16:[1,-.4,-1,-1.6],
 35:[.3,1,-.8,1.4,2.6],38:[2,-.4,1.7,.3],39:[0,-1,-1.5,-2],
 41:[-.4,1,-1],42:[1.3,2.2,.4],43:[2,0],45:[.2,2.6,.8],46:[2,1,.4],
 48:[1,0,-.8,-1.6],49:[-.6,-1,-1.5],50:[0,1.8,2,-.4],
 53:[1.2,.2,1.7,-1],55:[0,2.6,1],60:[.3,1,2.1,.6],
 100:[1.4,0,2.8,4],101:[2.3,0,.7,1.6,-1.5],103:[0,1.4,0,-.6,1.7],
 104:[2,.7,-.4],106:[.4,1.6,1,-.4],206:[-.6,1,3,1],207:[1,.4,2],
 208:[.7,1,-.2,2,-.8],210:[.3,1,3,.7]}
def act(x,n,line,size):
 question=line.endswith('?')
 points=reading.get(n)
 if points is None and question:
  points=[.3,.7,0,-.5,1.6] if line.split(': ')[1].startswith(('Can','Will','Shall','Is','Do','Are')) else [1,.5,1,-.5,-.9]
 if not points and not line.endswith('!'):points=[0,.4,.1,-.55]
 if not points:points=([.5,1.5,.4,-.4],[1,.2,1.6,.2],[.3,1,1.3,-.6])[n%3]
 sound=pm.Sound(x,24000)
 man=call(sound,'To Manipulation',.01,100,510)
 pt=call(man,'Extract pitch tier')
 values=[(call(pt,'Get time from index',i),call(pt,'Get value at index',i)) for i in range(1,call(pt,'Get number of points')+1)]
 if len(values)<4:return x
 call(pt,'Remove points between',0,sound.duration)
 for t,f in values:
  z=(t-values[0][0])/(values[-1][0]-values[0][0])
  d=np.interp(z,np.linspace(0,1,len(points)),points)
  call(pt,'Add point',t,min(495,f*2**(d*(.58 if line.startswith("Aleia") else .89)/12)))
 call([pt,man],'Replace pitch tier')
 dur=call(man,'Extract duration tier')
 scale=min(1.09 if line.startswith('Finn') else 1.06,max(1,size/len(x)-.045))
 for z,m in [(0,1),(.5,.98),(.84,1.09),(1,1.02)]:call(dur,'Add point',z*sound.duration,m*scale)
 call([dur,man],'Replace duration tier')
 return call(man,'Get resynthesis (overlap-add)').values[0].astype('<f4')
root=Path('artifacts/videos/voices')
D=root/'Children'
D.mkdir(exist_ok=True)
clips=Path(sys.argv[1])
R=24000
def ms(s):
 h,m,t,f=map(int,re.split('[:,]',s))
 return ((h*60+m)*60+t)*1000+f
with wave.open(str(root/'Sleepyhead/dialogue.wav')) as w:
 track=np.frombuffer(w.readframes(w.getnframes()),'<i2').copy()
rows=[]
for block in (root/'Sleepyhead/episode.srt').read_text().strip().split('\n\n'):
 n,when,line=block.splitlines()
 a,b=map(ms,when.split(' --> '))
 rows.append((int(n),a,b,line))
limits=[201700,226700,242400,971550,980650]
captions=[]
def stamp(ms):
 return f"{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02},{ms%1000:03}"
report=[]
for i,(n,a,b,line) in enumerate(rows):
 if not line.startswith(('Finn:','Aleia:')):
  captions.append((a,b,line))
  continue
 if n in changes:
  line=line.split(':')[0]+': '+changes[n].replace('Chichen Itza','Chichén Itzá').replace('loooong','long').replace('Shh!', 'Shush!')
 old=n-12 if n>60 else n if n<34 else -1
 if old==194:a-=230
 if n in (148,17):b+=650
 b+={53:510,244:350,87:420,35:850,166:255,80:350,186:320,148:190,132:300,238:245,34:170,192:160,44:130,29:175}.get(old,0)
 nextcue=rows[i+1][1] if i+1<len(rows) else 1430000
 extra=max(0,min(210,nextcue-b-250,min([g-b-180 for g in limits if g>b]+[210])))
 x=np.frombuffer(sp.check_output(['sox',str(clips/f'{n:03}.wav'),'-r','24000','-t','f32','-']),'<f4')
 ix=np.flatnonzero(abs(x)>.004)
 assert len(ix)>80
 x=x[max(0,ix[0]-600):ix[-1]+1100].copy()
 boy=line.startswith("Finn:")
 # Shift vocal resonance separately from voicing, keeping Finn a little older.
 snd=pm.Sound(x,24000)
 child=call(snd,"Change gender",85,530,1.085 if boy else 1.055,238 if boy else 284,1.02,1.01)
 x=child.values[0].astype('<f4')
 if n==9:
  # Answer Finn immediately. Leave the entire dance phrase clear.
  hits=np.flatnonzero(abs(x)>.004)
  gap=np.argmax(np.diff(hits))
  assert hits[gap+1]-hits[gap]>1200
  cut=(hits[gap]+hits[gap+1])//2
  yes=x[:cut].copy()
  yes*=min(.73/max(abs(yes)),.121/np.sqrt(np.mean(yes*yes)))
  at=28240
  assert at+len(yes)/24<29100
  track[at*24:at*24+len(yes)]=(yes*32000).astype('<i2')
  captions.append((at,at+900,"Aleia: Yes!"))
  line="Aleia: Look who's dancing too!"
  x=x[cut:].copy()
 size=(min(b+extra,28090 if n==8 else 1430000)-a)*24
 x=act(x,n,line,size)
 assert np.isfinite(x).all() and max(abs(x))>.001
 report.append((round(len(x)/size,2),n,line))
 if len(x)>size:
  x=np.frombuffer(sp.check_output(['sox','-t','f32','-r','24000','-c','1','-','-t','f32','-','tempo','-s',str(len(x)/size)],input=x.tobytes()),'<f4')[:size].copy()
 gain=.098 if any(word in line for word in ['asleep','quiet','little taps','back to bed']) else .118
 x*=min(.78/max(abs(x)),gain/np.sqrt(np.mean(x*x)))
 fade=np.linspace(0,1,160)
 x[:160]*=fade;x[-160:]*=fade[::-1]
 assert b+extra<=nextcue
 track[a*24:(b+extra)*24]=0
 track[a*24:a*24+len(x)]=(x*32000).astype('<i2')
 end=min(nextcue-20,max(a+1000,a+len(x)//24+160))
 if n==8:end=min(28220,end)
 captions.append((a,end,line))
for a,b,line in json.loads((D/'bridges.json').read_text()):
 x=np.frombuffer(sp.check_output(['sox',str(D/f'{a}.wav'),'-r','24000','-t','s16','-']),'<i2')
 assert len(x)<(b-a)*24 and not np.any(track[a*24:b*24])
 track[a*24:a*24+len(x)]=x
 captions.append((a,min(b,a+len(x)//24+130),line))
captions.sort()
assert len(captions)==270 and all(u[1]<=v[0] for u,v in zip(captions,captions[1:]))
(D/'revised.srt').write_text(''.join(f"{k}\n{stamp(a)} --> {stamp(b)}\n{line}\n\n" for k,(a,b,line) in enumerate(captions,1)))
print(len(report),sorted(report,reverse=True)[:8],flush=True)
with wave.open(str(D/'dialogue.wav'),'wb') as w:
 w.setparams((1,2,R,0,'NONE',''));w.writeframes(track.tobytes())
sp.run(
    [
        "ffmpeg",
        "-v",
        "error",
        "-y",
        "-i",
        "artifacts/videos/Rodless/puppets-xibalba.mp4",
        "-i",
        "/tmp/lula/paper/studio/bed.wav",
        "-i",
        str(D / "dialogue.wav"),
        "-i",str(D/"revised.srt"),
        "-filter_complex",
        "[2:a]highpass=f=72,acompressor=threshold=0.17:ratio=2:makeup=1.23,pan=stereo|c0=c0|c1=c0[dialogue];[1:a][dialogue]amix=inputs=2:duration=first:normalize=0,volume=1.13,aresample=48000,alimiter=limit=0.72:level=0:latency=1,atrim=duration=1430[full]",
        "-map",
        "0:v",
        "-map",
        "[full]",
        "-map",
        "3:s",
        "-map_chapters",
        "0",
        "-c:v",
        "copy",
        "-c:s",
        "mov_text","-metadata:s:s:0","language=eng",
        "-c:a",
        "aac",
        "-b:a",
        "80k",
        "-metadata:s:a:0",
        "language=eng",
        "-movflags",
        "+faststart",
        str(D / "puppets-xibalba.mp4"),
    ],
    check=True,
)
