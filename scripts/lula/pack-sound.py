"""Make separate dialogue and instrumental cues for the Reality View script."""
import json, os, subprocess
from pathlib import Path
root=Path(os.environ.get('LULA_RENDER_ROOT','/tmp/lula/paper'))
dest=Path('player/projectorlauncher/build/episodeAssets/lula/cues')
dest.mkdir(parents=True,exist_ok=True)
score=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import {script} from './scripts/lula/episode.mjs'
import fs from 'node:fs'
console.log(JSON.stringify(script(JSON.parse(fs.readFileSync(process.argv[1])))))
""",root/'studio/shots.json']))
# 24 kHz PCM avoids codec priming and decoder startup at every cue boundary.
# Use the left channel of the stereo bed on the mono projector.
import wave
for name,src in [('voice',Path('artifacts/videos/voices/Children/Festival/dialogue.wav')),('music',root/'studio/bed.wav')]:
    with wave.open(str(src),'rb') as stream:
        assert stream.getframerate()==24000 and stream.getsampwidth()==2
        for i,scene in enumerate(score):
            data=stream.readframes(round(scene['seconds']*24000))
            if stream.getnchannels()==2:
                data=memoryview(data).cast('h')[::2].tobytes()
            assert len(data)==round(scene['seconds']*24000)*2
            # Release the score into silence before a wait, then ease back in.
            if name=='music':
                samples=memoryview(bytearray(data)).cast('h')
                boundaries=[]
                if scene['wait']:boundaries.append(len(samples))
                if i and score[i-1]['wait']:boundaries.append(0)
                if scene['at'] in (1156,1410):boundaries.append(100800 if scene['at']==1156 else 81600)
                if scene.get('move')=='freeze':
                    a,b=11*24000,318*1000
                    samples[a:b]=memoryview(bytes(2*(b-a))).cast('h')
                    boundaries.extend([a,b])
                for boundary in boundaries:
                    for j in range(max(0,boundary-2160),min(len(samples),boundary+2160)):
                        x=min(1,abs(j-boundary)/2160)
                        samples[j]=round(samples[j]*x*x*(3-2*x))
                data=samples.tobytes()
            (dest/f'{name}{i}.pcm').write_bytes(data)
for old in dest.glob('*.ogg'):
    old.unlink()

# Align the joint tracks to the new performances, including Aleia's promise.
import re
def millis(text):
    h,m,s,f=map(int,re.split('[:,]',text))
    return ((h*60+m)*60+s)*1000+f
parts={'Finn':0,'Aleia':2,'MIMO':1,'Mimo':1}
lines=[]
for block in (Path('artifacts/videos/voices/Children/Festival/episode.srt')).read_text().strip().split('\n\n'):
    _,when,text=block.splitlines()
    role=text.split(':')[0]
    if role in parts:lines.append((*map(millis,when.split(' --> ')),parts[role]))
shots=json.loads((root/'studio/shots.json').read_text())
faces=[[0,0,0] for _ in range(218*24)]
for i,c in enumerate(score):
    if c['kind']=='travel':continue
    data=memoryview((dest/f'voice{i}.pcm').read_bytes()).cast('h')
    for j in range(round(c['seconds']*24)):
        at=round(1000*(c['at']+j/24))
        ix=round((c['offset']+j/24)*24)
        face=[0,0,0]
        for a,b,who in lines:
            if a<=at<b:
                peak=max(map(abs,data[j*1000:j*1000+1000]),default=0)
                face[who]=min(.95,peak/5000)
        if c['kind']=='cast':faces[ix]=face
        else:shots[c['index']]['faces'][ix]=face
(dest.parent/'festival-faces.json').write_text(json.dumps(faces))
(dest.parent/'festival-shots.json').write_text(json.dumps(shots))

# Reuse the same source calls the listener learned during flight.
for name in ('ship','finn'):
    (dest/(name+'.pcm')).write_bytes((root/'dance'/(name+'.raw')).read_bytes())
