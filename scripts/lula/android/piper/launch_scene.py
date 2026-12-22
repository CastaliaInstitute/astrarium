"""Local alternate launch scene. Run from repo root with the Piper build environment."""
from pathlib import Path
from piper_tts import PiperVoice, SynthesisConfig
import numpy as np
import subprocess as sp, wave,sys
cache=Path(sys.argv[1])
v=PiperVoice.load(cache/'voice.onnx')
out=Path('artifacts/videos/voices/Piper')
R=24000
start=176
dur=82
track=np.zeros(dur*R)
subs=[]
def say(t,name,line,speed=1.,rise=0,level=1):
    sid,pitch={'Finn':(232,1.10),'Aleia':(236,1.04),'MIMO':(245,1.04)}[name]
    cfg=SynthesisConfig(speaker_id=v.config.speaker_id_map[f'p{sid}'],length_scale=speed,noise_scale=.34,noise_w_scale=.48)
    pieces=[]
    for ph in v.phonemize(line.replace('MIMO','Meemo').replace('’',"'").replace('...','…')):
        x=v.phoneme_ids_to_audio(v.phonemes_to_ids(ph),cfg).flatten()
        ix=np.flatnonzero(abs(x)>.004)
        x=x[max(0,ix[0]-360):ix[-1]+500]
        pieces.extend([x,np.zeros(3500)])
    x=np.concatenate(pieces[:-1])
    time=np.cumsum(R/(22050*pitch)*2**(-np.interp(np.linspace(0,1,len(x)),[0,.4,.78,1],[0,rise*.25,rise,rise*.55])/12))
    y=np.interp(np.arange(time[-1]),time,x)
    if name=='MIMO':
        y*=.88+.12*np.cos(2*np.pi*39*np.arange(len(y))/R)
    y*=min(.73/abs(y).max(),.11/np.sqrt(np.mean(y*y)))*level
    y[:120]*=np.linspace(0,1,120)
    y[-120:]*=np.linspace(1,0,120)
    put(t,y,name+' — '+line)
def put(t,y,caption):
    a=round((t-start)*R)
    assert not np.any(track[a:a+len(y)]),caption
    track[a:a+len(y)]+=y
    subs.append((a,a+len(y),caption))
    print(round(t+len(y)/R,2),caption)
def snore(t,scale=1):
    x=np.arange(int(.69*R*scale))/R
    u=x/x[-1]
    rng=np.random.default_rng(3)
    phase=np.cumsum(2*np.pi*(98+38*u+4*np.sin(27*x))/R)
    noise=np.convolve(rng.normal(size=len(x)),np.ones(12)/12,'same')
    y=(.12*np.sin(phase)+.08*np.sin(2*phase)+.04*np.sin(4*phase)+noise*.15)*(.62+.38*np.sin(2*np.pi*23*x))*np.sin(np.pi*u)**.7
    breath=np.arange(int(.37*scale*R))/R
    f=breath/breath[-1]
    whistle=.065*np.sin(np.cumsum(2*np.pi*(680+175*np.sin(np.pi*f)-125*f)/R))*np.sin(np.pi*f)**1.6
    y=np.concatenate([y,np.zeros(1200),whistle])
    put(t,y,'[A little snore]')
snore(176.42)
say(177.6,'Finn','MIMO, are you snoring?',1,1.4)
say(179.55,'MIMO','I haven’t got a nose.',1.06,-.7)
snore(181.38,.81)
say(182.44,'Aleia','Finn! It’s the ship!',1.02,1.8)
say(184.85,'Finn','Oh, she’s fast asleep.',1.03,-1,.78)
say(186.72,'MIMO','Try my drum pad.')
say(188.85,'Finn','Just two little taps.',1.09,-.5,.84)
say(194.28,'Aleia','You tickled her!',1.04,2)
say(195.86,'Finn','You try!',1.05,1.4)
say(197.32,'MIMO','Tap twice, then lift your hands.',1.09)
say(210.3,'Aleia','It worked!',1.12,2)
say(211.66,'Finn','She’s up!',1.02,1.5)
snore(213.15,.92)
say(214.42,'Aleia','Oh, she’s gone back to bed.',1.04,-1.4)
say(217.44,'Finn','I do that.',1.09,-.6,.82)
say(219.24,'Aleia','I know you do!',1.03,1.1)
say(221.35,'Finn','All together this time.',1.02)
say(223.12,'Aleia','Two taps, then reach up!',1.02,1.5)
say(235.28,'MIMO','One eye open.',1.06,-.7)
say(237.02,'Finn','Come on, sleepyhead!',1,1.2)
say(239.14,'Aleia','Two taps. Wings out wide!',1.02,1.4)
say(247.28,'Aleia','She’s awake!',1.09,1.9)
say(249.1,'MIMO','Both eyes open.',1.05,-.8)
say(251.35,'Aleia','Finn, your wings!',1.05,1.8)
say(253.18,'Finn','Oh, right!',1,1.4)
say(254.94,'Finn','Up we go!',1.19,2)
def stamp(i):
    m=i//24
    return '00:%02d:%02d,%03d'%(m//60000,m//1000%60,m%1000)
with open(cache/'alt.srt','w') as f:
    for i,(a,b,line) in enumerate(subs):
        end=min(subs[i+1][0]-240 if i+1<len(subs) else len(track),max(b+3000,a+24000))
        print(i+1,stamp(a)+' --> '+stamp(end),line,'',sep='\n',file=f)
with wave.open(str(cache/'alt.wav'),'wb') as w:
    w.setparams((1,2,R,0,'NONE',''))
    w.writeframes((track*32000).astype('<i2').tobytes())
sp.run(['ffmpeg','-y','-v','error','-ss',str(start),'-i','artifacts/videos/puppets-xibalba.mp4',
        '-ss',str(start),'-i','/tmp/lula/paper/studio/bed.wav','-i',str(cache/'alt.wav'),'-i',str(cache/'alt.srt'),
        '-filter_complex','[2:a]highpass=f=72,acompressor=threshold=0.17:ratio=2:makeup=1.23,pan=stereo|c0=c0|c1=c0[voice];[1:a][voice]amix=inputs=2:duration=shortest:normalize=0,volume=1.13,aresample=48000,alimiter=limit=0.72:level=0:latency=1[mix]',
        '-map','0:v','-map','[mix]','-map','3:s','-map_chapters','-1','-t',str(dur),'-c:v','libx264','-preset','veryfast','-crf','18','-c:a','aac','-b:a','160k','-c:s','mov_text','-metadata:s:s:0','language=eng','-movflags','+faststart',str(out/'Sleepyhead.mp4')],check=True)
