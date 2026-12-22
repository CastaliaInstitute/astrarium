"""Metric gallery and sanctuary controls from OpenStreetMap contributors, ODbL."""
import math,sys,json,urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
source=Path('/tmp/angkor.osm')
if not source.exists():
    urllib.request.urlretrieve('https://api.openstreetmap.org/api/0.6/map?bbox=103.863,13.409,103.870,13.416',source)
tree=ET.parse(source)
lat,lon=13.412452,103.866935
nodes={v.get('id'):((float(v.get('lon'))-lon)*111195*math.cos(math.radians(lat)),(lat-float(v.get('lat')))*111195) for v in tree.findall('node')}
def measure(i):
    w=tree.find(f"way[@id='{i}']")
    x,z=zip(*(nodes[n.get('ref')] for n in w.findall('nd')))
    return [i,*[round(v,2) for v in ((max(x)+min(x))/2,(max(z)+min(z))/2,max(x)-min(x),max(z)-min(z))],int(w.find("tag[@k='height']").get('v'))]
data=dict(site='Angkor Wat',lat=lat,lon=lon,credit='OpenStreetMap contributors, ODbL',galleries=[measure(886790000+i) for i in range(451,469)],towers=[measure(i) for i in [886790393,886790399,886790410,886790417,886790444]],libraries=[measure(i) for i in (120320892,120320893,120324355,120324357)])
print(data['towers'],data['galleries'][6:10])
Path(sys.argv[1],'blocks-668.json').write_text(json.dumps(data))
