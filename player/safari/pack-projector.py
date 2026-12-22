"""Build smaller rigged models for the HY320. Requires Pillow and gltfpack 1.0 on PATH."""
import json, struct, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from io import BytesIO
from PIL import Image

here=Path(__file__).resolve().parent
source=here.parents[1]/'parent-pwa/dinosaurs/animated'
destination=here/'build/projector/animated'
destination.mkdir(parents=True,exist_ok=True)

def read(path):
    data=path.read_bytes()
    n=struct.unpack_from('<I',data,12)[0]
    return json.loads(data[20:20+n]),data[28+n:]

def triangles(doc):
    return sum(doc['accessors'][p['indices']]['count']//3 for m in doc['meshes'] for p in m['primitives'])

def pack(name):
    path=source/name
    doc,blob=read(path)
    count=triangles(doc)
    for mat in doc.get('materials',[]):
        for key in ('normalTexture','occlusionTexture','emissiveTexture'):
            mat.pop(key,None)
        mat.get('pbrMetallicRoughness',{}).pop('metallicRoughnessTexture',None)
    # Keep only color textures referenced by the projector material.
    textures,images=[],[]
    for mat in doc.get('materials',[]):
        tex=mat.get('pbrMetallicRoughness',{}).get('baseColorTexture')
        if not tex:continue
        old=doc['textures'][tex['index']]
        tex['index']=len(textures)
        textures.append(dict(old,source=len(images)))
        images.append(doc['images'][old['source']])
    if images:
        doc.update(textures=textures,images=images)
    else:
        doc.pop('images',None)
        doc.pop('textures',None)
    used={doc['textures'][tex['index']]['source'] for m in doc.get('materials',[])
          if (tex:=m.get('pbrMetallicRoughness',{}).get('baseColorTexture'))}
    extra=bytearray(blob)
    for i in used:
        img=doc['images'][i]
        view=doc['bufferViews'][img['bufferView']]
        start=view.get('byteOffset',0)
        with Image.open(BytesIO(blob[start:start+view['byteLength']])) as image:
            image.thumbnail((384,384),Image.Resampling.LANCZOS)
            out=BytesIO()
            if img['mimeType']=='image/jpeg':
                image.convert('RGB').save(out,'JPEG',quality=84)
            else:
                image.save(out,'PNG')
                img['mimeType']='image/png'
            view.update(byteOffset=len(extra),byteLength=out.tell())
            extra.extend(out.getvalue())
            extra.extend(b'\0'*(-len(extra)%4))
    doc['buffers'][0]['byteLength']=len(extra)
    meta=json.dumps(doc,separators=(',',':')).encode()
    meta+=b' '*(-len(meta)%4)
    with tempfile.TemporaryDirectory() as tmp:
        inp=Path(tmp)/'in.glb'
        inp.write_bytes(struct.pack('<4sIII4s',b'glTF',2,len(meta)+len(extra)+28,len(meta),b'JSON')+meta+struct.pack('<I4s',len(extra),b'BIN\0')+extra)
        out=Path(tmp)/'out.glb'
        subprocess.run(['gltfpack','-i',str(inp),'-o',str(out),'-kn','-ke','-noq','-sp','-si',str(min(1,3600/count)),'-se','0.012','-af','20'],check=True)
        result,_=read(out)
        if not result.get('skins') or len(result.get('animations',[]))!=len(doc.get('animations',[])):
            raise ValueError(name)
        (destination/name).write_bytes(out.read_bytes())
        return count,triangles(result),path.stat().st_size,out.stat().st_size

if __name__=='__main__':
    files={Path(line.split('\t')[0]).name for line in (here/'src/main/assets/tour-files.tsv').read_text().splitlines() if '.glb' in line}
    files.update(['anzu-atlas.glb','bambiraptor-atlas.glb','dromaeosaurus-atlas.glb'])
    with ThreadPoolExecutor(4) as pool:
        results=list(pool.map(pack,sorted(files)))
    print(len(files),'models. Triangles before/after and bytes before/after:',list(map(sum,zip(*results))))
