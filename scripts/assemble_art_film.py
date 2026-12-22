"""Mux rendered art chapters with the current scores and chapter metadata.
Run after scripts/render_art_film.mjs. Requires FFmpeg and NumPy.
"""
import json, pathlib, subprocess, os, zipfile
import numpy as np

root=pathlib.Path('parent-pwa/art-flight').resolve()
tmp=pathlib.Path(os.environ.get('ART_FILM_TMP','/tmp/astrarium-art-film')).resolve()
items=json.loads((tmp/'items.json').read_text())
assert len(items)==39 and len({x['id'] for x in items})==39
rate=48000
def run(args):
    subprocess.run(['ffmpeg','-nostdin','-v','error','-y',*map(str,args)],check=True)
def escape(s):
    return str(s).replace('\\','\\\\').replace('=','\\=').replace(';','\\;').replace('#','\\#').replace('\n',' ')
with (tmp/'film.pcm').open('wb') as audio, (tmp/'list.txt').open('w') as listing, (tmp/'chapters.txt').open('w') as meta:
    print(';FFMETADATA1\ntitle=Astrarium Reality View · Art Flights\nartist=Astrarium',file=meta)
    for index,item in enumerate(items):
        ident=item['id']
        video=tmp/f'{ident}.mp4'
        assert video.exists(),video
        print("file '"+str(video).replace("'","'\\''")+"'",file=listing)
        data=subprocess.check_output(['ffmpeg','-nostdin','-v','error','-i',str(root/'audio'/f'{ident}.m4a'),
             '-t','16','-ar',str(rate),'-ac','2','-f','f32le','-'])
        samples=np.frombuffer(data,dtype='<f4').reshape(-1,2).copy()
        assert len(samples)==rate*16,(ident,len(samples))
        rms=float(np.mean(samples*samples)**.5)
        assert rms>.0001,(ident,rms)
        samples*=min(.88/max(float(abs(samples).max()),.001),.10/rms,4)
        n=rate//4
        samples[:n]*=np.linspace(0,1,n,dtype=np.float32)[:,None]
        samples[-n:]*=np.linspace(1,0,n,dtype=np.float32)[:,None]
        audio.write(samples.astype('<f4').tobytes())
        print('[CHAPTER]\nTIMEBASE=1/1000\nSTART=%d\nEND=%d\ntitle=%s · %s'%(
          index*16000,(index+1)*16000,escape(item['title']),escape(item['name'])),file=meta)
dest=tmp/'art-flight.mp4'
run(['-f','concat','-safe','0','-i',tmp/'list.txt','-f','f32le','-ar',rate,'-ac','2','-i',tmp/'film.pcm',
     '-f','ffmetadata','-i',tmp/'chapters.txt','-map','0:v:0','-map','1:a:0',
     '-map_metadata','2','-map_chapters','2','-c:v','copy','-c:a','aac','-b:a','192k',
     '-movflags','+faststart',dest])
host=tmp/'art-flight-host.mp4'
run(['-i',dest,'-map','0:v:0','-map','0:a:0','-map_metadata','0','-map_chapters','0',
     '-c:v','libx264','-preset','medium','-b:v','1000k','-maxrate','1300k',
     '-bufsize','2600k','-threads','6','-c:a','aac','-b:a','128k','-movflags','+faststart',host])
dest=host
run(['-xerror','-i',dest,'-f','null','-'])
probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_chapters','-show_streams','-show_format','-of','json',str(dest)]))
assert len(probe['chapters'])==len(items)
assert abs(float(probe['format']['duration'])-len(items)*16)<.1
# Publish only after the complete movie decodes successfully.
import shutil
shutil.copy2(dest,root/'art-flight.mp4')
shutil.copy2(tmp/'items.json',root/'items.json')
with zipfile.ZipFile(root/'art-scores.zip','w',compression=zipfile.ZIP_DEFLATED) as archive:
    for item in items:
        ident=item['id']
        cue=root/'regional'/f'{ident}.mid'
        if not cue.exists(): cue=root/'midi'/f'{ident}.mid'
        archive.write(cue,f"{ident}-{item['key']}.mid")
print('Wrote',root/'art-flight.mp4',len(items),'chapters')
