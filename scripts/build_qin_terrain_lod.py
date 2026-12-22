#!/usr/bin/env python3
"""Create a lighter terrain mesh for the Fae overlay from the local Qin GLB."""
import json
import struct
from pathlib import Path
import numpy as np
from build_heritage_geometry import Glb

ROOT = Path(__file__).resolve().parents[1] / 'parent-pwa/heritage/qin'

def main():
    with (ROOT/'terrain.glb').open('rb') as f:
        header=f.read(20)
        document=json.loads(f.read(struct.unpack('<I',header[12:16])[0]))
        length,kind=struct.unpack('<I4s',f.read(8))
        if kind!=b'BIN\0': raise ValueError('Expected binary GLB')
        binary=f.read(length)
    def accessor(i, dtype, width):
        a=document['accessors'][i]; v=document['bufferViews'][a['bufferView']]
        return np.frombuffer(binary,dtype=dtype,count=a['count']*width,
          offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,width)
    positions=accessor(0,'<f4',3).reshape(513,513,3)
    normals=accessor(1,'<f4',3).reshape(513,513,3)
    glb=Glb('Qin terrain, adaptive resolution',document['nodes'][0]['extras'])
    material=glb.unlit_material([.53,.61,.4,1])
    glb.document['materials'][0].pop('extensions',None)
    glb.document.pop('extensionsUsed',None)
    for step, bounds in [(4,None),(1,(144,272,200,328))]:
        p=positions[::step,::step]; n=normals[::step,::step]
        if bounds:
            x0,x1,y0,y1=bounds
            p=positions[y0:y1+1,x0:x1+1];n=normals[y0:y1+1,x0:x1+1]
        rows,cols=p.shape[:2]
        a=np.arange(rows*cols,dtype=np.uint32).reshape(rows,cols)[:-1,:-1]
        if not bounds:
            yy,xx=np.indices(a.shape)
            a=a[~((xx>=144//4)&(xx<272//4)&(yy>=200//4)&(yy<328//4))]
        else: a=a.ravel()
        indices=np.stack((a,a+cols,a+1,a+1,a+cols,a+cols+1),axis=1).ravel()
        glb.add_primitive(attributes={
          'POSITION':glb.accessor(p.reshape(-1,3).astype('<f4'),'VEC3',5126,34962,True),
          'NORMAL':glb.accessor(n.reshape(-1,3).astype('<f4'),'VEC3',5126,34962)},
          indices=glb.accessor(indices.astype('<u4'),'SCALAR',5125,34963),material=material)
    with (ROOT/'terrain-lod.glb').open('wb') as out:glb.write(out)
    print('Created terrain-lod.glb')

if __name__=='__main__':main()
