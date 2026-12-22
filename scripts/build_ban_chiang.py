"""Lathe Met 1987.424.9, preserving the original JPEG as the front texture.
The unobserved rear mirrors the photographed pattern. No claim to a scan.
"""
from pathlib import Path
import json, sys, math, struct, urllib.request
import numpy as np
from scipy.interpolate import PchipInterpolator
out=Path(sys.argv[1])
photo=out/'banchiang.jpg'
if not photo.exists():
    urllib.request.urlretrieve('https://images.metmuseum.org/CRDImages/as/original/h1_1987.424.9.jpg',photo)
# y and radius in a 310 by 460 reference view, top to bottom.
profile=[(35,114),(39,114),(43,111),(49,100),(58,91),(70,85),(85,81),(105,78),(130,77),(139,78),(148,94),(160,112),(173,122),(184,126),(194,125),(207,117),(217,114),(230,114),(255,119),(277,121),(312,120),(343,119),(363,115),(385,111),(395,112),(406,118),(415,120),(419,119),(423,115)]
curve=PchipInterpolator(*zip(*profile))
step=.276/(423-34)
N=160
coords=[];tex=[];idx=[]
def ring(y,r,inner=False):
    j=len(coords)
    for i in range(N):
        t=i*math.tau/N
        x,z=math.sin(t),math.cos(t)
        coords.append([r*step*x,(423-y)*step,r*step*z])
        if inner:
            tex.append([(.5+.26*x),(.249+.02*z)])
        else:
            # Photo rows bow down at the front from the mildly elevated viewpoint.
            v=36+(y-35)*.984+abs(z)*(5+.033*(y-35))
            tex.append([(155.5+.967*r*x)/310,v/460])
        if j:
            a,b=j+i,j+(i+1)%N
            idx.extend([a-N,b-N,a,b-N,b,a])
for y in range(423,34,-2):ring(y,float(curve(y)))
for y,r in [(34,112),(34,109),(35,107),(38,105)]:ring(y,r)
for y in range(39,415,3):ring(y,float(curve(y))-7,True)
ring(415,1,True)
# Flat bottom, underside and interior.
for i in range(1,N-1):
    j=len(coords)-N
    idx.extend([0,i+1,i,j,j+i,j+i+1])
from vessel_mesh import export
export(out,photo,coords,idx,tex,N,'banchiang','Photo CC0 The Metropolitan Museum of Art, 1987.424.9. Reconstructed profile and mirrored back.')
