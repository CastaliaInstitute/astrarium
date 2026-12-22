from listen import board
import time,pathlib,sys
path=pathlib.Path('.build')/f'pulses-{int(time.time())}.txt'
print(path)
with board() as p,path.open('x',buffering=1) as out:
 p.timeout=.5
 start=time.monotonic()
 for k in range(6000):
  if time.monotonic()-start>float(sys.argv[1] if len(sys.argv)>1 else 120):break
  p.write(b'p' if k%2==0 else b'q')
  while True:
   line=p.readline().decode().strip()
   if line=='END':break
   if not line.startswith('P '):raise SystemExit(repr(line))
   c,t,w,r=[int(v,16) for v in line.split()[1:]]
   print(k,c,t/64,w/64,-r,file=out)
  if k==2:print('ready')
