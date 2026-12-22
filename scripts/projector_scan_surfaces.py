"""Reproject catalog survey GLBs into native Reality View elevation meshes.

Requires numpy, Pillow and pyproj. Keep the original relief directory unchanged.
"""
import hashlib, json, math, shutil, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from pyproj import Transformer

ROOT = Path(__file__).resolve().parents[1]


def sample(path, item, site, base, relative=True):
    with path.open('rb') as f:
        magic, version, size, length, kind = struct.unpack('<5I', f.read(20))
        if magic != 0x46546c67 or version != 2 or size != item['bytes'] or kind != 0x4e4f534a:
            raise ValueError('GLB header')
        g = json.loads(f.read(length))
        node = g['nodes'][0]
        e = node.get('extras', {})
        if 'originAtFirstCell' in e and 'epsg' in e:
            accessor=g['accessors'][g['meshes'][node['mesh']]['primitives'][0]['attributes']['POSITION']]
            w,h=(1+round(accessor['max'][i]/e['resolutionMeters']) for i in (0,2))
            e=dict(e,originAtFirstSample=e['originAtFirstCell'],sourceCrs='EPSG:'+str(e['epsg']),rasterWindow=[0,0,w,h])
        if not {'originAtFirstSample','sourceCrs','resolutionMeters','rasterWindow'} <= e.keys():
            return 'other geometry'
        if any(k in node for k in ['matrix','translation','scale','rotation']):
            return 'node transform'
        x0, y0, z0 = e['originAtFirstSample']
        step = e['resolutionMeters']
        w,h = map(int, e['rasterWindow'][-2:])
        if not 0 < step or min(w,h)<2 or w*h>64000000:
            raise ValueError('grid dimensions')
        # Same local east/south distances as the flight camera.
        axis = np.arange(-128,129)*site['span']/256
        lat = site['latitude']-axis/111195
        lon = site['longitude']+axis/(111195*math.cos(math.radians(site['latitude'])))
        crs=e['sourceCrs']
        if crs.startswith('LOCAL_CS["S-JTSK / Krovak East North"'):
            crs='EPSG:5514'
        project = Transformer.from_crs(4326,crs,always_xy=True)
        x,y = project.transform(*np.meshgrid(lon,lat))
        u,v = (x-x0)/step,(y0-y)/step
        valid = (u>=0)&(v>=0)&(u<w-1)&(v<h-1)
        if valid.sum()<64:
            return 'outside or tiny overlap'
        attr = g['meshes'][node['mesh']]['primitives'][0]['attributes']
        a = g['accessors'][attr['POSITION']]
        b = g['bufferViews'][a['bufferView']]
        if a['componentType']!=5126 or a['type']!='VEC3' or 'sparse' in a or b.get('byteStride',12)!=12:
            return 'unsupported vertex layout'
        offset = 28+length+b.get('byteOffset',0)+a.get('byteOffset',0)
        p = np.memmap(path,mode='r',dtype='<f4',shape=(a['count'],3),offset=offset)
        heights = np.full((h,w),np.nan,dtype=np.float32)
        for start in range(0,len(p),250000):
            points=p[start:start+250000]
            grid=points[:,::2]/step
            ij=np.rint(grid).astype(np.int32)
            if (ij<0).any() or (ij[:,0]>=w).any() or (ij[:,1]>=h).any() or np.max(abs(grid-ij))>.01:
                return 'irregular grid'
            heights[ij[:,1],ij[:,0]]=points[:,1]+z0
        u=np.where(valid,u,0);v=np.where(valid,v,0)
        i,j=u.astype(int),v.astype(int)
        u-=i;v-=j
        z=(1-v)*((1-u)*heights[j,i]+u*heights[j,i+1])+v*((1-u)*heights[j+1,i]+u*heights[j+1,i+1])
        valid &= np.isfinite(z)&(z>-12000)&(z<9500)
        if valid.sum()<64:
            return 'no valid coverage'
        # Match local vertical datums without changing relative survey heights.
        bias=float(np.median((z-base)[valid])) if relative else 0
        if abs(bias)>120:
            return 'vertical mismatch'
        alpha=Image.fromarray(valid.astype('uint8')*255).filter(ImageFilter.GaussianBlur(2))
        weight=np.clip(np.asarray(alpha,dtype=float)/128-1,0,1)*valid
        return z-bias,weight,step,bias


def build(source,out):
    if source.resolve()==out.resolve() or out.resolve().is_relative_to(source.resolve()):
        raise ValueError('use a separate output folder')
    out.mkdir(parents=True,exist_ok=True)
    models=json.loads((ROOT/'scripts/heritage-models.json').read_text())
    route=json.loads((source/'route.json').read_text())
    for p in source.glob('*.structure'):
        shutil.copyfile(p,out/p.name)
    if (source/'specimens').exists():
        shutil.copytree(source/'specimens',out/'specimens',dirs_exist_ok=True)
    with (out/'audit.jsonl').open('w') as log:
        for site in route:
            key=site['id']
            raw=(source/(key+'.dem')).read_bytes()
            base=np.frombuffer(raw,dtype='>i2',offset=4).reshape(257,257)*.5
            result=base.copy()
            remaining=np.ones_like(base)
            credits=[]
            candidates=sorted(models.get(key,[]),key=lambda a:a.get('terrain',{}).get('resolutionMeters',9999))
            for item in candidates:
                path=ROOT/'data/heritage'/item['filename']
                record={'id':key,'file':path.name}
                status='missing'
                if path.is_file():
                    with path.open('rb') as f:
                        digest=hashlib.file_digest(f,'sha256').hexdigest()
                    status='digest mismatch'
                    if digest==item['sha256']:
                        try:
                            status=sample(path,item,site,base)
                        except Exception as error:
                            status='error '+str(error)[:150]
                        if isinstance(status,tuple):
                            z,alpha,step,bias=status
                            weight=alpha*remaining
                            status='redundant'
                            if np.count_nonzero(weight>.01)>=16:
                                result+=weight*np.nan_to_num(z-base)
                                remaining*=1-alpha
                                status='integrated'
                                record.update(step=step,bias=bias,nodes=int((weight>.01).sum()))
                                credits.append({k:item[k] for k in ('name','source','credit','license','licenseUrl','sha256','filename','attributionNotice') if k in item})
                print(json.dumps(dict(record,status=status)),file=log,flush=True)
            if credits:
                site.update(scanSources=credits,scanCoverage=round(float((1-remaining).mean()),5),
                            minimum=float(result.min()),maximum=float(result.max()),std=round(float(result.std()),2))
                assert np.isfinite(result).all() and np.max(abs(result))<16383
                raw=raw[:4]+np.rint(result*2).astype('>i2').tobytes()
            (out/(key+'.dem')).write_bytes(raw)
            shutil.copyfile(source/(key+'.jpg'),out/(key+'.jpg'))
    (out/'route.json').write_text(json.dumps(route,ensure_ascii=False,separators=(',',':')))
    print(len(route),'destinations,',sum('scanSources' in s for s in route),'with integrated survey geometry')


if __name__=='__main__':
    build(*map(Path,sys.argv[1:]))
