"""Compare presentation timestamps and camera changes across recorded HY320 runs."""
import csv
import re
import sys
from pathlib import Path
from bisect import bisect_left

def report(folder):
    with (folder/'frames.csv').open() as source:
        times=[float(row['elapsed_ms']) for row in csv.DictReader(source) if row['layer']=='native']
    poses=(folder/'poses.log').read_text().splitlines()
    samples=[tuple(map(int,m.groups())) for line in poses[1:]
             if (m:=re.search(r'ms=(\d+) changed=(\d+) held=(\d+)',line))]
    logs=''.join(p.read_text() for p in folder.glob('*.log') if p.name!='poses.log')
    if not samples or not times or times[-1]<5000 or 'Viewport 1920x1080' not in logs:
        raise ValueError(f'{folder}: insufficient 1080p motion evidence')
    gaps=[b-a for a,b in zip([0]+times,times)]
    if min(gaps)<0:
        raise ValueError('Presentation timestamps out of order')
    # Evaluate every full five-second interval at 100 ms increments.
    windows=[(bisect_left(times,t+5000)-bisect_left(times,t))/5
             for t in range(0,int(times[-1])-4999,100)]
    ms,changed,held=map(sum,zip(*samples))
    slow=min(changes*1000/duration for duration,changes,_ in samples)
    return [folder.name,round(times[-1]/1000,1),round(len(times)*1000/times[-1],2),
            min(windows),round(changed*1000/ms,2),round(slow,2),held,
            round(sorted(gaps)[int(len(gaps)*.95)],1),round(max(gaps),1),
            sum(gap>=100 for gap in gaps),round(ms/1000,1)]

if __name__=='__main__':
    writer=csv.writer(sys.stdout)
    writer.writerow('run seconds fps min5s_fps motion_fps min_motion_fps held p95_ms max_ms gaps100 motion_seconds'.split())
    for path in sys.argv[1:]:
        writer.writerow(report(Path(path)))
