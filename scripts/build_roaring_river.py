"""Roaring River photo 14 projected on its measured SfM surface.
Run fetch_mammoth_sfm.py first. Unscaled inspection only.
"""
import numpy as np
from pathlib import Path
from scipy.spatial import Delaunay,cKDTree
from scipy.ndimage import median_filter
from scipy.interpolate import LinearNDInterpolator
from vessel_mesh import export
import sys
root=Path('artifacts/mammoth/data')
d=np.loadtxt(root/'VisualSfMRRMEM2-01.ply',skiprows=14)
P=np.loadtxt(root/'00000014.txt',skiprows=1)
p=d[:,:3]@P[:,:3].T+P[:,3]
pixel=p[:,:2]/p[:,2:]
ok=(p[:,2]>0)&(pixel.min(axis=1)>0)&(pixel[:,0]<2048)&(pixel[:,1]<1536)&(d[:,6]>=3)
u=pixel[ok]
z=p[ok,2]
# Reject isolated depth estimates before filling small gaps between features.
nn=cKDTree(u).query(u,k=14)[1]
keep=np.abs(z-np.median(z[nn],axis=1))<.04
u,z=u[keep],z[keep]
print(len(u),'retained',np.percentile(z,[0,10,50,90,100]))
# Regular resampling avoids skinny triangles and keeps texture registration exact.
y,x=np.mgrid[45:1494:7,45:2006:7]
depth=LinearNDInterpolator(u,z)(x,y)
depth=median_filter(depth,3)
pixels=np.stack([x,y],axis=-1).reshape(-1,2)
z=depth.ravel()
valid=np.isfinite(z)&(cKDTree(u).query(pixels)[0]<110)
indices=np.arange(x.size).reshape(x.shape)
a=indices[:-1,:-1].ravel()
b=a+x.shape[1]
tri=np.vstack([np.stack(t,axis=1) for t in [(a,b,a+1),(a+1,b,b+1)]])
tri=tri[valid[tri].all(axis=1)&(np.ptp(z[tri],axis=1)<.04)]
used,idx=np.unique(tri.flatten(),return_inverse=True)
uv=pixels[used]/[2048,1536]
focal=np.linalg.norm(P[0,:3]-1024*P[2,:3])
X=(pixels[used]-[1024,768])*z[used,None]/focal
xyz=np.column_stack([X[:,0],-X[:,1],-z[used]])
xyz-=xyz.mean(axis=0)
export(Path(sys.argv[1]),root/'00000014.jpg',xyz,idx,uv,None,'roaring-river',
       'Bosch, Bird and Ward (2026), doi:10.1594/PANGAEA.915420 CC BY 4.0. Reprojected, interpolated and cropped from VisualSfMRRMEM2-01 and frame 14.')
