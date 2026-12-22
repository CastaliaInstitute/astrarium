"""Offline voice-direction trial. Requires numpy and praat-parselmouth."""
from pathlib import Path
import json,wave,subprocess as sp
import numpy as np, parselmouth as pm
from parselmouth.praat import call
root=Path("artifacts/videos/voices")
out=root/"Phrasing"
out.mkdir(exist_ok=True)
R=24000
with wave.open(str(root/"Sleepyhead/dialogue.wav")) as w:
    raw=np.frombuffer(w.readframes(w.getnframes()),'<i2')/32768
track=raw.copy()
lines=json.loads((root/"lines.json").read_text())
# Relative pitch in semitones, local vowel length and dynamics.
directions={
87:([2,3,-1,0,2,1,-1,2],[1.15,.65,.65,1,1.1,1.1],[1,.8,.8,1,.95]),
88:([.7,3,1,.4,3.2,5],[1.25,1.28,1.16,1.27],[.86,1.06,.93,.88]),
89:([2.6,3,-1,0,.4,1.1,0,2.8,1,-2.1],[1.1,.63,.75,1.05,1.18,1.23],[1.05,.8,.93,1,1.1,.82]),
90:([0,1.3,.8,-.6,1.5,-1],[1,1.12,.98,1.12],[.86,1,.94,.91]),
91:([0,1.3,0,2.9,1,0,2,.4,-.4,2.7],[1.04,1.09,1.35,1.1,1.22],[.9,1.04,.75,1,.89]),
92:([2.8,2,0,2,-1.1],[1.15,1,1.18],[1.12,.95,1.03]),
93:([0,1.4,0,-.4,1.5,.3,2.2,1.4],[1.1,.95,1.1,1.25],[1,.91,1,.93]),
193:([0,.4,-1.7,1.7,0],[1,1.15,1.2],[1,.87,1.07]),
194:([-.5,.6,2,3.7,2.3,.7],[1.28,1.18,1.45],[.76,.95,1,.87]),
195:([1.6,1,.5,-.8,2.1,3.2],[1.04,1.01,1.22,1.3],[.86,1,.86,1]),
196:([1,2,0,-.6,2.4,1,2,-1.6],[1.08,.98,1.12,1.14],[1,.95,1.12,.94]),
197:([1,1.6,-.4,0,1.4,0,-1],[1.05,.98,1.1,1.06],[.96,1,.91,1,.85]),
198:([0,1.6,.5,2.3,4,1.5],[1.1,1.08,1.5,1.45],[.84,1,1.12,.94])}
def curve(x,v):
    return np.interp(x,np.linspace(0,1,len(v)),v)
for n,(notes,length,gain) in directions.items():
    _,a,b,role,text=lines[n-1]
    a=(a-230 if n==194 else a)*24
    b=b*24
    x=raw[a:b]
    voiced=np.flatnonzero(abs(x)>.012)
    lo=max(0,voiced[0]-1100)
    hi=min(len(x),voiced[-1]+1550)
    x=x[lo:hi]
    snd=pm.Sound(x,R)
    man=call(snd,"To Manipulation",.01,110 if role=="Aleia" else 72,520)
    pitch=call(man,"Extract pitch tier")
    dur=call(man,"Extract duration tier")
    pts=[(call(pitch,"Get time from index",j),call(pitch,"Get value at index",j)) for j in range(1,call(pitch,"Get number of points")+1)]
    call(pitch,"Remove points between",0,snd.duration)
    for t,f in pts:
        call(pitch,"Add point",t,f*2**(curve((t-pts[0][0])/max(.01,pts[-1][0]-pts[0][0]),notes)/12))
    for t,k in zip(np.linspace(0,snd.duration,len(length)),length):
        call(dur,"Add point",t,k)
    call([pitch,man],"Replace pitch tier")
    call([dur,man],"Replace duration tier")
    y=call(man,"Get resynthesis (overlap-add)").values[0]
    y*=curve(np.linspace(0,1,len(y)),gain)
    y*=min(1,.81/max(abs(y)))
    fade=np.linspace(0,1,120)
    y[:120]*=fade
    y[-120:]*=fade[::-1]
    assert a+lo+len(y)<lines[n][1]*24
    track[a:b]=0
    track[a+lo:a+lo+len(y)]=y
    print(n,round((a+lo+len(y)-b)/R,2))
def save(name,x):
    with wave.open(str(out/name),'wb') as w:
        w.setparams((1,2,R,0,'NONE',''))
        w.writeframes((x*32768).astype('<i2').tobytes())
def demo(src):
    return np.concatenate([np.r_[src[a*24:b*24],np.zeros(8400)] for a,b in [(498320,499650),(501250,503960),(510600,513360),(1059870,1061610),(1062320,1063870),(1081320,1082850)]])
save("Comparison.wav",np.r_[demo(raw),np.zeros(R),demo(track)])
save("Takes.wav",demo(track))
save("dialogue.wav",track)
for title,start,seconds in [('Reflection',489,34),('Shadow',1056,28)]:
    cmd=['ffmpeg','-v','error','-y']
    for src in ['artifacts/videos/Rodless/puppets-xibalba.mp4','/tmp/lula/paper/studio/bed.wav',out/'dialogue.wav']:
        cmd+=['-ss',str(start),'-i',str(src)]
    sp.run(cmd+['-filter_complex','[2:a]highpass=f=72,acompressor=threshold=0.17:ratio=2:makeup=1.23,pan=stereo|c0=c0|c1=c0[dialogue];[1:a][dialogue]amix=inputs=2:duration=shortest:normalize=0,volume=1.13,aresample=48000,alimiter=limit=0.72:level=0:latency=1[mix]','-t',str(seconds),'-map','0:v','-map','[mix]','-map','0:s','-map_chapters','-1','-c:v','libx264','-preset','veryfast','-crf','17','-c:a','aac','-b:a','160k','-c:s','mov_text','-movflags','+faststart',str(out/(title+'.mp4'))],check=True)
