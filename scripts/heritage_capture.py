"""Bounded, local-only sampling of the foreground HY320F UNESCO route.
Copy only the Reality View tour frame. Never retain another activity's view.
"""
import io,json,os,pathlib,re,subprocess,sys,time,select,datetime
import numpy as np
from PIL import Image
out=pathlib.Path(sys.argv[1]);shots=out/'projector';shots.mkdir(exist_ok=True)
adb=['adb','-s',sys.argv[2]];serial=sys.argv[3]
def run(*args,timeout=6):
    return subprocess.check_output(adb+list(args),timeout=timeout,stderr=subprocess.DEVNULL)
def foreground():
    return b'institute.castalia.astrarium.projector/institute.castalia.astrarium.projector.ProjectorActivity' in run('shell','dumpsys window |grep mCurrentFocus')
def check():
    return run('shell','getprop','ro.serialno').decode().strip()==serial and foreground()
def capture(key,photo):
    if not check():return
    data=run('exec-out','screencap','-p',timeout=14)
    if not foreground():return
    frame=Image.open(io.BytesIO(data))
    if frame.size!=(1920,1080):return
    # Ignore the top and bottom instruments and the hull in the middle.
    tiles=[]
    for left,right in [(.20,.40),(.60,.80)]:
        tile=frame.crop((round(1920*left),340,round(1920*right),748)).convert('L')
        tiles.append(np.asarray(tile,dtype=np.float32))
    dark=float(np.mean([(a<15).mean() for a in tiles]))
    bright=float(np.mean([(a>245).mean() for a in tiles]))
    contrast=float(np.mean([a.std() for a in tiles]))
    edges=float(np.mean([(np.abs(np.diff(a,axis=1))>12).mean() for a in tiles]))
    flags=[]
    if dark>.65:flags.append('very dark')
    if bright>.65:flags.append('highlights')
    if contrast<7:flags.append('low contrast')
    if edges<.002:flags.append('limited fine detail')
    if not photo:flags.append('check imagery')
    item=dict(dark=round(dark,4),bright=round(bright,4),contrast=round(contrast,1),edge=round(edges,5),flags=flags,photo=photo,
        time=datetime.datetime.now().astimezone().isoformat(timespec='seconds'))
    frame.thumbnail((800,450))
    frame.convert('RGB').save(shots/(key+'.jpg'),quality=90)
    rows[key]=item
    for target,body in [('visual.json',json.dumps(rows)),('visual.js','window.visual='+json.dumps(rows)+';')]:
        part=out/(target+'.part');part.write_text(body);part.replace(out/target)
    print(key,len(rows),item['time'],flags,flush=True)
meta=json.load(open(out/'properties.json'));expected={s['id'] for s in meta}
rows=json.load(open(out/'visual.json')) if (out/'visual.json').exists() else {}
end=time.monotonic()+8*3600
assert check()
while time.monotonic()<end and len(rows)<len(expected):
    proc=None
    try:
        if run('shell','getprop','ro.serialno').decode().strip()!=serial:break
        pid=run('shell','pidof','institute.castalia.astrarium.projector').decode().strip()
        if not pid.isdigit():break
        proc=subprocess.Popen(adb+['logcat','-T','1','--pid='+pid,'-v','epoch','-s','RealityGL:I'],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,bufsize=0)
        key=None;last=time.monotonic()
        while time.monotonic()<end and time.monotonic()-last<180:
            if not select.select([proc.stdout],[],[],20)[0]:continue
            line=proc.stdout.readline().decode(errors='replace')
            if not line:break
            match=re.search(r'Native flyover unesco-(\d+)',line)
            if match:
                key=match[1];photo=False;start=float(line.split()[0]);last=time.monotonic()
            elif 'Native flyover ' in line or 'Shared flight table active' in line:key=None
            if key is None or key not in expected or key in rows:continue
            if 'Imagery ready unesco-'+key in line:photo=True
            if ' FPS draws=' not in line:continue
            elapsed=float(line.split()[0])-start
            if elapsed>9.5:key=None;continue
            if elapsed>=6.4 and (photo or elapsed>=8.3):
                try:capture(key,photo)
                except (OSError,subprocess.SubprocessError,ValueError):pass
                key=None
                if len(rows)==len(expected):break
        if time.monotonic()-last>=180:break
    except (OSError,subprocess.SubprocessError):time.sleep(8)
    finally:
        if proc is not None:proc.terminate()
