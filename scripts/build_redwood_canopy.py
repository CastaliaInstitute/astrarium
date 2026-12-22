"""Reduce USGS airborne lidar to canopy peaks in local metres. Requires laspy[lazrs], numpy, scipy and shapely."""
import json, math, sys, subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import laspy
import numpy as np
from scipy.ndimage import maximum_filter, gaussian_filter
surveys={'14967':('NY_NewYorkCity',0),'14965':('CA_LosAngeles_1_B23',0),'14966':('AZ_MaricopaPinal_1_2020',0),'14963':('WI_DaneCo_2017',0),'14964':('WI_12County_4_B22',0),'14961':('USGS_LPC_IL_4County_Cook_2017_LAS_2019',0),'14962':('USGS_LPC_IL_4County_Cook_2017_LAS_2019',0),'1496':('PA_WesternPA_1_2019',0),'134':('CA_NorthernCA_5_B22',-175),'1341':('CA_NorthernCA_5_B22',0),
         '151':('USGS_LPC_WA_Olympic_Peninsula_2013_LAS_2015',0),
         '150':('KY_FullState',210),'28':('WY_YellowstoneNP_3_2020',0),
         '354':('MT_Statewide_P2_5_2020',0)}
out=Path(sys.argv[1])
meta=json.loads((out/'parks.js').read_text().split(' = ')[1].strip(';\n'))

def fetch(key):
    path=cache/key.split('/')[-1]
    if not path.exists():
        subprocess.run(['curl','-fsSL','--retry','3',root+key,'-o',str(path)+'.part'],check=True)
        Path(str(path)+'.part').replace(path)
    return path
def read(key):
    data=laspy.read(fetch('ept-data/'+key+'.laz'),laz_backend=laspy.LazBackend.Lazrs)
    keep=(data.return_number==1)&~np.isin(data.classification,[7,9,18])
    return np.asarray(data.x)[keep],np.asarray(data.y)[keep],np.asarray(data.z)[keep]
