"""uv run --with trimesh --with pillow python scripts/build_baku_inspection.py OUTPUT.glb

WGS84 metres east, up, south. Outline derived from OSM way 299418016
© OpenStreetMap contributors, ODbL. Size from Azerbaijan UNESCO commission.
Courses, openings, surface colours and roof details are illustrative.
"""
from pathlib import Path
import sys
import numpy as np
import trimesh
from PIL import Image
from math import cos, sin, pi, dist

vertices, indices, colors, uvs = [], [], [], []
def quad(a,b,c,d,light=1.,offset=0):
    i=len(vertices)
    vertices.extend([a,b,c,d])
    indices.extend([(i,i+1,i+2),(i,i+2,i+3)])
    colors.extend([[round(light*255)]*3+[255]]*4)
    w,h=dist(a,b),dist(a,d)
    u,v=offset/6,a[1]/6
    uvs.extend([(u,v),(u+w/6,v),(u+w/6,v+h/6),(u,v+h/6)])

# Sweep a tapered drum, with projecting courses on the upper storeys.
def point(t,r,h):
    return (r*cos(t),h,r*sin(t))
def ring(h,k,r,s,light=1):
    for i in range(160):
        t,u=2*pi*i/160,2*pi*(i+1)/160
        quad(point(t,r,h),point(t,s,k),point(u,s,k),point(u,r,h),light, h)
def drum(h,k,r,s,light=1):
    for i in range(160):
        t,u=2*pi*i/160,2*pi*(i+1)/160
        quad(point(u,r,h),point(t,r,h),point(t,s,k),point(u,s,k),light, -u*r)
drum(0,12,8.25,7.88,.87)
drum(12,27,7.88,7.55,.73)
for j in range(25):
    h=12+j*.6
    r=7.88-j*.0132
    ring(h,h,r,r+.16,.55)
    drum(h,h+.29,r+.16,r+.16)
    ring(h+.29,h+.29,r+.16,r-.01,.85)
drum(27,28,7.55,7.55)
ring(28,28,7.55,6.95)
drum(28,26.95,6.95,6.95,.56)
ring(26.95,26.95,6.95,0,.7)
# Tapered seaward spur, relative to the centre of the tower.
base=[(6,-3.5),(18.4,4),(17.8,6.9),(6,3)]
def spur(h,k,scale,light):
    p=[(x*scale,h,z*scale) for x,z in base]
    for i,a in enumerate(p):
        b=p[i-1]
        quad(a,b,(b[0],k,b[2]),(a[0],k,a[2]),light)
    quad(*[(x,k,z) for x,_,z in reversed(p)],light=light)
spur(0,12,1,.86)
spur(12,26.9,.986,.74)
for j in range(25):
    spur(12+j*.6,12+j*.6+.29,1,1.)
# Western entry, stone steps, and narrow openings facing the sea.
def slab(t,r,h,w,l,z,light):
    def p(a,b,y):return (a*cos(t)-b*sin(t),y,a*sin(t)+b*cos(t))
    q=[p(r+a,b,h) for a,b in [(0,-w/2),(0,w/2),(l,w/2),(l,-w/2)]]
    for i,a in enumerate(q):
        b=q[(i+1)%4]
        quad(a,b,(b[0],h+z,b[2]),(a[0],h+z,a[2]),light)
    quad(*[(x,h+z,y) for x,_,y in q],light=light)
slab(pi,8,2,1.1,.25,2.1,.17)
for i in range(12):slab(pi,8,0,1.7,3.7-i*.29,(i+1)/6,.93)
for j in range(7):
    h=4+j*3.25
    r=8.25-.031*h if h<12 else 8.04-.022*(h-12)
    slab(.86,r-.15,h,.44,.19,1.26,.15)
# Seamless 6 m ashlar tile with staggered joints, grain and mineral variation.
rng=np.random.default_rng(958)
y,x=np.indices((1200,1200))
x=(x+((y//60)%2)*60)%1200
n=rng.normal(0,9,x.shape)+rng.normal(0,13,(20,10))[y//60,x//120]
for size in (10,60,270):
    n+=np.asarray(Image.fromarray(rng.normal(0,6,(size,size)).astype('f')).resize((1200,1200)))
n-=np.where((y%60<3)|(x%120<3),68,0)
n+=np.where(y%60==4,22,0)
im=Image.fromarray(np.clip(n[:,:,None]+[194,166,129],0,255).astype('uint8'))
mat=trimesh.visual.material.PBRMaterial(baseColorTexture=im,metallicFactor=0,roughnessFactor=1,doubleSided=True)
m=trimesh.Trimesh(vertices,indices,process=False)
m.visual=trimesh.visual.TextureVisuals(uv=np.array(uvs),material=mat)
m.visual.vertex_attributes['color']=np.array(colors,dtype='uint8')
origin=m.bounds.mean(axis=0)
m.apply_translation([-origin[0],0,-origin[2]])
assert m.extents[1]==28
print(origin,m.extents,len(indices))
Path(sys.argv[1]).write_bytes(m.export(file_type='glb'))
