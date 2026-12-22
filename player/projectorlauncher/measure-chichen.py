#!/usr/bin/env python3
"""Sample actual SurfaceFlinger presentation timestamps on the HY320."""
import argparse,subprocess,time,statistics,re,shlex
p=argparse.ArgumentParser()
p.add_argument('--serial',default='192.168.86.76:5555')
p.add_argument('--seconds',type=int,default=30)
a=p.parse_args()
adb=['adb','-s',a.serial,'shell']
def shell(command):return subprocess.check_output(adb+[command],text=True)
layers=shell('dumpsys SurfaceFlinger --list').splitlines()
layer=next(x for x in layers if x.startswith('SurfaceView - ') and ('ProjectorActivity' in x or 'ChichenTourActivity' in x))
seen=set();end=time.monotonic()+a.seconds
while time.monotonic()<end:
 for line in shell('dumpsys SurfaceFlinger --latency '+shlex.quote(layer)).splitlines()[1:]:
  try:
   _,present,_=map(int,line.split())
   if 0<present<9223372036854775807:seen.add(present)
  except ValueError:pass
 time.sleep(1)
t=sorted(seen)
gaps=[(y-x)/1e6 for x,y in zip(t,t[1:]) if 0<y-x<1e9]
if not gaps:raise SystemExit('No presentation timestamps')
print(f'{layer}\n{len(t)} frames in {(t[-1]-t[0])/1e9:.2f}s, {1000/statistics.mean(gaps):.2f} fps, p95 {sorted(gaps)[int(.95*len(gaps))]:.2f} ms, max {max(gaps):.2f} ms')
