"""Resample installed Moon elevation tiles to 32 km tangent squares in east/south order."""
from pathlib import Path
import gzip, json, re, functools
import numpy as np

root=Path(__file__).resolve().parents[1]
tiles=root/'data/terrain/moon'
out=root/'parent-pwa/lunar'
layers=json.loads((tiles/'manifest.json').read_text())['layers']
sites=re.findall(r"^  \['([^']+)',\d+,([.\d-]+),([.\d-]+),",(out/'viewer.js').read_text(),re.M)
assert len(sites)==28
@functools.lru_cache(maxsize=100)
def read(layer,x,y):
    path=tiles/layer/str(x)/f'{y}.i16.gz'
    return np.frombuffer(gzip.decompress(path.read_bytes()),'<i2').reshape(256,256)

def patch(layer,lat,lon,size):
    z=layer['maxLevel']
    width=512<<z
    u=(lon+np.pi)*width/(2*np.pi)-.5
    v=(np.pi/2-lat)*width/(2*np.pi)-.5
    i=np.floor(u).astype(int)
    j=np.floor(v).astype(int)
    left=i.min()//256
    top=j.min()//256
    raster=np.block([[read(layer['id']+'/'+str(z),x%(2<<z),y) for x in range(left,(i.max()+1)//256+1)]
                     for y in range(top,(j.max()+1)//256+1)])
    fx=u-i
    fy=v-j
    i-=left*256
    j-=top*256
    h=0
    for a,b in [(0,0),(1,0),(0,1),(1,1)]:
        values=raster[j+b,i+a]
        assert values.min()>-32768
        h+=values*(fx if a else 1-fx)*(fy if b else 1-fy)
    return np.rint(h).astype('<i2')

data=bytearray()
meta={}
for name,latitude,longitude in sites:
    lat,lon=np.radians([float(latitude),float(longitude)])
    fine=name in ('Apollo 11','Apollo 15','Apollo 17','Surveyor 5')
    n=512 if fine else 256
    axis=(np.arange(n)-n//2)*(32/n)/1737.4
    east,south=np.meshgrid(axis,axis)
    y=np.sin(lat)-south*np.cos(lat)
    x=np.cos(lat)+south*np.sin(lat)
    layer=layers[3 if fine else 2]
    h=patch(layer,np.arctan2(y,np.hypot(x,east)),lon+np.arctan2(east,x),n)
    meta[name]=[float(latitude),float(longitude),len(data)//2,n,int(h[n//2,n//2])]
    print(name,n,h.min(),h.max(),h[n//2,n//2],flush=True)
    data+=h.tobytes()
(out/'sites.i16').write_bytes(data)
(out/'site-grids.js').write_text('// Latitude, east longitude, sample offset, width, centre elevation (m).\nexport const grids = '+json.dumps(meta,indent=2,ensure_ascii=False)+'\n')

# Optional global approach grid from NASA SVS CGI Moon Kit:
# https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/ldem_64_uint.tif
import sys
if len(sys.argv)>1:
    from PIL import Image
    Image.MAX_IMAGE_PIXELS=270000000
    with Image.open(sys.argv[1]) as dem:
        assert dem.size==(23040,11520)
        reduced=dem.convert('F').resize((5760,2880),Image.Resampling.BOX)
        # Unsigned 0.5 m increments with datum at 1727400 m.
        a=np.asarray(reduced)*.5-10000
        Image.fromarray(np.uint8(np.clip((a+11000)*255/22000+.5,0,255))).save(out/'global-lola.png')
