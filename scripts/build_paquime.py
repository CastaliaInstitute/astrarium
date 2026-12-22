"""Met 1979.206.1171. Profile in 340x358 photo coordinates, height in metres."""
from pathlib import Path
from scipy.interpolate import PchipInterpolator
from vessel_mesh import export
import math,sys
out=Path(sys.argv[1])
photo=out/'met-313363.jpg'
curve=PchipInterpolator([49,55,62,74,95,120,136,155,180,208,230,245,266,280,291,297,299],
                        [67,68,74,80,82,90,98,108,118,123,121,116,101,86,67,50,45])
N=256
coords=[];tex=[];idx=[]
scale=.221/250
def ring(y,r,inner=False):
    j=len(coords)
    for i in range(N):
        t=i*math.tau/N
        x,z=math.sin(t),math.cos(t)
        # Four faces around the neck, with raised eyes and tapered projecting noses.
        a=math.asin(math.sin(2*t))/2
        u=r*math.sin(a)
        def bump(dx,dy,w,h):
            return math.exp(-((abs(u)-dx)/w)**2-((y-dy)/h)**2)
        relief=0 if inner else 10*bump(0,100,6,7)+5*bump(0,91,4,11)+5*bump(26,86,6,5)
        coords.append([(r+relief)*scale*x,(299-y)*scale,(r+relief)*scale*z])
        if inner:
            tex.append([(.49+.12*x),(.14+.004*z)])
        else:
            f=max(0,min(1,(y-143)/12))
            # Keep the photographed body, mirror it around the unseen rear.
            dx=(1-f)*u+f*.957*r*x
            v=y+((1-f)*math.cos(a)+f*abs(z))*(6+.007*(y-49))
            tex.append([(171+dx)/340,v/358])
        if j:
            b,c=j+i,j+(i+1)%N
            idx.extend([b-N,c-N,b,c-N,c,b])
for y in range(299,48,-1):ring(y,float(curve(y)))
ring(49,64)
for y in range(50,294,3):ring(y,float(curve(y))-5,True)
for i in range(1,N-1):
    j=len(coords)-N
    idx.extend([0,i+1,i,j,j+i,j+i+1])
export(out,photo,coords,idx,tex,N,'paquime','Met 1979.206.1171 CC0 photograph. Approximate profile, repeated faces and mirrored reverse.')
