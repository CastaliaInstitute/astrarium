"""Second pass for off-center surface surveys and registered point clouds."""
import hashlib, json, math, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
from pyproj import Transformer
from projector_scan_surfaces import ROOT, sample


def centered(item,path):
    with path.open('rb') as f:
        magic,version,size,length,kind=struct.unpack('<5I',f.read(20))
        if magic!=0x46546c67 or size!=item['bytes']:
            return
        g=json.loads(f.read(length))
    node=g['nodes'][0]
    e=node.get('extras',{})
    if 'originAtFirstCell' in e and 'epsg' in e:
        accessor=g['accessors'][g['meshes'][node['mesh']]['primitives'][0]['attributes']['POSITION']]
        w,h=(1+round(accessor['max'][i]/e['resolutionMeters']) for i in (0,2))
        e=dict(e,originAtFirstSample=e['originAtFirstCell'],sourceCrs='EPSG:'+str(e['epsg']),rasterWindow=[0,0,w,h])
    crs=e.get('sourceCrs')
    if not crs or any(k in node for k in ('matrix','translation','rotation','scale')):
        return
    if crs.startswith('LOCAL_CS["S-JTSK / Krovak East North"'):
        crs='EPSG:5514'
    inverse=Transformer.from_crs(crs,4326,always_xy=True)
    primitive=g['meshes'][node['mesh']]['primitives'][0]
    points=primitive.get('mode',4)==0
    if 'originAtFirstSample' in e:
        x,y,alt=e['originAtFirstSample']
        w,h=e['rasterWindow'][-2:]
        scale=e['resolutionMeters']
        cx=x+(w-1)*scale/2
        cy=y-(h-1)*scale/2
        width=min(w-1,h-1)*scale
    elif points and ('origin' in e or 'sourceOrigin' in e):
        x,y,alt=e.get('origin',e.get('sourceOrigin'))
        a=g['accessors'][primitive['attributes']['POSITION']]
        b=g['bufferViews'][a['bufferView']]
        if a['componentType']!=5126 or b.get('byteStride',12)!=12 or a['type']!='VEC3':
            return
        p=np.memmap(path,mode='r',dtype='<f4',shape=(a['count'],3),
                    offset=28+length+b.get('byteOffset',0)+a.get('byteOffset',0))
        lo,hi=np.percentile(p[:,::2],[.5,99.5],axis=0)
        cx=x+(hi[0]+lo[0])/2
        cy=y-(hi[1]+lo[1])/2
        width=min(hi-lo)
    else:
        return
    lon,lat=inverse.transform(cx,cy)
    span=int(min(2000,width*.68))
    if span<120 or not abs(lat)<84 or not abs(lon)<=180:
        return
    patch=dict(latitude=lat,longitude=lon,span=span)
    if points:
        # Preserve the top return in each footprint. Fill small gaps only.
        east,north=inverse.transform(p[:,0].astype(float)+x,y-p[:,2].astype(float))
        i=np.rint((east-lon)*111195*math.cos(math.radians(lat))*256/span+128).astype(int)
        j=np.rint((lat-north)*111195*256/span+128).astype(int)
        ok=(i>=0)&(j>=0)&(i<257)&(j<257)
        z=np.full((257,257),-np.inf)
        np.maximum.at(z,(j[ok],i[ok]),p[ok,1]+alt)
        if np.isfinite(z).mean()<.50:
            return
        for _ in range(4):
            padded=np.pad(z,1,constant_values=-np.inf)
            adj=np.stack([padded[i:i+257,j:j+257] for i,j in ((0,1),(1,0),(2,1),(1,2))])
            good=np.isfinite(adj)
            mean=np.where(good,adj,0).sum(0)/np.maximum(good.sum(0),1)
            z=np.where(~np.isfinite(z)&good.any(0),mean,z)
        if not np.isfinite(z).all():
            return
    else:
        result=sample(path,item,patch,np.full((257,257),alt),relative=False)
        if isinstance(result,str):
            return
        z,weight,step,bias=result
        if weight.min()<.99:
            return
    if not np.isfinite(z).all() or z.min()<-12000 or z.max()>9500:
        return
    with path.open('rb') as f:
        if hashlib.file_digest(f,'sha256').hexdigest()!=item['sha256']:
            raise ValueError('digest mismatch')
    return patch,z,'point cloud' if points else 'survey grid'


def shade(z,span):
    dy,dx=np.gradient(z,span/256)
    light=np.clip((.73+.56*dx+.39*dy)/np.sqrt(1+dx*dx+dy*dy),.03,1)
    colors=np.array([[20,92,127],[189,179,127],[105,139,87],[140,133,109],[245,248,255]])
    rgb=np.stack([np.interp(z,[-100,0,65,1100,5800],channel) for channel in colors.T],axis=-1)
    return Image.fromarray(np.uint8(np.clip(rgb*(.44+.75*light)[:,:,None],0,255)))


def run(folder,photogrammetry_only=False):
    route=json.loads((folder/'route.json').read_text())
    models=json.loads((ROOT/'scripts/heritage-models.json').read_text())
    audit=[]
    for site in route:
        if site.get('modelHeight') or site.get('scanCoverage',0)>.25:
            continue
        for item in models.get(site['id'],[]):
            if photogrammetry_only and item.get('geometry',{}).get('kind')!='photogrammetryGrid':
                continue
            path=ROOT/'data/heritage'/item['filename']
            if not path.exists() or path.suffix!='.glb':
                continue
            try:
                data=centered(item,path)
            except Exception as exc:
                audit.append(dict(id=site['id'],file=path.name,error=str(exc)))
                continue
            if not data:
                continue
            patch,z,kind=data
            key=site['id']
            span=patch['span']
            source={k:item[k] for k in ('name','source','credit','license','licenseUrl','sha256','filename','attributionNotice') if k in item}
            site.update(**patch,component=item['name'],scanSources=[source],scanCoverage=1,
                        surveyType=kind,spacing=round(span/256,3),minimum=float(z.min()),maximum=float(z.max()),
                        std=round(float(z.std()),2),offset=0,altitude=round(float(z[128,128])+span*.14,2),
                        zoom=max(10,min(18,int(math.log2(40030174*math.cos(math.radians(patch['latitude']))/span)))))
            (folder/(key+'.dem')).write_bytes(struct.pack('>i',span)+np.rint(z*2).astype('>i2').tobytes())
            shade(z,span).save(folder/(key+'.jpg'),quality=94)
            audit.append(dict(id=key,file=path.name,kind=kind))
            break
    (folder/('photogrammetry.json' if photogrammetry_only else 'centers.json')).write_text(json.dumps(audit,indent=2))
    (folder/'route.json').write_text(json.dumps(route,ensure_ascii=False,separators=(',',':')))
    print(len(route),'destinations,',sum('scanSources' in s for s in route),'with integrated survey geometry')


if __name__=='__main__':
    run(Path(sys.argv[1]), "--photogrammetry" in sys.argv)
