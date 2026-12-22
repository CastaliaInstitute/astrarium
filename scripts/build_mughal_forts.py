"""Export mapped centres, extents and wall paths in local metres, +Z south."""
import math,sys,json,urllib.request
from pathlib import Path
import xml.etree.ElementTree as ET
from shapely import LineString
for site,lat,lon,bbox,features in [
 (231,28.65588,77.238736,'77.234,28.650,77.246,28.662',dict(gate=80429907,market=80429800,drum=80429900,hall=80429794,private=80429830,khas=80429887,rang=80429915,mumtaz=80429815,delhi=120396374)),
 (251,27.178976,78.022541,'78.015,27.174,78.027,27.185',dict(hall=490103297,palace=803411492,tower=803411489,gate=490089675)),
 (255,27.094174,77.662879,'77.655,27.088,77.674,27.101',dict(gate=804141447,screen=804141448,tomb=785686341,main=804141444,north=804141445,south=804141446,court=457641578,mosque=236180491))]:
    src=Path('/tmp/fort%d.osm'%site)
    if not src.exists():urllib.request.urlretrieve('https://api.openstreetmap.org/api/0.6/map?bbox='+bbox,src)
    t=ET.parse(src)
    nodes={n.get('id'):(round((float(n.get('lon'))-lon)*111195*math.cos(math.radians(lat)),2),round((lat-float(n.get('lat')))*111195,2)) for n in t.findall('node')}
    def way(i):return [nodes[n.get('ref')] for n in t.find(f'way[@id="{i}"]').findall('nd')]
    def bounds(i):
        x,z=zip(*way(i))
        return [round(v,2) for v in ((min(x)+max(x))/2,(min(z)+max(z))/2,max(x)-min(x),max(z)-min(z))]
    walls={}
    if site==231:
        # Keep the exterior edge of each wall polygon.
        walls={320351009:way(320351009)[2:6],320353005:way(320353005)[8:13],490516122:way(490516122),973086029:way(973086029)}
    if site==251:walls={310318567:list(LineString(way(310318567)).simplify(1.6).coords)}
    data=dict(site=site,lat=lat,lon=lon,credit='OpenStreetMap contributors, ODbL',ways=features,buildings={k:bounds(i) for k,i in features.items()},walls=walls)
    print(site,data['buildings'])
    Path(sys.argv[1],f'blocks-{site}.json').write_text(json.dumps(data,separators=(',',':')))
