import math,struct,random
from pathlib import Path
import sys
f=open(sys.argv[1],'rb')
chunks=[]
cells={}
for _ in range(struct.unpack('<i',f.read(4))[0]):
 h=f.read(28)
 k,v,n,x,y,z,r=struct.unpack('<iii4f',h)
 vb=f.read(v*36);ib=f.read(n*4)
 if x>9000 or (y<-5 and abs(x)<16 and abs(z)<16):continue
 if k==7 or (abs(x)>1800 and k in (4,5)):continue
 if k==3:
  for i in range(0,v,60):
   points=[struct.unpack_from('<3f',vb,(i+j)*36) for j in range(60)]
   a,b=[math.floor(sum(q[j] for q in points)/720) for j in [0,2]]
   cells[a,b]=max(1,max(q[1] for q in points))
  continue
 if k==1:
  if n in (13692,660):k=9
  elif n==1458:k=11
  # Split just the triangles overlapping the vertical channel into convex strips.
  pts=list(struct.iter_unpack('<9f',vb))
  result=[]
  for face in struct.iter_unpack('<III',ib):
   poly=[pts[i] for i in face]
   for axis,edge,sign in [(0,-227.40,1),(0,-226.13,-1),(2,174.4,1),(2,175.68,-1)]:
    if not poly:break
    left=[];right=[]
    for j,q in enumerate(poly):
     p=poly[j-1];a=(p[axis]-edge)*sign;b=(q[axis]-edge)*sign
     if (a<0)!=(b<0):
      mid=tuple(u+(v-u)*a/(a-b) for u,v in zip(p,q))
      left.append(mid);right.append(mid)
     (left if b<0 else right).append(q)
    for j in range(1,len(left)-1):result.extend([left[0],left[j],left[j+1]])
    poly=right
  v=n=len(result)
  vb=b''.join(struct.pack('<9f',*q) for q in result)
  ib=struct.pack('<%dI'%n,*range(n))
 chunks.append(struct.pack('<iii4f',k,v,n,x,y,z,r)+vb+ib)
rng=random.Random(258)
for a in range(-72,72,12):
 for b in range(-84,60,12):
  vb=bytearray();ib=bytearray()
  for i in range(13):
   for j in range(13):
    x,z=a+i,b+j
    y=cells.get((x,z),-.5)
    if math.hypot(x*12+226.765,z*12-175)<25:y=-1
    if y>0:y*=.77+.23*math.sin(x*4+z)*math.cos(z*17)
    shade=.56+.48*min(1,max(0,y/14))
    vb.extend(struct.pack('<9f',x*12,y,z*12,0,1,0,shade,shade,shade))
    if i*j and math.hypot(x*12+226.765,z*12-175)>20 and any((x-d,z-e) in cells for d in range(2) for e in range(2)):
     o=i*13+j
     ib.extend(struct.pack('<6i',o,o-1,o-13,o-1,o-14,o-13))
  if ib:chunks.append(struct.pack('<iii4f',3,169,len(ib)//4,(a+6)*12,7,(b+6)*12,106)+vb+ib)
chunks.sort(key=lambda b:struct.unpack_from('<I',b)[0]==7)
Path('player/projectorlauncher/src/main/assets/scene/terrain.bin').write_bytes(struct.pack('<I',len(chunks))+b''.join(chunks))
