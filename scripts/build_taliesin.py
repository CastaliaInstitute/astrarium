"""Project USGS roof returns into OSM relation 17195732, preserving the court.
Run build_redwood_canopy.py 14964 and build_earthwork_grids.py --districts first.
"""
import json,sys,math,urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from shapely import Point,Polygon,box,contains_xy,get_parts,constrained_delaunay_triangles
import numpy as np
from scipy.ndimage import gaussian_filter,maximum_filter,median_filter,distance_transform_edt
out=Path(sys.argv[1])
file=Path('/tmp/masonry14964.osm')
if not file.exists():
    urllib.request.urlretrieve('https://api.openstreetmap.org/api/0.6/map?bbox=-90.074,43.138,-90.066,43.144',file)
t=ET.parse(file)
grid=json.loads((out/'districts.js').read_text().split(' = ')[1].strip(';\n'))['14964']
nodes={v.get('id'):((float(v.get('lon'))-grid['lon'])/grid['lonStep'],(grid['lat']-float(v.get('lat')))/grid['latStep']) for v in t.findall('node')}
def way(i):
    return [nodes[v.get('ref')] for v in t.find(f"way[@id='{i}']").findall('nd')]
shape=Polygon(way(406073696),[way(1249584717)])
a=np.fromfile(out/'district-14964.f32','<f4').reshape(1201,1201)[::-1]
a=a-a[600,600]
h=np.load('/tmp/ept-WI_12County_4_B22/14964.npy')[::-1]
# Isolate the roof from canopy and openings before filling small gaps.
z,x=np.mgrid[-40:81,-110:51]
base=a[z+600,x+600]
height=h[z+600,x+600]
top=base+height
within=contains_xy(shape,x,z)
valid=within & (height>1.7) & (top>3.3) & (top<10)
print('Observed cells',valid.sum(),'of',within.sum())
assert valid.sum()>.45*within.sum()
nearest=distance_transform_edt(~valid,return_distances=False,return_indices=True)
roof=gaussian_filter(median_filter(top[tuple(nearest)],3),.65)
points={}
def vertex(p):
    x,z=p
    y=max(roof[round(z)+40,round(x)+110],a[round(z)+600,round(x)+600]+2.1)
    return points.setdefault((round(x,3),round(z,3),round(float(y),2)),len(points))
# Use the exact perimeter of the clipped roof, including courtyard edges.
def perimeter(tris):
    edges=set()
    for i in range(0,len(tris),3):
        a,b,c=tris[i:i+3]
        for edge in [(a,b),(b,c),(c,a)]:
            if edge[::-1] in edges:edges.remove(edge[::-1])
            else:edges.add(edge)
    links=dict(edges)
    assert len(links)==len(edges)
    rings=[]
    while links:
        ring=[min(links)]
        while (v:=links.pop(ring[-1]))!=ring[0]:ring.append(v)
        rings.append(ring)
    assert len(rings)==2
    return rings

tris=[]
for z in range(-27,62):
    for x in range(-93,35):
        cell=box(x,z,x+1,z+1)
        if not shape.intersects(cell):continue
        for tri in get_parts(constrained_delaunay_triangles(shape.intersection(cell))):
            tris.extend(vertex(q) for q in tri.exterior.coords[:3])
rings=perimeter(tris)
# Tree estimates away from masonry. Keep the camera's east approach clear.
smooth=gaussian_filter(maximum_filter(h,3),1.2)
zz,xx=np.where((smooth==maximum_filter(smooth,9))&(smooth>9))
peaks=[]
clearance=shape.buffer(6)
for j,i in zip(zz,xx):
    x,z=int(i)-600,int(j)-600
    if math.hypot(x,z)>275 or clearance.contains(Point(x,z)):continue
    if 0<x<135 and -65<z<66:continue
    peak=float(h[j-2:j+3,i-2:i+3].max())
    if 9<peak<42:peaks.append([x,z,round(peak,1),round(min(6,peak*.21),1)])
print(len(points),len(tris)//3,len(peaks))
(out/'blocks-14964.json').write_text(json.dumps(dict(estate=[[17195732,1,list(points),rings,tris]],trees=peaks),separators=(',',':')))
