"""Passively measure a foreground HY320 Reality View. Does not start or stop an app."""
import argparse
import json
import math
import statistics
import re
import subprocess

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
    # An average near 30 can hide alternating one- and three-refresh frames.
    # Infer the cadence from actual presentations, using the nominal display
    # period only to identify integer multiples close to it.
    ticks=[max(1,round(ms*1e6/period)) for ms in gaps]
    periods=[ms/count for ms,count in zip(gaps,ticks) if count<=8 and abs(ms*1e6/count-period)<period*.02]
    seconds=(frames[-1]-frames[0])/1e9
    import bisect
    windows=[(bisect.bisect_left(frames,t+5_000_000_000)-i)/5
             for i,t in enumerate(frames) if frames[-1]-t>=5_000_000_000]
    return dict(worst_5s_fps=min(windows,default=None),presentations=len(frames),span_seconds=seconds,
                fps=len(gaps)/seconds,refresh_hz=1e9/period,
                observed_refresh_hz=1000/statistics.median(periods) if periods else None,
                two_refresh_pct=100*ticks.count(2)/len(ticks),
                one_refresh=ticks.count(1),three_or_more=sum(n>=3 for n in ticks),
                median_ms=statistics.median(gaps),p95_ms=gaps[math.ceil(.95*len(gaps))-1],
                max_ms=gaps[-1],over_50ms=sum(x>50 for x in gaps))

def native_intervals(log, start, end):
    """Drop the first partial interval. Renderer counts are distinct from display FPS."""
    rows=[]
    for line in log.splitlines():
        match=re.search(r'^\s*(\d+[.]\d+).*RealityGL.*?(\d+)×(\d+).*?draws=(\d+) changed=(\d+)',line)
        if match and start<float(match[1])<=end:
            rows.append((float(match[1]),*map(int,match.groups()[1:])))
    if len(rows)<2 or rows[-1][0]<=rows[0][0]:
        return None
    seconds=rows[-1][0]-rows[0][0]
    draws=sum(row[3] for row in rows[1:])
    changes=sum(row[4] for row in rows[1:])
    return dict(span_seconds=seconds, viewports=sorted(set(f'{r[1]}x{r[2]}' for r in rows)),
                native_draws=draws, changed_samples=changes, repeated_samples=draws-changes,
                changed_per_second=changes/seconds)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--device',required=True)
    parser.add_argument('--seconds',type=int,default=30,choices=range(5,61),metavar='5..60')
    parser.add_argument('--layer',choices=('gles','window'),default='gles',
                        help='Use window for WebGL or gles for native orbit and flight')
    args=parser.parse_args()
    def device(cmd):
        return subprocess.check_output(['adb','-s',args.device,'shell',cmd],text=True,timeout=8)
    def foreground():
        return any(line.strip().startswith(('mResumedActivity', 'topResumedActivity', 'ResumedActivity:')) and PACKAGE+'/' in line
                   for line in device('dumpsys activity activities').splitlines())
    if not foreground():
        raise SystemExit('Reality View is not foreground. Display left unchanged.')
    model=device('getprop ro.product.model').strip()
    pid=device('pidof '+PACKAGE).strip()
    if not pid.isdigit():
        raise SystemExit('Expected one foreground projector process')
    layers=device('dumpsys SurfaceFlinger --list').splitlines()
    if args.layer=='window':
        candidates=[s for s in layers if s.startswith(PACKAGE+'/'+PACKAGE+'.ProjectorActivity#')]
    else:
        candidates=[s for s in layers
                    if (s.startswith('SurfaceView - '+PACKAGE+'/') and 'Activity#' in s)
                    or (s.startswith('SurfaceView['+PACKAGE+'/') and '](BLAST)#' in s)]
    if len(candidates)!=1:
        raise SystemExit('No unique Reality View surface')
    import shlex
    command='dumpsys SurfaceFlinger --latency '+shlex.quote(candidates[0])
    fresh=set()
    # Poll on-device so Wi-Fi delays cannot overflow the presentation ring.
    command=f'{command}; for i in $(seq 1 {args.seconds}); do sleep 1; echo SAMPLE; {command}; done'
    start=float(device("date +%s.%N").strip())
    data=subprocess.check_output(['adb','-s',args.device,'shell',command],text=True,timeout=args.seconds*2+12)
    end=float(device("date +%s.%N").strip())
    if device('pidof '+PACKAGE).strip()!=pid:
        raise SystemExit('Projector process restarted during measurement')
    initial,*blocks=data.split('SAMPLE')
    period,history=samples(initial)
    cutoff=max(history,default=0)
    for block in blocks:
        refresh,window=samples(block)
        if refresh!=period or not window:
            raise SystemExit('Display changed or viewer closed, measurement incomplete')
        if len(window)>=126 and min(window)>max(fresh,default=cutoff):
            raise SystemExit('Presentation history overflowed during a poll')
        fresh.update(t for t in window if t>cutoff)
    if not foreground():
        raise SystemExit('Reality View left foreground')
    result=report(fresh,period)
    if result['span_seconds'] < args.seconds*.9:
        raise SystemExit('Insufficient fresh presentations across the measurement interval')
    if args.layer=='gles':
        log=device('logcat -d -v epoch --pid='+pid+' -s RealityGL:I')
        result['renderer_intervals']=native_intervals(log,start,end)
    print(json.dumps(dict(model=model,layer=candidates[0],**result),indent=2))

if __name__=='__main__':
    main()
