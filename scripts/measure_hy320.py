"""Passively measure a foreground HY320 Reality View. Does not start or stop an app."""
import argparse
import json
import math
import statistics
import subprocess
import time

PACKAGE = 'institute.castalia.astrarium.projector'
MAX_NS = 2**63-1

def samples(text):
    lines=text.strip().splitlines()
    if not lines or not lines[0].isdigit():
        raise ValueError('Missing display refresh period')
    stamps=set()
    for row in lines[1:]:
        parts=row.split()
        if len(parts)!=3 or not all(p.isdigit() for p in parts):
            continue
        when=int(parts[1])
        if 0 < when < MAX_NS:
            stamps.add(when)
    return int(lines[0]), stamps

def report(stamps,period):
    frames=sorted(set(stamps))
    if len(frames)<2:
        raise ValueError('At least two fresh presentation timestamps required')
    gaps=sorted((b-a)/1e6 for a,b in zip(frames,frames[1:]))
    seconds=(frames[-1]-frames[0])/1e9
    return dict(presentations=len(frames),span_seconds=seconds,
                fps=len(gaps)/seconds,refresh_hz=1e9/period,
                median_ms=statistics.median(gaps),p95_ms=gaps[math.ceil(.95*len(gaps))-1],
                max_ms=gaps[-1],over_50ms=sum(x>50 for x in gaps))

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--device',default='192.168.86.76:5555')
    parser.add_argument('--seconds',type=int,default=30,choices=range(5,61),metavar='5..60')
    args=parser.parse_args()
    def device(cmd):
        return subprocess.check_output(['adb','-s',args.device,'shell',cmd],text=True,timeout=8)
    def foreground():
        return any('mResumedActivity' in line and PACKAGE+'/' in line
                   for line in device('dumpsys activity activities').splitlines())
    if not foreground():
        raise SystemExit('Reality View is not foreground. Display left unchanged.')
    candidates=[s for s in device('dumpsys SurfaceFlinger --list').splitlines()
                if s.startswith('SurfaceView - '+PACKAGE+'/') and 'Activity#' in s]
    if len(candidates)!=1:
        raise SystemExit('No unique Reality View surface')
    import shlex
    command='dumpsys SurfaceFlinger --latency '+shlex.quote(candidates[0])
    period,initial=samples(device(command))
    cutoff=max(initial,default=0)
    fresh=set()
    start=time.monotonic()
    while time.monotonic()-start<args.seconds:
        time.sleep(1)
        refresh,window=samples(device(command))
        if refresh!=period or not window or not foreground():
            raise SystemExit('Display changed or viewer closed, measurement incomplete')
        if len(window)>=126 and min(window)>max(fresh,default=cutoff):
            raise SystemExit('Presentation history overflowed during a poll')
        fresh.update(t for t in window if t>cutoff)
    result=report(fresh,period)
    if result['span_seconds'] < args.seconds*.9:
        raise SystemExit('Insufficient fresh presentations across the measurement interval')
    print(json.dumps(dict(layer=candidates[0],**result),indent=2))

if __name__=='__main__':
    main()
