"""Derive projector geometry from puppets/chichen-itza/site.bin."""
import gzip, json, struct, sys
from pathlib import Path

source = Path(sys.argv[1]).read_bytes()
if source.startswith(b'\x1f\x8b'):
    source = gzip.decompress(source)
size = struct.unpack_from('<I', source, 12)[0]
data = json.loads(source[20:20+size])
binary = memoryview(source)[28+size:]
out = bytearray()
meshes, nodes, views, accessors = [], [], [], []
assert all(set(n) <= {'mesh', 'name'} for n in data['nodes'])
for node in data['nodes']:
    mesh = data['meshes'][node['mesh']]
    name = mesh['name'].lower()
    if any(key in name for key in ('trunk','understory','scrub')):
        continue
    thin = 'forest' in name or 'canopy' in name
    for primitive in mesh['primitives']:
        attrs = primitive['attributes']
        if thin:
            # Crowns are closed icospheres. Keep whole crowns.
            vertices,indices_per = (162,960) if "canopy" in name else (42,240)
            count = data['accessors'][attrs['POSITION']]['count']
            assert count % vertices == 0,(name,count)
            assert data['accessors'][primitive['indices']]['count'] == count // vertices * indices_per
        for fields,key in [(primitive,'indices')]+[(attrs,k) for k in attrs]:
            a = data['accessors'][fields[key]].copy()
            v = data['bufferViews'][a['bufferView']]
            payload = binary[v['byteOffset']:v['byteOffset']+v['byteLength']]
            if thin:
                step = indices_per if key=='indices' else vertices
                per = len(payload)*step//a['count']
                blocks = []
                for i in range(0,count//vertices,12):
                    block = payload[i*per:(i+1)*per]
                    if key=='indices':
                        fmt = '<%dI' if a['componentType']==5125 else '<%dH'
                        fmt %= indices_per
                        indices = [v-i*vertices for v in struct.unpack(fmt,block)]
                        assert min(indices)>=0 and max(indices)<vertices
                        block = struct.pack(fmt,*(v+vertices*len(blocks) for v in indices))
                    blocks.append(block)
                payload = b''.join(blocks)
                a['count']=len(blocks)*step
                if key=='indices': a['max']=[len(blocks)*vertices-1]
                elif key=='POSITION':
                    xyz = list(struct.iter_unpack('<fff',payload))
                    for label,fn in [('min',min),('max',max)]:
                        a[label]=list(map(fn,zip(*xyz)))
            out.extend(bytes(-len(out)%4))
            views.append(dict(buffer=0,byteOffset=len(out),byteLength=len(payload)))
            out.extend(payload)
            a['bufferView']=len(views)-1
            fields[key]=len(accessors)
            accessors.append(a)
    nodes.append(dict(node,mesh=len(meshes)))
    meshes.append(mesh)
data.update(meshes=meshes,nodes=nodes,scenes=[dict(nodes=list(range(len(nodes))))],scene=0,
            accessors=accessors,bufferViews=views,buffers=[dict(byteLength=len(out))])
header=json.dumps(data,separators=(',',':')).encode()
header+=b' '*(-len(header)%4)
out.extend(bytes(-len(out)%4))
Path(sys.argv[2]).write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(out),len(header),b'JSON')+header+struct.pack('<I4s',len(out),b'BIN\0')+out)
