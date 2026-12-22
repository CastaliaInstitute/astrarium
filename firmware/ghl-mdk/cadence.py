"""Compare short runs of regular pulses across the two guitar channels."""
import json,sys,statistics
from collections import defaultdict
windows=defaultdict(list)
with open(sys.argv[1]) as f:
 for line in f:
  if not line.endswith('\n'):continue
  t,ch,rows=json.loads(line)
  if ch=='scan':continue
  for a,b in zip(rows,rows[1:]):
   if 740 <= b[0]-a[0] <=772:
    windows[ch].append((t,b[0]-a[0],b[1]))
for ch,rows in windows.items():
 print(ch,len(rows),'interval median us',statistics.median(x[1] for x in rows))
 start=0
 for end in range(1,len(rows)+1):
  if end==len(rows) or rows[end][0]-rows[end-1][0]>2:
   if end-start>=5:print(round(rows[start][0],1),round(rows[end-1][0],1),end-start)
   start=end
