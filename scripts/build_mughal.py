"""Site-relative survey controls. Source OpenStreetMap contributors, ODbL."""
from pathlib import Path
import math,sys,json,xml.etree.ElementTree as ET,urllib.request
for site,lat,lon,bbox in [(252,27.175025,78.042089,'78.039,27.170,78.045,27.177'),(232,28.593289,77.250648,'77.247,28.590,77.254,28.596')]:
    source=Path('/tmp/mughal%d.osm'%site)
    if not source.exists():
        urllib.request.urlretrieve('https://api.openstreetmap.org/api/0.6/map?bbox='+bbox,source)
    t=ET.parse(source)
    nodes={v.get('id'):[round((float(v.get('lon'))-lon)*111195*math.cos(math.radians(lat)),2),round((lat-float(v.get('lat')))*111195,2)] for v in t.findall('node')}
    def geom(i):return [nodes[n.get('ref')] for n in t.find(f'way[@id="{i}"]').findall('nd')][:-1]
    def box(i):
        x,z=zip(*geom(i))
        return [round(v,2) for v in ((max(x)+min(x))/2,(max(z)+min(z))/2,max(x)-min(x),max(z)-min(z))]
    taj=site==252
    ids=[375263821,375268420,375352705,375352706] if taj else [512999026,512999033,512999040,512999046]
    other=[376367510,376367511] if taj else [513005263,513005272,513005275,513005290,513005292,513005302,513020285,513020291]
    body=375377794 if taj else 80440820
    dome=383059882 if taj else 512999056
    data=dict(site=site,lat=lat,lon=lon,credit='OpenStreetMap contributors, ODbL',ways=[body,dome,*ids,*other],body=geom(body),dome=box(dome),corners=list(map(box,ids)),other=list(map(box,other)))
    print(site,data['dome'],data['corners'],data['other'][:2])
    Path(sys.argv[1],f'blocks-{site}.json').write_text(json.dumps(data))
