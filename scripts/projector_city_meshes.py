"""Convert registered city models to the projector's textured structure stream.

Retain local east/up/south axes in metres. Bake image and material samples
into vertex RGB before reducing the mesh. Do not guess unregistered origins.
"""
import hashlib
from io import BytesIO
import json
import math
from pathlib import Path
import struct
import sys

import fast_simplification
import numpy as np
from PIL import Image
from pyproj import Transformer
from scipy.spatial import cKDTree

from projector_scan_surfaces import ROOT


def bake(site,item):
    path=ROOT/'data/heritage'/item['filename']
    if not path.is_file():
        return
    raw=path.read_bytes()
    if hashlib.sha256(raw).hexdigest()!=item['sha256']:
        raise ValueError('Digest mismatch')
    length=struct.unpack_from('<I',raw,12)[0]
    g=json.loads(raw[20:20+length])
    payload=memoryview(raw)[28+length:]
    if len(g['nodes'])!=1 or set(g['nodes'][0]) & {'matrix','rotation','scale','translation'}:
        return
    node=g['nodes'][0]
    e=node['extras']
    lat,lon=site['latitude'],site['longitude']
    factor=111195*math.cos(math.radians(lat))
    if 'geographicOrigin' in e:
        x,y,_=e['geographicOrigin']
        def orient(p):
            p[:,0]+=(x-lon)*factor
            p[:,2]+=(lat-y)*111195
    else:
        crs=e.get('sourceCrs',e.get('crs'))
        if crs=='urn:adv:crs:ETRS89_UTM32*DE_DHHN2016_NH':
            crs=25832
        if not crs:
            return
        x,y,_=e.get('projectedOrigin',e.get('origin'))
        inverse=Transformer.from_crs(crs,4326,always_xy=True)
        def orient(p):
            east,north=inverse.transform(p[:,0].astype(float)+x,y-p[:,2].astype(float))
            p[:,0]=(east-lon)*factor
            p[:,2]=(lat-north)*111195

    def access(k):
        a=g['accessors'][k]
        view=g['bufferViews'][a['bufferView']]
        width={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
        dtype=np.dtype({5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']])
        return np.ndarray((a['count'],width),dtype,payload,
                          view.get('byteOffset',0)+a.get('byteOffset',0),
                          (view.get('byteStride',dtype.itemsize*width),dtype.itemsize))

    triangles=[]
    colors=[]
    for part in g['meshes'][node['mesh']]['primitives']:
        if part.get('mode',4)!=4:
            continue
        attr=part['attributes']
        p=access(attr['POSITION']).copy()
        orient(p)
        indices=access(part['indices']) if 'indices' in part else np.arange(len(p))
        faces=indices.reshape(-1,3)
        limit=min(130,site['span']*.24)
        ok=np.max(abs(p[:,::2]),axis=1)<limit
        faces=faces[ok[faces].all(axis=1)]
        if not len(faces):
            continue
        m=g['materials'][part['material']]['pbrMetallicRoughness']
        color=np.tile(np.array(m.get('baseColorFactor',[1,1,1,1])[:3],float),(len(p),1))
        if 'COLOR_0' in attr:
            rgb=access(attr['COLOR_0'])[:,:3]
            color*=rgb/(255. if rgb.dtype==np.uint8 else 1.)
        color=np.clip(color,0,1)**(1/2.2)
        if 'baseColorTexture' in m:
            image=g['images'][g['textures'][m['baseColorTexture']['index']]['source']]
            view=g['bufferViews'][image['bufferView']]
            start=view.get('byteOffset',0)
            with Image.open(BytesIO(payload[start:start+view['byteLength']])) as bitmap:
                rgb=np.asarray(bitmap.convert('RGB'))
            uv=access(attr['TEXCOORD_0'])
            u,v=np.rint(np.clip(uv,0,1)*[rgb.shape[1]-1,rgb.shape[0]-1]).astype(int).T
            color*=rgb[v,u]/255.
        triangles.append(p[faces])
        colors.append(color[faces])
    if not triangles:
        return
    xyz=np.concatenate(triangles)
    rgb=np.concatenate(colors)
    if len(xyz)<50 or np.min(np.linalg.norm(xyz[:,:,::2].mean(1),axis=1))>55:
        return
    count=len(xyz)
    # Weld identical positions across materials for geometric simplification.
    if count>15000:
        vertices,inv=np.unique(np.round(xyz.reshape(-1,3),3),axis=0,return_inverse=True)
        simplified,faces=fast_simplification.simplify(vertices.astype(float),inv.reshape(-1,3).astype(np.int32),target_count=15000)
        _,nearest=cKDTree(xyz.reshape(-1,3)).query(simplified)
        xyz=simplified[faces]
        rgb=rgb.reshape(-1,3)[nearest][faces]
    if not 0<len(xyz)<=80000 or not np.isfinite(xyz).all():
        return
    # Height is relative to the exact sampled terrain under the anchor.
    xyz[:,:,1]-=np.percentile(xyz[:,:,1],1)
    height=float(xyz[:,:,1].max())
    if not 2<height<300:
        return
    buf=np.zeros((len(xyz),3,8),dtype='<f4')
    buf[:,:,:3]=xyz
    buf[:,:,3:5]=.5
    buf[:,:,5:]=np.clip(rgb,0,1)
    image=BytesIO()
    Image.new('RGB',(2,2),'white').save(image,format='PNG')
    tex=image.getvalue()
    return struct.pack('>III',1,len(xyz)*3,len(tex))+buf.tobytes()+tex,height,count,len(xyz)


def run(folder):
    route=json.loads((folder/'route.json').read_text())
    models=json.loads((ROOT/'scripts/heritage-models.json').read_text())
    for site in route:
        if site.get('modelHeight') or site.get('surveyType'):
            continue
        for item in models.get(site['id'],[]):
            if item.get('geometry',{}).get('kind') not in {'lod2Tiles','b3dmScene','cityGml','i3s'}:
                continue
            result=bake(site,item)
            if not result:
                continue
            raw,height,before,after=result
            (folder/(site['id']+'.structure')).write_bytes(raw)
            site.update(modelHeight=round(height,2),modelRadius=min(site['span']*.14,max(75,height*1.1)),
                        modelCredit=item['credit'],component=item['name'],
                        citySource={k:item[k] for k in ('name','source','credit','license','licenseUrl','sha256','filename','attributionNotice') if k in item},
                        cityTriangles=after)
            print(site['id'],item['filename'],before,after,round(height,1),flush=True)
            break
    (folder/'route.json').write_text(json.dumps(route,ensure_ascii=False,separators=(',',':')))


if __name__=='__main__':
    run(Path(sys.argv[1]))
