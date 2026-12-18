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
        rows={}
        for line in raw.splitlines():
            fields=line.split(',')
            if len(fields)!=7:continue
            key,elapsed,frames,changes,w,h,mode=fields
            key=key.removeprefix('unesco-')
            if key not in expected:continue
            rows[key]=dict(ms=int(elapsed),draws=int(frames),moving=int(changes),fps=round(1000*int(frames)/int(elapsed),1),size=w+'×'+h,layer=mode)
        if rows and raw!=last:
            state=dict(asOf=datetime.datetime.now().astimezone().isoformat(timespec='seconds'),rows=rows)
            for name,body in [('flight.json',json.dumps(state)),('flight.js','window.measured='+json.dumps(state)+';')]:
                f=out/(name+'.part');f.write_text(body);f.replace(out/name)
            print(state['asOf'],len(rows),flush=True);last=raw
            if len(rows)==len(expected):break
    except (OSError,ValueError,subprocess.SubprocessError):pass
    if '--once' in sys.argv:break
    time.sleep(18)
