"""Build georeferenced intensity detail tiles from NASA Moon Trek WMTS.
Kaguya Terrain Camera (JAXA/SELENE) and LROC NAC (NASA/GSFC/ASU).
The Kaguya control network can differ from LOLA. Never derive heights here.
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import io, json, tempfile, threading
import requests
import numpy as np
from PIL import Image, ImageFilter

root = Path(__file__).resolve().parents[1]/'parent-pwa/lunar'
out = root/'imagery'
out.mkdir(exist_ok=True)
cache = Path(tempfile.gettempdir())/'nautilus-trek'
cache.mkdir(exist_ok=True)
sites = json.loads((root/'site-grids.js').read_text().split(' = ')[1].strip().rstrip(';'))
base = 'https://trek.nasa.gov/tiles/Moon/EQ/'
sessions = threading.local()
def tile(job):
    layer,z,y,x = job
    dest = cache/f'{layer}-{z}-{y}-{x}.png'
    if not hasattr(sessions,'http'):
        sessions.http = requests.Session()
    for attempt in range(3):
        try:
            if not dest.exists():
                url = f'{base}{layer}/1.0.0/default/default028mm/{z}/{y}/{x}.png'
                r = sessions.http.get(url,timeout=12)
                if r.status_code==404: return None
                r.raise_for_status()
                Image.open(io.BytesIO(r.content)).verify()
                dest.write_bytes(r.content)
            return Image.open(dest).convert('LA')
        except Exception:
            if attempt==2: raise

def mosaic(key,lat,lon,layer,z,n):
    scale=2**z
    x0=round((lon+180)*scale/180-n/2)
    y0=round((90-lat)*scale/180-n/2)
    frame=Image.new('LA',(256*n,256*n))
    jobs=[(layer,z,y0+j,(x0+i)%(2*scale)) for j in range(n) for i in range(n)]
    for i,img in enumerate(pool.map(tile,jobs)):
        if img: frame.paste(img,(256*(i%n),256*(i//n)))
    lum,alpha=frame.split()
    valid=(np.asarray(alpha)>200)&(np.asarray(lum)>0)
    print(key,z,round(valid.mean(),3),flush=True)
    if valid.mean()<.02: return
    a=np.array(lum,dtype=float)
    a[~valid]=np.median(a[valid])
    blurred=np.asarray(Image.fromarray(a.astype('uint8')).filter(ImageFilter.GaussianBlur(34)))
    # Keep the globe's radiometry. Encode only local deviations around neutral grey.
    delta=(a-blurred)/np.maximum(blurred,32)
    gain=min(330,33/max(.001,delta[valid].std()))
    pixels=np.clip(128+delta*gain,12,248).astype('uint8')
    pixels[~valid]=128
    Image.fromarray(pixels).save(out/f'{key}.webp',quality=92,method=5)
    records[key]=[x0,y0,scale,n]

records={}
with ThreadPoolExecutor(6) as pool:
    for i,(name,(lat,lon,*_)) in enumerate(sites.items()):
        if name.startswith('Apollo ') or name=='Surveyor 3':
            number=name.split()[1] if name!='Surveyor 3' else '12'
            layer='NAC_DTM_APOLLO17_MOSAIC_120CM' if number=='17' else f'LRO_NAC_Apollo{number}_Mosaic_p'
            mosaic(f'n{i}',lat,lon,layer,14 if number in ('16','17') else 15,6)
        if name=='IM-1 Odysseus': mosaic(f'n{i}',lat,lon,'LRO_NAC_Post_Landing_OrthoMosaic_1mpp_IM_1_LandingSite',13,6)
        mosaic(f'k{i}',lat,lon,'Kaguya_TCortho_Mosaic_Global_4096ppd',10,6)
(root/'imagery.js').write_text('export const imagery = '+json.dumps(records,indent=1)+'\n')
