"""Report large frame-average brightness swings, excluding cuts between clips."""
import csv
import math
import sys
from pathlib import Path

poses = Path('player/projectorlauncher/src/debug/assets/poses.txt')
points = [list(map(float, line.split(',')[:3])) for line in poses.read_text().splitlines()]
with open(sys.argv[1]) as src:
    values = [(int(i), float(x)) for i,x in csv.reader(src)]
assert len(values) == len(points)
assert all(i==j and 0<=v<=255 for j,(i,v) in enumerate(values))
# The first 16 poses are independent screenshots, then three motion clips.
cuts = [i for i in range(17,len(points)) if math.dist(points[i],points[i-1]) > 30]
assert len(cuts)==2, cuts
for label, a,b in zip(['Osario','Approach','Holtun'],[16]+cuts,cuts+[len(points)]):
    clip = values[a:b]
    steps = [(abs(v-values[i-1][1]),i) for i,v in clip[1:]]
    peak,index = max(steps)
    print(label,len(clip),'frames, largest mean brightness step',round(peak,2),'of 255 at frame',index)
    print('Range',round(min(v for i,v in clip),1),round(max(v for i,v in clip),1))
    assert min(v for i,v in clip)>0 and max(v for i,v in clip)<255
