"""Combine Madison buildings and USGS Dane County first-return peaks."""
import array,json,math,sys
from pathlib import Path
file=Path(sys.argv[1])/'blocks-14963.json'
blocks=json.loads(file.read_text())
if isinstance(blocks,dict):blocks=blocks['blocks']
footprints=[(min(x)-3,max(x)+3,min(z)-3,max(z)+3) for _,_,pts,*_ in blocks for x,z,h in [list(zip(*pts))]]
raw=Path('/tmp/ept-WI_DaneCo_2017/14963.npy').read_bytes()
assert b"'<f4'" in raw[:128] and b'(1201, 1201)' in raw[:128]
a=array.array('f',raw[10+int.from_bytes(raw[8:10],'little'):])
assert len(a)==1201**2
trees=[]
for h,x,z in sorted(((a[(600-z)*1201+600+x],x,z) for x in range(-255,256) for z in range(-255,256)),reverse=True):
    if h<10:break
    if h>38 or math.hypot(x,z)>250 or (-8<x<85 and 83<z<174):continue
    if any(l<x<r and t<z<b for l,r,t,b in footprints):continue
    if any((x-i)**2+(z-j)**2<75 for i,j,*_ in trees):continue
    trees.append([x,z,round(h,1),round(min(6,h*.25),1)])
print(len(trees))
file.write_text(json.dumps(dict(blocks=blocks,trees=trees),separators=(',',':')))
