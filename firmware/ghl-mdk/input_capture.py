from listen import board
import time,json
from pathlib import Path
path=Path('.build')/f'inputs-{int(time.time())}.jsonl'
print(path,flush=True)
with board() as p,path.open('x',buffering=1) as f:
 last=None;end=time.monotonic()+120
 while time.monotonic()<end:
  p.write(b'd');line=p.readline().strip()
  try:
   raw=bytes.fromhex(line.decode().split()[2])
   if len(raw)<12 or raw[0]!=8:continue
   state=tuple(raw[5:8])+tuple(raw[9:12])
   if state!=last:
    print(json.dumps([time.time(),state,raw.hex()]),file=f);print(state,flush=True);last=state
  except (ValueError,IndexError,UnicodeError):continue
