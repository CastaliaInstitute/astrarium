"""Render the project's GeneralUser GS bank into small pitched note sets.
Requires fluidsynth, sox and numpy. MIDI timebase 480, 120 BPM.
"""
import struct, subprocess, tempfile, wave, shutil
from pathlib import Path
import numpy as np
root=Path(__file__).resolve().parents[1]/'parent-pwa'
bank=root/'vendor/gm-1'
out=root/'flight-music'
out.mkdir(exist_ok=True)
shutil.copy(bank/'GeneralUser.txt',out/'GeneralUser.txt')
def vlq(n):
    a=[n&127]
    while n>127:
        n>>=7
        a.insert(0,128|(n&127))
    return bytes(a)
with tempfile.TemporaryDirectory() as t:
    t=Path(t)
    sf=t/'flight.sf2'
    sf.write_bytes((bank/'bank-aa').read_bytes()+(bank/'bank-ab').read_bytes())
    # Program, first sample, number of minor thirds
    for program,first,count in [(0,42,15),(11,51,12),(12,51,12),(24,42,14),(32,27,12),(40,54,13),(42,33,13),(43,27,12),(45,39,14),(46,39,16),(48,36,16),(60,42,14),(68,60,11),(69,54,12),(71,51,13),(73,60,11),(75,60,11)]:
        track=bytes([0,192,program])
        for i in range(count):
            key=first+i*3
            track+=vlq(960 if i else 0)+bytes([144,key,86])+vlq(2880)+bytes([128,key,0])
        track+=vlq(960)+bytes([255,47,0])
        midi=t/'source.mid'
        midi.write_bytes(struct.pack('>4sIHHH4sI',b'MThd',6,0,1,480,b'MTrk',len(track))+track)
        wav=t/'notes.wav'
        subprocess.run(['fluidsynth','-niq','-R','0','-C','0','-r','22050','-F',str(wav),str(sf),str(midi)],check=True)
        with wave.open(str(wav)) as f:
            x=np.frombuffer(f.readframes(f.getnframes()),dtype='<i2').reshape(-1,2).mean(axis=1)
        chunks=[]
        for i in range(count):
            y=x[i*88200:i*88200+70560].copy()
            # Balance each register without turning quiet releases into noise.
            rms=np.sqrt(np.mean(y[:15000]**2))
            if rms<2:raise ValueError((program,i,rms))
            y*=min(26000/max(abs(y)),6000/rms)
            y[-4410:]*=np.linspace(1,0,4410)
            chunks.append(y)
        subprocess.run(['sox','-t','s16','-L','-r','22050','-c','1','-','-C','4',str(out/f'{program}.ogg')],input=np.concatenate(chunks).astype('<i2').tobytes(),check=True)
        print(program,flush=True)
