"""Export the metric El Castillo set with tiled procedural limestone for Nautilus.
Run with uv run --with trimesh --with pillow python scripts/build_castillo_inspection.py OUTPUT.glb
"""
from pathlib import Path
import sys
import numpy as np
import trimesh
from PIL import Image

mesh = trimesh.load('artifacts/chichen/chichen-itza.glb').geometry['El Castillo']
mesh.apply_translation([-mesh.bounds.mean(axis=0)[0],0,-mesh.bounds.mean(axis=0)[2]])
assert abs(mesh.extents[1]-30)<.01
mesh.unmerge_vertices()
# Local coordinates on each wall prevent texture stretching on nearly vertical faces.
v = mesh.vertices
a = np.radians(24)
x,z = v[:,0]*np.cos(a)-v[:,2]*np.sin(a),v[:,2]*np.cos(a)+v[:,0]*np.sin(a)
coords = np.column_stack([x,v[:,1],z])
normal = np.cross(*(coords.reshape(-1,3,3)[:,i]-coords[::3] for i in [1,2]))
axis = np.abs(normal).argmax(axis=1).repeat(3)
uv = np.column_stack([np.where(axis==0,z,x),np.where(axis==1,z,v[:,1])])/4
rng = np.random.default_rng(483)
y,x = np.indices((1024,1024))
x = (x+(y//64%2)*64)%1024
noise = rng.normal(0,7,x.shape)+rng.normal(0,10,(16,8))[y//64,x//128]
for size in [8,32,128]:
    noise += np.asarray(Image.fromarray(rng.normal(0,5,(size,size)).astype('f')).resize((1024,1024)))
noise -= np.where((x%128<3)|(y%64<3),46,0)
img = Image.fromarray(np.clip(218+noise,0,255).astype('uint8')).convert('RGB')
colors = mesh.visual.vertex_colors.copy()
mesh.visual=trimesh.visual.TextureVisuals(uv=uv,material=trimesh.visual.material.PBRMaterial(baseColorTexture=img,metallicFactor=0,roughnessFactor=1))
mesh.visual.vertex_attributes['color']=colors
Path(sys.argv[1]).write_bytes(mesh.export(file_type='glb'))
