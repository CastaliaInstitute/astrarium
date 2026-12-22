"""Record timestamped energy intervals with the guitar next to the receiver."""
from listen import board
import json, time
from pathlib import Path
with board() as p:
    p.timeout=1
    p.write(b'?')
    status=p.readline()
    if not status.startswith(b'idle '):
        raise SystemExit(status)
    start=time.time()
    path=Path('.build')/f'modes-{int(start)}.jsonl'
    print(path,flush=True)
    with path.open('x',buffering=1) as f:
        while time.time()-start<240:
            for key,ch in [(b'p',19),(b'q',59)]:
                t=time.time()
                p.write(key)
                rows=[]
                while True:
                    line=p.readline().strip()
                    if line==b'END':break
                    if not line.startswith(b'P '):raise SystemExit(line)
                    c,u,w,r=[int(x,16) for x in line.split()[1:]]
                    assert c==ch
                    rows.append([u/64,w/64,-r])
                print(json.dumps([t,ch,rows]),file=f)
