"""Bake native flyover relief. Source: AWS Terrain Tiles (Terrarium), as in saucer-stream-terrain.js.
Run from the repository root with Python 3, Pillow, NumPy and Node.
"""
import concurrent.futures, io, json, math, pathlib, struct, subprocess, tempfile, urllib.request, time
import numpy as np
from PIL import Image

target = pathlib.Path('player/projectorlauncher/src/main/assets/scene/flyovers')
target.mkdir(exist_ok=True)
cache = pathlib.Path(tempfile.gettempdir())/'astrarium-terrarium'
cache.mkdir(exist_ok=True)
def tile(key):
    z,x,y=key
    path=cache/f'{z}-{x}-{y}.png'
    for attempt in range(4):
        try:
            raw=path.read_bytes() if path.exists() else urllib.request.urlopen(
                f'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png',timeout=15).read()
            a=np.asarray(Image.open(io.BytesIO(raw)).convert('RGB'),dtype=np.float32)
            if not path.exists():path.write_bytes(raw)
            return a[:,:,0]*256+a[:,:,1]+a[:,:,2]/256-32768
        except Exception:
            if attempt==3:raise
            time.sleep(1+attempt)
def terrain(stop,side,z):
    n=2**z
    x=(stop['longitude']/360+.5)*n
    lat=math.radians(stop['latitude'])
    y=(.5-math.asinh(math.tan(lat))/(2*math.pi))*n
    extent=side*n/(40030174*math.cos(lat))
    left,top=math.floor(x-extent/2),math.floor(y-extent/2)
    cols,rows=math.ceil(x+extent/2)-left,math.ceil(y+extent/2)-top
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        tiles=list(pool.map(tile,[(z,left+i,top+j) for j in range(rows) for i in range(cols)]))
    data=Image.fromarray(np.vstack([np.hstack(tiles[j*cols:(j+1)*cols]) for j in range(rows)]))
    box=tuple(256*v for v in (x-left-extent/2,y-top-extent/2,x-left+extent/2,y-top+extent/2))
    return np.array(data.resize((1025,1025),Image.Resampling.BICUBIC,box=box))
def save(name,side,h):
    island=name=='isla-nublar'
    if island:
        z,x=np.mgrid[-1:1:1025j,-1:1:1025j]*side/2
        lagoon=((x+20)/99)**2+((z-123)/70)**2<1
        h[lagoon]=np.maximum(h[lagoon],13)
        h=np.maximum(h,0)
    dz,dx=np.gradient(h,side/1024)
    slope=np.hypot(dx,dz)
    light=np.clip((.72+.55*dx+.42*dz)/np.sqrt(1+slope*slope),.05,1)
    noise=np.random.default_rng(120).normal(size=h.shape)
    if island:
        levels=[0,1,4,8,65,120,150]
        colors=['116681','39babb','edcf91','387247','215333','655c51','97816b']
    elif name=='grand-canyon':
        levels=[0,650,900,1350,1620,1900,2200,2650]
        colors=['544744','805448','d1865f','9d5041','ce8b63','d4aa7a','85734b','49593e']
    else:
        snow={'everest':5450,'yosemite':3290}.get(name,2670)
        levels=[0,.37*snow,.65*snow,.82*snow,.94*snow,snow,1.09*snow,2*snow]
        colors=['415435','5d7740','354831','827964','92918b','bcbec0','edf3fa','ffffff']
    color=np.stack([np.interp(h+noise*side*.0007,levels,[bytes.fromhex(c)[i] for c in colors]) for i in range(3)],axis=-1)
    if island:
        color[lagoon&(h<=13.1)]=[40,148,164]
    elif name!='grand-canyon':
        rock=np.clip((slope-.58)*1.5,0,.91)[:,:,None]
        color=color*(1-rock)+np.array([118,112,106])*rock
    shade=.42+.86*light+.045*noise
    if island:
        # Avoid speckled open water while preserving the shoreline.
        sea=h<=0
        shade[sea]=.91+.025*np.sin(.17*z[sea]+np.cos(.06*x[sea]))+.012*noise[sea]
    pixels=np.uint8(np.clip(color*shade[:,:,None],0,255))
    Image.fromarray(pixels).save(target/(name+'.jpg'),quality=92)
    with (target/(name+'.dem')).open('wb') as f:
        f.write(struct.pack('>i',side))
        f.write(np.rint(h[::4,::4]*(32 if island else 2)).astype('>i2').tobytes())
    print(name,side,h.min(),h.max(),flush=True)
stops=json.loads(subprocess.check_output(['node','--input-type=module','-e',
  "import {terrainTour} from './parent-pwa/saucer-terrain-tour.js';console.log(JSON.stringify(terrainTour))"]))
for stop in stops:
    high=stop['id']=='stratosphere'
    side=240000 if high else 44000
    save(stop['id'],side,terrain(stop,side,8 if high else 11))
raw=subprocess.check_output(['node','--input-type=module','-e',"""
import {landscape,hash} from './parent-pwa/dinosaurs/island-geography.js';
const a=Buffer.alloc(1025*1025*4);
for(let j=0;j<=1024;j++)for(let i=0;i<=1024;i++){
  const x=(i-512)*1.5,z=(j-512)*1.5,h=landscape(x,z);
  const tree=h>7&&h<130&&((x+20)/110)**2+((z-123)/82)**2>1;
  a.writeFloatLE(h+(tree?hash(Math.floor(i/4),Math.floor(j/4))*7:0),(j*1025+i)*4);
}
process.stdout.write(a);
"""])
save('isla-nublar',1536,np.frombuffer(raw,dtype='<f4').reshape(1025,1025).copy())