for site in sys.argv[2:] or surveys:
    project,offset=surveys[site]
    root='https://s3-us-west-2.amazonaws.com/usgs-lidar-public/'+project+'/'
    cache=Path('/tmp/redwood-ept' if project=='CA_NorthernCA_5_B22' else '/tmp/ept-'+project)
    cache.mkdir(exist_ok=True)
    a,b,c,d,e,f=json.loads(fetch('ept.json').read_text())['bounds']
    tile=meta[site] if not site.startswith('1496') else json.loads((out/'districts.js').read_text().split(' = ')[1].strip(';\n'))[site]
    lat=math.radians(tile['lat'])
    x=6378137*math.radians(tile['lon'])
    y=6378137*math.asinh(math.tan(lat))
    scale=math.cos(lat)*6371008.8/6378137
    keys=[]
    def visit(level,i,j,k,tree):
        key=f'{level}-{i}-{j}-{k}'
        if key not in tree:return
        size=(d-a)/2**level
        if abs((a+(i+.5)*size-x)*scale-offset)>322+size*scale/2 or abs((b+(j+.5)*size-y)*scale)>322+size*scale/2:return
        if tree[key]==-1:tree=json.loads(fetch('ept-hierarchy/'+key+'.json').read_text())
        keys.append(key)
        if level<(15 if site in ("14964","14965","14966","14967") else 12 if site=="150" else 9 if site=="151" else 10):
            for m in range(8):visit(level+1,2*i+(m&1),2*j+(m>>1&1),2*k+(m>>2),tree)
    visit(0,0,0,0,json.loads(fetch('ept-hierarchy/0-0-0-0.json').read_text()))
    print(site,len(keys),flush=True)
    ground=np.fromfile(out/Path(tile['url']).name,'<f4').reshape(1201,1201)
    canopy=np.zeros_like(ground)
    with ThreadPoolExecutor(6) as pool:
        for X,Y,Z in pool.map(read,keys):
            i=np.rint((X-x)*scale).astype(int)+600
            j=np.rint((Y-y)*scale).astype(int)+600
            ok=(np.abs(i-600-offset)<322)&(np.abs(j-600)<322)
            i,j=i[ok],j[ok]
            h=Z[ok]-ground[j,i]
            np.maximum.at(canopy,(j,i),np.where((h>0)&(h<120),h,0))
    if site in ('14961','14962','14963','14964','14965','14966','14967'):
        np.save(cache/(site+'.npy'),canopy)
        continue
    # Omit buildings and their eaves from peak detection near visitor facilities.
    if site in ('150','28','1496'):
        import xml.etree.ElementTree as ET
        from shapely import Polygon, contains_xy
        bounds={'1496':'-79.4716,39.9033,-79.4645,39.9093','150':'-86.108,37.184,-86.099,37.191','28':'-110.833,44.457,-110.823,44.464'}
        osm=cache/'buildings.osm'
        if not osm.exists():
            subprocess.run(['curl','-fsSL','https://api.openstreetmap.org/api/0.6/map?bbox='+bounds[site],'-o',str(osm)],check=True)
        tree=ET.parse(osm)
        nodes={node.get('id'):((float(node.get('lon'))-tile['lon'])/tile['lonStep']+600,
                               (float(node.get('lat'))-tile['lat'])/tile['latStep']+600) for node in tree.findall('node')}
        for way in tree.findall('way'):
            if way.find("tag[@k='building']") is None:continue
            coords=[nodes[n.get('ref')] for n in way.findall('nd')]
            if len(coords)<4:continue
            area=Polygon(coords).buffer(2.0)
            x0,y0,x1,y1=[max(0,min(1201,int(q))) for q in area.bounds]
            yy,xx=np.mgrid[y0:y1+1,x0:x1+1]
            if x1>=1201 or y1>=1201:continue
            canopy[y0:y1+1,x0:x1+1][contains_xy(area,xx,yy)]=0
    if site=='151':
        import xml.etree.ElementTree as ET
        from shapely import Polygon, contains_xy
        river=cache/'river.osm'
        if not river.exists():
            subprocess.run(['curl','-fsSL','https://api.openstreetmap.org/api/0.6/relation/18774058/full','-o',str(river)],check=True)
        tree=ET.parse(river)
        nodes={node.get('id'):((float(node.get('lon'))-tile['lon'])/tile['lonStep']+600,
                               (float(node.get('lat'))-tile['lat'])/tile['latStep']+600) for node in tree.findall('node')}
        ways={w.get('id'):[nodes[n.get('ref')] for n in w.findall('nd')] for w in tree.findall('way')}
        area=Polygon(ways['1364059681'],[ways[w.get('ref')] for w in tree.findall("relation/member[@role='inner']")]).buffer(3)
        yy,xx=np.ogrid[:1201,:1201]
        canopy[contains_xy(area,xx,yy)]=0
    if site=='28':
        # Steam returns over the open mineral apron are not tree crowns.
        yy,xx=np.ogrid[-600:601,-600:601]
        canopy[xx**2+yy**2<85**2]=0
    island=site=='354'
    smooth=gaussian_filter(maximum_filter(canopy,3),.65 if island else 1.0)
    rows,cols=np.where((smooth==maximum_filter(smooth,5 if island else 7))&(smooth>(4 if island else 9)))
    peaks=[]
    for j,i in zip(rows,cols):
        r=math.hypot(i-600-offset,j-600)
        if r>310 or (island and (r>45 or ground[j,i]<=1367.5)):continue
        patch=canopy[j-3:j+4,i-3:i+4]
        h=float(np.percentile(patch[patch>0],95))
        radius=3+int(h*.071)
        area=canopy[j-radius:j+radius+1,i-radius:i+radius+1]
        width=min(radius,max(1.8,math.sqrt((area>.53*h).sum()/math.pi)))
        peaks.append([int(i-600),int(600-j),round(h,1),round(width,1)])
    np.save(cache/(site+'.npy'),canopy)
    if not peaks:raise ValueError('No peaks for '+site)
    print(site,len(peaks),np.percentile([p[2] for p in peaks],[25,50,90,100]),flush=True)
    assert peaks and np.isfinite(peaks).all()
    (out/f'blocks-{site}.json').write_text(json.dumps(dict(source=root+'ept.json',peaks=peaks),separators=(',',':')))
