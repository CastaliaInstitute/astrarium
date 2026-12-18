"""Package one reference-point relief per catalog property for the HY320F.
Source and attribution: scene/flyovers/SOURCES.txt. No imagery or model rights transferred.
"""
import csv,io,json,math,pathlib,sys,time,concurrent.futures,urllib.request,struct,tempfile
import numpy as np
from PIL import Image
catalog=json.load(open(sys.argv[1]))
folder=pathlib.Path(sys.argv[2]);folder.mkdir(exist_ok=True,parents=True)
cache=pathlib.Path(tempfile.gettempdir())/'astrarium-terrarium';cache.mkdir(exist_ok=True)
# Pass a graded route and a separate output directory with --close to
# retain the selected components and sequence while refining the terrain.
close=sys.argv[3]=='--close'
if close:
    route=catalog
else:
    points={'1567':[50+51/60+7/3600,2+53/60+28/3600],'868':[45.047,3.883]}
    components={str(a['id_no']):json.loads(a['components_list'] or '[]') for a in json.load(open(sys.argv[3]))}
    sites=[]
    for row in catalog:
        lat,lon=row['location'] or points[row['id']]
        candidates=[a for a in components.get(row['id'],[]) if a.get('latitude') is not None and a.get('longitude') is not None]
        def km(part):
            return 111.195*math.hypot(float(part['latitude'])-lat,math.cos(math.radians(lat))*(float(part['longitude'])-lon))
        selected={'1567':'Menin Gate, Ypres','868':'Notre-Dame Cathedral, Le Puy-en-Velay'}.get(row['id'],'')
        adjustment=0.
        if candidates:
            part=min(candidates,key=km)
            if km(part)>.12:
                selected=part['name'];adjustment=round(km(part),3)
                lat,lon=float(part['latitude']),float(part['longitude'])
        r=math.radians(lat);l=math.radians(lon)
        sites.append(dict(component=selected,offset=adjustment,id=row['id'],name=row['name'],country=', '.join(row['countries']),latitude=lat,longitude=lon,category=row['category'],xyz=(math.cos(r)*math.cos(l),math.cos(r)*math.sin(l),math.sin(r))))
    # Keep nearby stops together. The first leg starts at Chichen Itza.
    route=[]
    pos=next(s for s in sites if s['id']=='483')['xyz']
    while sites:
        s=min(sites,key=lambda item:math.dist(pos,item['xyz']))
        sites.remove(s);pos=s.pop('xyz');route.append(s)
def tile(z,x,y):
    p=cache/f'{z}-{x}-{y}.png'
    for attempt in range(4):
        try:
            raw=p.read_bytes() if p.exists() else urllib.request.urlopen(f'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png',timeout=18).read()
            ar=np.array(Image.open(io.BytesIO(raw)).convert('RGB'),np.float32)
            if not p.exists():p.write_bytes(raw)
            return ar[:,:,0]*256+ar[:,:,1]+ar[:,:,2]/256-32768
        except Exception:
            if attempt==3:raise
            time.sleep(1.5**attempt)
def prepare(s):
    key=s['id']
    p=folder/(key+'.json')
    if p.exists() and (folder/(key+'.dem')).exists() and (folder/(key+'.jpg')).exists():
        old=json.loads(p.read_text())
        if not close and not old.get('void') and old['latitude']==s['latitude'] and old['longitude']==s['longitude']:return {**old,**s}
    try:
        lat=math.radians(s['latitude']);lon=s['longitude']
        z=14 if close else {'Cultural':14,'Natural':11,'Mixed':12}[s['category']]
        initial=z
        span=round(.80*40030174*math.cos(lat)/(1<<z))
        for z in range(initial,initial-5,-1):
            n=1<<z
            x=(lon/360+.5)*n;y=(.5-math.asinh(math.tan(lat))/(2*math.pi))*n
            units=40030174*math.cos(lat)/n
            d=span/(2*units)
            i0,j0=math.floor(x-d),math.floor(y-d)
            i1,j1=math.ceil(x+d),math.ceil(y+d)
            data=np.vstack([np.hstack([tile(z,i%n,j) for i in range(i0,i1)]) for j in range(j0,j1)])
            bad=(data < -12000)|(data>9500)|~np.isfinite(data)
            box=tuple(256*v for v in (x-i0-d,y-j0-d,x-i0+d,y-j0+d))
            if not bad[max(0,int(box[1])-1):math.ceil(box[3])+1,max(0,int(box[0])-1):math.ceil(box[2])+1].any():break
        else:raise ValueError('No contiguous elevation samples')
        h=np.asarray(Image.fromarray(data).resize((257,257),Image.Resampling.BILINEAR,box=box))
        if not np.isfinite(h).all() or h.min()<-12000 or h.max()>9500:raise ValueError('Invalid terrain samples')
        step=span/256
        dz,dx=np.gradient(h,step);slope=np.hypot(dx,dz)
        light=np.clip((.73+.56*dx+.39*dz)/np.sqrt(1+slope*slope),.03,1)
        levels=[-9000,-100,-1,0,3,70,450,1200,2250,3000,4700,6000]
        colors=['09263b','0b546f','138fa1','6b9e97','d9c799','91a36b','6b8d57','698650','93815f','9d937e','babacf','f5f8ff']
        ramp=np.array([list(bytes.fromhex(c)) for c in colors])
        color=np.stack([np.interp(h,levels,v) for v in ramp.T],axis=-1)
        rel=h-np.mean(h);std=np.std(rel)
        tint=np.clip(rel/(6*max(1,std)),-.18,.18)
        pixels=np.uint8(np.clip(color*(.44+.75*light+tint)[:,:,None],0,255))
        Image.fromarray(pixels).save(folder/(key+'.jpg'),quality=94)
        (folder/(key+'.dem')).write_bytes(struct.pack('>i',span)+np.rint(h*2).astype('>i2').tobytes())
        center=h[64:193,64:193]
        void=float(bad[int(box[1]):math.ceil(box[3]),int(box[0]):math.ceil(box[2])].mean())
        info=dict(s,fallback=initial-z,void=round(void,6),span=span,zoom=z,spacing=round(units/256,3),minimum=round(float(h.min()),1),maximum=round(float(h.max()),1),std=round(float(std),2),slope99=round(float(np.percentile(slope,99)),2),altitude=round(float(center.max())+.14*span),speed=round(span*.028,2),flat=round(float((slope<.001).mean()),3))
        p.write_text(json.dumps(info,ensure_ascii=False))
        return info
    except Exception as e:
        print(key,str(e),flush=True);return None
if __name__=='__main__':
    with concurrent.futures.ThreadPoolExecutor(8) as pool:
        result=[]
        for item in pool.map(prepare,route):
            if item:
                if close:item['grade']='ABCDE'[sum(item['spacing']>limit for limit in (1,5,10,30))]
                result.append(item)
            if len(result)%50==0:print(len(result),'ready',flush=True)
    print(len(result),'/',len(route),flush=True)
    if len(result)!=len(route):sys.exit(1)
    (folder/'route.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')))
