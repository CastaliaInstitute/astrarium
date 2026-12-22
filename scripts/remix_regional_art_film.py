"""Replace the regional chapters' audio in the existing art film, preserving video.
Usage: python3 scripts/remix_regional_art_film.py input.mp4 output.mp4
Requires numpy and ffmpeg. Chapter order follows art-flight/items.json.
"""
import json,pathlib,subprocess,sys,tempfile
import numpy as np
root=pathlib.Path(__file__).resolve().parents[1]/'parent-pwa/art-flight'
ids={0,1,4,6,15,18,19,22,23,8,12,7,9,16,17,*range(24,34)}
items=json.loads((root/'items.json').read_text())
rate=44100
def run(args): subprocess.run(['ffmpeg','-loglevel','error','-y',*map(str,args)],check=True)
with tempfile.TemporaryDirectory() as tmp:
    raw=pathlib.Path(tmp)/'film.pcm'
    run(['-i',sys.argv[1],'-vn','-ar',rate,'-ac',2,'-f','s16le',raw])
    film=np.memmap(raw,dtype='<i2',mode='r+').reshape(-1,2)
    for index,item in enumerate(items):
        if item['id'] not in ids: continue
        start=index*16*rate
        count=min(16*rate,len(film)-start)
        if count<=0: continue
        data=subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(root/'audio'/f"{item['id']}.m4a"),
             '-t','16','-ar',str(rate),'-ac','2','-f','s16le','-'])
        cue=np.frombuffer(data,dtype='<i2').reshape(-1,2)[:count]
        n=len(cue)
        fade=np.ones(n,dtype=np.float32)
        f=min(int(rate*.4),n//2)
        fade[:f]=np.linspace(0,1,f);fade[-f:]=np.linspace(1,0,f)
        segment=film[start:start+n].astype(np.float32)*(1-fade[:,None])+cue.astype(np.float32)*fade[:,None]
        film[start:start+n]=np.clip(segment,-32768,32767).astype('<i2')
    film.flush()
    del film
    run(['-i',sys.argv[1],'-f','s16le','-ar',rate,'-ac',2,'-i',raw,
         '-map','0:v:0','-map','1:a:0','-map_metadata','0','-map_chapters','0',
         '-c:v','copy','-c:a','aac','-b:a','192k','-movflags','+faststart',sys.argv[2]])
