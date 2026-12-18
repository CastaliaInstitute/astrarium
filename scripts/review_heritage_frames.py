"""Read an existing three-frame desktop inspection and audit locally held GLBs.
Usage: python3 scripts/review_heritage_frames.py artifacts/unesco-review artifacts/hy320f/unesco
"""
import collections,csv,hashlib,json,os,pathlib,struct,sys,concurrent.futures
from zipfile import ZipFile
import numpy as np
from PIL import Image
import io
source,out=map(pathlib.Path,sys.argv[1:3])
rows=list(csv.DictReader(open(source/'stops.csv',encoding='utf-8-sig')))
def frame(path):
    raw=(source/path).read_bytes()
    image=np.asarray(Image.open(io.BytesIO(raw)).convert('L'))
    h,w=image.shape
    # Crop out the outer border. Detail statistics are image-space signals.
    roi=image[int(h*.12):int(h*.88),int(w*.12):int(w*.88)]
    roi=roi.astype(np.float32)
    edges=np.abs(np.diff(roi,axis=1))>25
    lap=4*roi[1:-1,1:-1]-roi[2:,1:-1]-roi[:-2,1:-1]-roi[1:-1,2:]-roi[1:-1,:-2]
    return dict(path=path,w=w,h=h,digest=hashlib.sha256(raw).hexdigest(),dark=round(float((roi<15).mean()),4),
        bright=round(float((roi>245).mean()),4),edge=round(float(edges.mean()),5),
        contrast=round(float(roi.std()),2),sharp=round(float(lap.var()),2))
with concurrent.futures.ThreadPoolExecutor(5) as pool:
    images=list(pool.map(frame,[r[k] for r in rows for k in ['approach','middle','departure']]))
(out/'frame-evidence.json').write_text(json.dumps(images))
print(len(images),'frames',flush=True)
cat=json.load(open('parent-pwa/heritage/catalog.json'))
def model(item):
    site,m=item
    path=pathlib.Path('data/heritage')/m['filename']
    result=dict(site=site['id'],file=m['filename'],exists=path.is_file(),valid=False)
    if not path.is_file():return result
    try:
        with path.open('rb') as f:
            if path.suffix=='.sog':
                with ZipFile(path) as z:
                    meta=json.loads(z.read('meta.json'))
                    result['valid']=bool(meta) and z.testzip() is None and {'means_l.webp','means_u.webp','quats.webp','scales.webp'}<=set(z.namelist())
                result['digestOK']=hashlib.file_digest(f,'sha256').hexdigest()==m['sha256']
                return result
            head=f.read(20)
            magic,version,n,sz,tag=struct.unpack('<4sIII4s',head)
            if magic!=b'glTF' or tag!=b'JSON' or version!=2 or n!=path.stat().st_size or n!=m['bytes']:return result
            obj=json.loads(f.read(sz))
            result['images']=len(obj.get('images',[]))
            result['meshes']=len(obj['meshes'])
            result['valid']=all(p.get('attributes',{}).get('POSITION') is not None for mesh in obj['meshes'] for p in mesh['primitives'])
            f.seek(0)
            result['digestOK']=hashlib.file_digest(f,'sha256').hexdigest()==m['sha256']
    except Exception as exc:result.update(error=str(exc))
    return result
with concurrent.futures.ThreadPoolExecutor(3) as pool:
    assets=list(pool.map(model,[(s,m) for s in cat for m in s['models']]))
(out/'model-evidence.json').write_text(json.dumps(assets))
print(len(assets),'assets',sum(m.get('digestOK',False) for m in assets),'verified',flush=True)
