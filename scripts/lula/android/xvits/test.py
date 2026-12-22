from pathlib import Path
import numpy as np, sys, types, wave, json
from piper_tts import espeakbridge as es
from xvits.runtime import XVits
root=Path(sys.argv[1])
out=Path('artifacts/videos/voices/XVits')
es.initialize(str(Path(es.__file__).parent/'espeak-ng-data'))
class Phonemizer:
 def phonemize(self,text,voice,keep_clause_breakers):
    es.set_voice(voice)
    return ' '.join(ph+end for ph,end,_ in es.get_phonemes(text))
sys.modules['espeak_phonemizer']=types.SimpleNamespace(Phonemizer=Phonemizer)
v=XVits(root/'model')
print(v.styles)
def say(t,s,seed=22):
 y=v.synthesize(t,style=s,seed=seed).flatten()
 return y*.76/max(abs(y))
def wav(p,x):
 with wave.open(str(p),'wb') as w:
    w.setparams((1,2,22050,0,'NONE',''))
    w.writeframes((np.clip(x,-1,1)*32000).astype('<i2').tobytes())
def reel(name,cues):
 parts=[]
 for i,(s,t) in enumerate(cues):
    y=say(t,s)
    wav(out/f'{name}-{i+1}-{s}.wav',y)
    parts.extend([y,np.zeros(11025)])
 wav(out/(name+'.wav'),np.concatenate(parts))
reel('Styles',[(s,'She’s gone back to bed.'.replace('’',"'")) for s in ['default','confused','happy','sad','laughing','enunciated']])
reel('Scene',[('confused','Two Loo-lahs?'),('happy',"Look! The other one's *upside* down!"),('enunciated',"It's Loo-lah's reflection."),('confused','When Loo-lah goes left, where does it go?'),('happy','Left too!'),('laughing','Her reflection wiggles!')])
# Capture one set of inputs per network to test ONNX compatibility on ARM Android.
class Probe:
 def __init__(self,key,model): self.key,self.model,self.done=key,model,False
 def run(self,outputs,feeds):
    result=self.model.run(outputs,feeds)
    if not self.done:
        with (root/'model'/(self.key+'.bin')).open('wb') as f:
            import struct
            def integer(n): f.write(struct.pack('>i',n))
            integer(len(feeds))
            for name,x in feeds.items():
                integer(len(name));f.write(name.encode())
                integer(x.ndim)
                for d in x.shape:integer(d)
                assert x.dtype in (np.float32,np.int64,np.int32)
                integer(x.itemsize if x.dtype!=np.int32 else 3)
                integer(x.nbytes);f.write(x.tobytes())
        if self.key=='acoustic': result[0].tofile(root/'expected.raw')
        self.done=True
    return result
for key,attr in [('encoder','enc'),('durations','dur'),('acoustic','ac'),('predictor','pred'),('prominence','prom')]:
 setattr(v,attr,Probe(key,getattr(v,attr)))
say("She's gone back to bed.",'laughing')
import subprocess as sp
def read(file):
 return np.frombuffer(sp.check_output(['sox',str(file),'-r','22050','-t','f32','-']),'<f4')
live=read(out.parent/'Sleepyhead/dialogue.wav')
parts=[]
for index,(start,end) in enumerate([(498.32,499.28),(501.25,503.55),(507.32,508.76),(510.6,513.35),(516.32,517.27),(532.32,533.88)]):
 for audio in [live[round(start*22050):round(end*22050)],read(next(out.glob(f'Scene-{index+1}-*.wav')))]:
    nz=np.flatnonzero(abs(audio)>.005)
    audio=audio[max(0,nz[0]-750):nz[-1]+900]
    parts.extend([audio*min(.85/max(abs(audio)),.11/np.sqrt(np.mean(audio**2))),np.zeros(9500)])
 parts.append(np.zeros(9400))
wav(out/'Piper-then-XVits.wav',np.concatenate(parts))
