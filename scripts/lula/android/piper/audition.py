"""Render the launch acting test locally from the same Piper model and Android clips."""
from pathlib import Path
import sys, wave
import numpy as np
from piper_tts import PiperVoice, SynthesisConfig

cache, original, output = map(Path, sys.argv[1:])
v = PiperVoice.load(cache / 'voice.onnx')
rate = 24000
def read(path):
    with wave.open(str(path)) as f:
        assert f.getframerate()==rate
        return np.frombuffer(f.readframes(f.getnframes()),'<i2')/32768

def phrase(words, pace, notes, gain, speaker=236):
    ph = ['ʃ']*4+['!'] if words=='Shh' else v.phonemize(words)[0]
    cfg = SynthesisConfig(speaker_id=v.config.speaker_id_map[f'p{speaker}'],length_scale=pace,noise_scale=.33,noise_w_scale=.48)
    x = v.phoneme_ids_to_audio(v.phonemes_to_ids(ph),cfg).flatten()
    active = np.flatnonzero(abs(x)>.006)
    x = x[max(0,active[0]-350):active[-1]+500]
    if words == "Shh":
        # Sustain the fricative with overlapping grains from its unvoiced middle.
        centre = len(x)//2
        grain = x[centre-420:centre+420]
        hiss = np.zeros(13500)
        rng = np.random.default_rng(5)
        for offset in range(0,len(hiss)-len(grain),210):
            hiss[offset:offset+len(grain)] += np.hanning(len(grain))*np.roll(grain,rng.integers(len(grain)))
        x = hiss
    steps = np.linspace(0,len(x)-1,len(notes))
    pos = np.arange(len(x))
    pitch = (1.115 if speaker==232 else 1.035)*2**(np.interp(pos,steps,notes)/12)
    time = np.cumsum(rate/(22050*pitch))
    y = np.interp(np.arange(time[-1]),time,x)
    y *= min(.78/abs(y).max(),.113/np.sqrt(np.mean(y*y)))
    y *= np.interp(np.linspace(0,1,len(y)),np.linspace(0,1,len(gain)),gain)
    fade = np.linspace(0,1,180)
    y[:180]*=fade
    y[-180:]*=fade[::-1]
    return y

def rest(seconds):
    return np.zeros(round(seconds*rate))
def sequence(*pieces):
    return np.concatenate(pieces)
scenes = [
(179.22,181.48,sequence(phrase('Shh',1,[0,0],[.3,.62,.17]),rest(.18),phrase('Our ship is asleep.',1.14,[.6,0,-1,-1.8],[.72,.78,.48]))),
(194.3,195.47,phrase('She wiggled!',1.02,[.2,1.9,1,-.4],[.81,1.14,.88])),
(210.3,211.59,phrase("She's floating!",1.04,[0,.6,2.4,1.8,.8],[.75,1.15,1.02])),
(213.15,215.15,sequence(phrase('Oops!',.98,[1.4,1.8,0],[1,.87]),rest(.24),phrase('Down she goes.',1.09,[1.8,.9,-1,-2.4],[1.03,.83,.65]))),
(247.3,248.46,phrase("Let's fly!",1.08,[0,.8,2.6,1.2],[.87,1.08,1.1])),
(254.98,256.18,phrase('Up we go!',1.24,[2,1,0,2.8,1.2],[1.05,.85,1.13],232))]
old=read(original)
for name,index in [('original',0),('acted',1)]:
    parts=[]
    for start,end,clip in scenes:
        print(start,round(len(clip)/rate,2))
        parts.extend([clip if index else old[round(start*rate):round(end*rate)],rest(.48)])
    with wave.open(str(output/(name+'.wav')),'wb') as w:
        w.setparams((1,2,rate,0,'NONE',''))
        w.writeframes((np.clip(sequence(*parts),-1,1)*32000).astype('<i2').tobytes())
