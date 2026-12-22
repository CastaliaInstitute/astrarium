"""Run the localOptimized packaged survey check and join GLES and display evidence."""
import argparse
import bisect
import csv
import json
import math
from pathlib import Path
import re
import shlex
import statistics
import subprocess
import time
import zipfile

from measure_hy320 import PACKAGE, samples


def capture(args):
    adb=['adb','-s',args.device]
    def shell(command):
        return subprocess.check_output(adb+['shell',command],text=True,timeout=30).strip()
    if shell('getprop ro.serialno')!=args.hardware:
        raise SystemExit('Hardware serial mismatch')
    args.folder.mkdir(exist_ok=True,parents=True)
    shell('input keyevent 224')
    shell(f'am start -S -W -n {PACKAGE}/.ProjectorActivity --ez profileGles true '
          f'--ei surveyCheck {args.start} --ei surveyCount {args.count} --ei surveyMillis {args.millis}')
    pid=shell('pidof '+PACKAGE)
    if not pid.isdigit():
        raise RuntimeError('No unique projector process')
    target='SurfaceView['+PACKAGE+'/'+PACKAGE+'.ProjectorActivity]'
    for _ in range(30):
        layers=[s for s in shell('dumpsys SurfaceFlinger --list').splitlines() if s.startswith(target) and '(BLAST)#' in s]
        if len(layers)==1:
            break
        time.sleep(.25)
    if len(layers)!=1:
        raise RuntimeError('Missing GLES layer')
    # Collect on Android so wireless latency cannot delay each individual poll.
    latency='dumpsys SurfaceFlinger --latency '+shlex.quote(layers[0])
    script=(f'for i in $(seq 1 2600); do test -d /proc/{pid} || break; '
            f'echo SAMPLE; {latency}; sleep 0.8; done')
    with (args.folder/'display.log').open('w') as display, (args.folder/'native.log').open('w') as log:
        sf=subprocess.Popen(adb+['shell',script],stdout=display)
        logger=subprocess.Popen(adb+['logcat',f'--pid={pid}','-v','brief','-s','SurveyCheck:I','RealityGL:I','AndroidRuntime:E'],
                                stdout=log)
        try:
            previous=0
            last=time.monotonic()
            while True:
                time.sleep(3)
                data=(args.folder/'native.log').read_text()
                if 'finished ' in data and 'SurveyCheck' in data:
                    time.sleep(2)
                    break
                count=data.count('SurveyCheck')
                if count>previous:
                    previous=count
                    last=time.monotonic()
                if time.monotonic()-last>50 or logger.poll() is not None or sf.poll() is not None:
                    raise RuntimeError('Capture stalled. Inspect native.log and display.log')
        finally:
            for proc in (sf,logger):
                proc.terminate()
                proc.wait(timeout=10)


def analyze(args):
    with zipfile.ZipFile(args.apk) as apk:
        route=json.loads(apk.read('assets/scene/unesco/route.json'))
    logs=(args.folder/'native.log').read_text()
    stamps=set()
    for block in (args.folder/'display.log').read_text().split('SAMPLE'):
        if not block.strip():
            continue
        try:
            stamps.update(samples(block)[1])
        except ValueError:
            continue
    stamps=sorted(stamps)
    rows=[]
    for line in logs.splitlines():
        match=re.search(r'SurveyCheck.*?:\s*(\d+,unesco-.*)$',line)
        if not match:
            continue
        index,key,start,end,draws,moves,w,h,minimum,error=match[1].split(',')
        index,start,end,draws,moves=map(int,(index,start,end,draws,moves))
        site=route[index]
        if key!='unesco-'+site['id']:
            raise ValueError('Catalog order differs from the installed package')
        # Attribute by wall-clock presentation window. Trim both boundaries
        # to reduce contamination from queued frames around the site change.
        trim=min(100_000_000,(end-start)//5)
        t=stamps[bisect.bisect_left(stamps,start+trim):bisect.bisect_right(stamps,end-trim)]
        fps=(len(t)-1)*1e9/(t[-1]-t[0]) if len(t)>1 else 0
        valid=(w=='1920' and h=='1080' and int(error)==0 and moves>=2 and
               math.isfinite(float(minimum)) and float(minimum)>0 and
               (not site.get('modelHeight') or '3D structure '+key+'\n' in logs))
        rows.append(dict(index=index,id=site['id'],name=site['name'],geometry=site.get('surveyType',
            'merged survey' if site.get('scanSources') else 'structure' if site.get('modelHeight') else 'relief'),
            width=w,height=h,elapsed_ms=round((end-start)/1e6,2),frames=draws,changed=moves,
            min_clearance_m=round(float(minimum),2),gl_error=error,render_ok=valid,
            native_fps=round(draws*1e9/(end-start),2),presentations=len(t),presentation_fps=round(fps,2)))
    if not rows:
        raise ValueError('No native records')
    with (args.folder/'sites.csv').open('w') as f:
        writer=csv.DictWriter(f,fieldnames=rows[0])
        writer.writeheader()
        writer.writerows(rows)
    measured=[r['presentation_fps'] for r in rows if r['presentations']>=5]
    missing=set(range(args.start,min(len(route),args.start+args.count)))-{r['index'] for r in rows}
    summary=dict(records=len(rows),unique=len(set(r['id'] for r in rows)),missing=sorted(missing),
                 failed=[r['id'] for r in rows if not r['render_ok']],measured=len(measured),
                 median_fps=statistics.median(measured) if measured else None,
                 below_50=sum(v<50 for v in measured),at_least_59=sum(v>=59 for v in measured))
    (args.folder/'summary.json').write_text(json.dumps(summary,indent=2))
    print(str(summary)[:450])
    if missing or summary['failed'] or len(measured)!=len(rows) or summary['unique']!=len(rows):
        raise SystemExit(1)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('apk',type=Path)
    parser.add_argument('folder',type=Path)
    parser.add_argument('--device')
    parser.add_argument('--hardware')
    parser.add_argument('--start',type=int,default=0)
    parser.add_argument('--count',type=int,default=1273)
    parser.add_argument('--millis',type=int,default=1000)
    parser.add_argument('--analyze',action='store_true')
    opts=parser.parse_args()
    if not opts.analyze:
        if not opts.device or not opts.hardware:
            parser.error('Specify --device and --hardware')
        capture(opts)
    analyze(opts)
