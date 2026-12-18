"""Mirror only the current projector's tour counters to the local inspection report."""
import datetime,json,pathlib,subprocess,sys,time
out=pathlib.Path(sys.argv[1])
adb=['adb','-s',sys.argv[2]]
def device(*args):
    return subprocess.check_output(adb+list(args),timeout=12,stderr=subprocess.DEVNULL,text=True).strip()
assert device('shell','getprop','ro.serialno')==sys.argv[3]
expected={r['id'] for r in json.load(open(out/'properties.json'))}
end=time.monotonic()+8*3600
last=None
while time.monotonic()<end:
    try:
        if device('shell','getprop','ro.serialno')!=sys.argv[3]:break
        raw=device('exec-out','run-as','institute.castalia.astrarium.projector','cat','files/heritage-flights.csv')
        samples=device('exec-out','run-as','institute.castalia.astrarium.projector','cat','files/heritage-metrics.csv')
        metrics={}
        for line in samples.splitlines():
            fields=line.split(',')
            if len(fields)!=5:continue
            key=fields[0].removeprefix('unesco-')
            dark,bright,contrast,edge=map(float,fields[1:])
            flags=[]
            if dark>.65:flags.append('very dark')
            if bright>.65:flags.append('highlights')
            if contrast<7:flags.append('low contrast')
            if edge<.002:flags.append('limited fine detail')
            metrics[key]=dict(dark=dark,bright=bright,contrast=contrast,edge=edge,flags=flags)
        rows={}
        for line in raw.splitlines():
            fields=line.split(',')
            if len(fields)!=7:continue
            key,elapsed,frames,changes,w,h,mode=fields
            key=key.removeprefix('unesco-')
            if key not in expected or key not in metrics:continue
            rows[key]=dict(ms=int(elapsed),draws=int(frames),moving=int(changes),fps=round(1000*int(frames)/int(elapsed),1),size=w+'×'+h,layer=mode,screen=metrics[key])
        if rows and (raw,samples)!=last:
            state=dict(asOf=datetime.datetime.now().astimezone().isoformat(timespec='seconds'),rows=rows)
            for name,body in [('flight.json',json.dumps(state)),('flight.js','window.measured='+json.dumps(state)+';')]:
                f=out/(name+'.part');f.write_text(body);f.replace(out/name)
            print(state['asOf'],len(rows),flush=True);last=(raw,samples)
            if len(rows)==len(expected):break
    except (OSError,ValueError,subprocess.SubprocessError):pass
    if '--once' in sys.argv:break
    time.sleep(18)
