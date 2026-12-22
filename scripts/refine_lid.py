"""Fit orthographic outlines to the existing Thebes lid, preserving connectivity."""
import json, struct
from pathlib import Path
import cv2
import numpy as np
import trimesh
from scipy.ndimage import gaussian_filter1d
from scipy.spatial.transform import Rotation

root=Path(__file__).resolve().parents[1]/'artifacts/flito'
out=root/'lid-study'
src=root/'thebes/lid.glb'
data=bytearray(src.read_bytes())
end=20+struct.unpack_from('<I',data,12)[0]
g=json.loads(data[20:end])
node=g['nodes'][-1]
rot=Rotation.from_quat(node['rotation'])
def attr(i):
 a=g['accessors'][i]
 v=g['bufferViews'][a['bufferView']]
 return np.frombuffer(data,dtype='<f4',offset=end+8+v.get('byteOffset',0)+a.get('byteOffset',0),count=a['count']*3).reshape(-1,3)
p=attr(0)
orig=(rot.apply(p)*node['scale']+node['translation'])*1000
mesh=trimesh.load(src,force='mesh',process=False)
assert np.allclose(mesh.vertices*1000,orig,atol=.001)
def silhouette(path):
 a=cv2.imread(str(path),-1)[:,:,3]>127
 y,x=np.where(a)
 s=115/np.ptp(y)
 center=np.median(x[y>y.max()-25])
 return np.array([(np.where(a[i])[0][[0,-1]]-center)*s for i in range(y.max(),y.min()-1,-1)])
refs=[silhouette(root/'thebes/544848.png'),silhouette(out/'side-mask.png')]
def bounds(v,k):
 rows=np.clip(np.rint(v[:,1]*2).astype(int),0,230)
 lower=np.full(231,np.inf)
 upper=-lower
 np.minimum.at(lower,rows,v[:,k])
 np.maximum.at(upper,rows,v[:,k])
 return np.stack([lower,upper],axis=1)
grid=np.linspace(0,115,231)
def interp(values,h):
 return np.stack([np.interp(h,grid,c) for c in values.T],axis=-1)
targets=[np.stack([np.interp(grid,np.linspace(0,115,len(r)),c) for c in r.T],axis=1) for r in refs]
v=orig.copy()
# Height-dependent affine maps keep each horizontal slice continuous.
for k,t in zip([0,2],targets):
 b=bounds(orig,k)
 delta=gaussian_filter1d(t-b,2.5,axis=0)
 delta*=np.clip((115-grid[:,None])/4,0,1)
 lo,hi=interp(b,v[:,1]).T
 dl,dh=interp(delta,v[:,1]).T
 v[:,k]+=dl+(dh-dl)*(v[:,k]-lo)/np.maximum(hi-lo,1)
# Preserve the original linear vertex colors and triangle indices.
p[:]=rot.inv().apply((v/1000-node['translation'])/node['scale'])
g['accessors'][0].update(min=p.min(0).tolist(),max=p.max(0).tolist())
local=trimesh.Trimesh(p,mesh.faces,process=False)
attr(1)[:]=local.vertex_normals
node['name']='Two-view silhouette fit · Met 27.3.559'
node['extras']['method']='FLiTo front mesh fitted to two Met outlines, orthographic approximation, inferred depth and rear.'
j=json.dumps(g,separators=(',',':')).encode()
j+=b' '*(-len(j)%4)
result=data[:20]+j+data[end:]
struct.pack_into('<I',result,8,len(result))
struct.pack_into('<I',result,12,len(j))
dest=out/'refined.glb'
dest.write_bytes(result)
reloaded=trimesh.load(dest,force='mesh',process=False)
assert reloaded.is_watertight and np.isfinite(reloaded.vertices).all()
assert np.array_equal(mesh.faces,reloaded.faces)
for label,vertices in [('original',orig),('refined',reloaded.vertices*1000)]:
 print(label,np.ptp(vertices,axis=0))
 for k,t in zip([0,2],targets):
  b=bounds(vertices,k)
  overlap=np.maximum(0,np.minimum(t[:,1],b[:,1])-np.maximum(t[:,0],b[:,0])).sum()
  print(k,'IoU',overlap/(np.ptp(b,axis=1).sum()+np.ptp(t,axis=1).sum()-overlap),'edge MAE',np.abs(b-t).mean())
