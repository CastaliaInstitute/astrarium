"""Bake the registered, uncompressed Reality View GLBs for the projector.
Run at repo root with the --close relief output directory as the argument.
"""
import json,pathlib,struct,subprocess,sys,tempfile
import numpy as np

folder=pathlib.Path(sys.argv[1]).resolve()
catalog=json.loads(subprocess.check_output(['node','--input-type=module','-e',
    "import {landmarks} from './parent-pwa/saucer-landmark-catalog.js';console.log(JSON.stringify(landmarks))"]))
by_id={x['id']:x for x in catalog}
# Explicit associations avoid placing a survey at a different component.
registered={'483':('el-castillo',78),'252':('taj-mahal',123),'600':('eiffel-tower',295),
            '426':('big-ben',94),'307':('statue-of-liberty',94)}

def bake(site,landmark):
    path=pathlib.Path('parent-pwa/models/landmarks')/landmark['model'].split('?')[0]
    raw=path.read_bytes()
    size=struct.unpack_from('<I',raw,12)[0]
    g=json.loads(raw[20:20+size])
    data=memoryview(raw)[28+size:]
    def access(k):
        a=g['accessors'][k]
        v=g['bufferViews'][a['bufferView']]
        width={'VEC3':3,'VEC2':2,'SCALAR':1}[a['type']]
        dtype=np.dtype({5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']])
        return np.ndarray((a['count'],width),dtype,data,v.get('byteOffset',0)+a.get('byteOffset',0),
                          (v.get('byteStride',dtype.itemsize*width),dtype.itemsize))
    groups={}
    def visit(i,parent):
        node=g['nodes'][i]
        if any(k in node for k in ['translation','rotation','scale']):raise ValueError(node['name'])
        frame=parent@np.array(node.get('matrix',np.eye(4))).reshape(4,4).T
        for child in node.get('children',[]):visit(child,frame)
        if 'mesh' not in node:return
        for part in g['meshes'][node['mesh']]['primitives']:
            assert part.get('mode',4)==4
            attr=part['attributes']
            xyz=access(attr['POSITION'])@frame[:3,:3].T+frame[:3,3]
            normal=access(attr['NORMAL'])@np.linalg.inv(frame[:3,:3])
            normal/=np.maximum(np.linalg.norm(normal,axis=1,keepdims=True),1e-8)
            light=.66+.43*np.maximum(0,normal@[-.42,.82,.38])
            assert g['materials'][part['material']].get('alphaMode','OPAQUE')=='OPAQUE'
            material=g['materials'][part['material']]['pbrMetallicRoughness']
            idx=g['textures'][material['baseColorTexture']['index']]['source']
            tint=np.array(material.get('baseColorFactor',[1,1,1,1])[:3])**.4545
            verts=np.column_stack((xyz,access(attr['TEXCOORD_0']),light[:,None]*tint))
            if 'indices' in part:verts=verts[access(part['indices']).ravel()]
            groups.setdefault(idx,[]).append(verts)
    for root in g['scenes'][g.get('scene',0)]['nodes']:visit(root,np.eye(4))
    all_xyz=np.concatenate([v[:,:3] for parts in groups.values() for v in parts])
    lo,hi=all_xyz.min(0),all_xyz.max(0)
    origin=(lo+hi)/2;origin[1]=lo[1]
    scale=landmark['height']/(hi[1]-lo[1])
    if landmark['id']=='el-castillo':origin=np.array([.922,0,-27.529]);scale=1
    with (folder/(site['id']+'.structure')).open('wb') as out:
        out.write(struct.pack('>I',len(groups)))
        for idx,parts in groups.items():
            vertices=np.concatenate(parts)
            vertices[:,:3]=(vertices[:,:3]-origin)*scale
            v=g['bufferViews'][g['images'][idx]['bufferView']]
            start=v.get('byteOffset',0)
            assert np.isfinite(vertices).all() and len(vertices)%3==0
            out.write(struct.pack('>II',len(vertices),v['byteLength']))
            out.write(vertices.astype('<f4').tobytes())
            out.write(data[start:start+v['byteLength']])
    print(site['id'],landmark['name'],len(all_xyz)//3,'triangles')

route=json.loads((folder/'route.json').read_text())
targets=[]
for s in route:
    if s['id'] not in registered:continue
    key,radius=registered[s['id']]
    landmark=by_id[key]
    bake(s,landmark)
    targets.append(dict(s,latitude=landmark['latitude'],longitude=landmark['longitude'],
        component=landmark['name'],modelHeight=landmark['height'],modelRadius=radius,
        modelCredit=landmark['credit'],modelSource=landmark['source'],need='Inspect 3D alignment'))
assert len(targets)==len(registered)
with tempfile.TemporaryDirectory() as tmp:
    src=pathlib.Path(tmp)/'sites.json';src.write_text(json.dumps(targets))
    subprocess.run([sys.executable,'scripts/heritage_relief.py',str(src),tmp,'--close'],check=True)
    updated={s['id']:s for s in json.loads((pathlib.Path(tmp)/'route.json').read_text())}
    for k in updated:
        for ext in ['.dem','.jpg','.json']:
            (folder/(k+ext)).write_bytes((pathlib.Path(tmp)/(k+ext)).read_bytes())
    (folder/'route.json').write_text(json.dumps([updated.get(s['id'],s) for s in route],ensure_ascii=False,separators=(',',':')))

# Small local companion for the inspection report, with no image data.
fields=('id','name','component','latitude','longitude','spacing','modelCredit')
rows=[]
for site in json.loads((folder/'route.json').read_text()):
    radius=site.get('modelRadius',min(site['span']*.14,65 if site['category']=='Cultural' else 140))
    rows.append(dict({k:site.get(k) for k in fields},orbitRadius=radius))
(folder/'route.js').write_text('window.closeRoute='+json.dumps(rows,ensure_ascii=False,separators=(',',':'))+';')
