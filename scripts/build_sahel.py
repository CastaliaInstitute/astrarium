"""OpenStreetMap contributors, ODbL. Centre the sites on the mosque footprints."""
from pathlib import Path
import json,sys,gzip,math
from shapely import Polygon, STRtree,Point
# 2026-02-03 Microsoft Global ML Building Footprints, CDLA Permissive 2.0
tiles={119:("Mali","033311233","00009"),1268:("Niger","122201233","00058")}
def fill_gaps(osm):
    country,tile,part=tiles[site]
    cache=Path(f'/tmp/mali{site}.gz')
    if not cache.exists():
        urlretrieve(f'https://minedbuildings.z5.web.core.windows.net/global-buildings/2026-02-03/global-buildings.geojsonl/RegionName={country}/quadkey={tile}/part-{part}-4feead82-d499-422b-94cb-c036c212127a.c000.csv.gz',cache)
    scale=111195*math.cos(math.radians(lat))
    # Preserve mapped houses and the mosque courts. Ignore uncertain overlaps.
    mask=STRtree([Polygon(p.exterior).buffer(.5) for _,g,_ in osm for p in getattr(g,'geoms',[g]) if isinstance(p,Polygon)])
    additions=[]
    with gzip.open(cache) as f:
        for k,line in enumerate(f):
            d=json.loads(line)
            pts=d['geometry']['coordinates'][0]
            if abs(pts[0][0]-lon)>.0035 or abs(pts[0][1]-lat)>.0035:continue
            poly=Polygon([((x-lon)*scale,(lat-y)*111195) for x,y in pts]).buffer(0)
            if not 20<poly.area<1700 or poly.centroid.distance(Point(0,0))>245:continue
            if len(mask.query(poly,predicate='intersects')):continue
            additions.append((900000000000+site*1000000+k,poly,{'building':'yes','estimated':True,'roof:shape':'flat'}))
    print(site,'Microsoft additional buildings',len(additions))
    # Do not layer duplicate machine detections over each other.
    tree=STRtree([p for _,p,_ in additions])
    chosen=set()
    for k in sorted(range(len(additions)),key=lambda n:-additions[n][1].area):
        p=additions[k][1]
        if any(j in chosen and p.intersection(additions[j][1]).area>.04*p.area for j in tree.query(p)):continue
        chosen.add(k)
    return [item for k,item in enumerate(additions) if k in chosen]
from build_piazza_blocks import build
from xml.etree import ElementTree as ET
from urllib.request import urlretrieve
for site,lat,lon,feature in [(119,16.771627,-3.010087,6859531),(1268,16.974147,7.988348,322793854)]:
    src=Path(f'/tmp/masonry{site}.osm')
    bounds=f'{lon-.0045:.6f},{lat-.004:.6f},{lon+.0045:.6f},{lat+.004:.6f}'
    if not src.exists() or float(ET.parse(src).find('bounds').get('minlon'))>lon-(.0014 if site==1268 else .0025):
        urlretrieve('https://api.openstreetmap.org/api/0.6/map?bbox='+bounds,src)
    build(site,lat,lon,bounds,[],1,fill_gaps)
    target=Path(sys.argv[1])/f'blocks-{site}.json'
    data=json.loads(target.read_text())
    mosque=next(b for b in data if b[0]==feature)
    print(mosque[2][:4],len(mosque[3]))
    target.write_text(json.dumps(dict(mosque=mosque,blocks=[b for b in data if b!=mosque]),separators=(',',':')))
