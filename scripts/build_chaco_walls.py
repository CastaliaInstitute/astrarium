"""Build open masonry from OSM wall paths, with no invented interior partitions.
OpenStreetMap contributors, ODbL. Heights and thicknesses are illustrative.
"""
import json, math, sys, urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from shapely import LineString, Polygon, get_parts, constrained_delaunay_triangles

out = Path(sys.argv[1])
for key, name, bounds in [
    ('353','aztec','-108.00250,36.83250,-107.99650,36.83850'),
    ('3531','chaco','-107.9650,36.05765,-107.9582,36.06365')]:
    grid=json.loads((out/'districts.js').read_text().split(' = ')[1].strip(';\n'))[key]
    src=Path('/tmp/'+name+'.osm')
    if not src.exists():
        urllib.request.urlretrieve('https://api.openstreetmap.org/api/0.6/map?bbox='+bounds,src)
    t=ET.parse(src)
    nodes={v.get('id'):((float(v.get('lon'))-grid['lon'])/grid['lonStep'],
                        (grid['lat']-float(v.get('lat')))/grid['latStep']) for v in t.findall('node')}
    blocks=[]
    for w in t.findall('way'):
        tags={x.get('k'):x.get('v') for x in w.findall('tag')}
        way=int(w.get('id'))
        pts=[nodes[x.get('ref')] for x in w.findall('nd')]
        if key=='3531':
            if tags.get('barrier')!='wall' or min(math.hypot(*q) for q in pts)>105: continue
            # Taller surviving masonry along the back of the arc.
            height=1.25+2.4*max(0,min(1,(-LineString(pts).centroid.y-5)/36))
        elif way in (124914723,124914725,182794442,678875783):
            height={124914723:2.3,124914725:.7,182794442:3.4,678875783:.9}[way]
        else: continue
        solid=way==182794442
        shape=Polygon(pts) if solid else LineString(pts).buffer(.31,join_style=2,cap_style=3).segmentize(2)
        for poly in get_parts(shape):
            vertices={}
            def vertex(q):
                return vertices.setdefault((round(q[0],3),round(q[1],3),height),len(vertices))
            edges=[[vertex(q) for q in ring.coords[:-1]] for ring in [poly.exterior,*poly.interiors]]
            tris=[vertex(q) for tri in get_parts(constrained_delaunay_triangles(poly)) for q in tri.exterior.coords[:3]]
            blocks.append([way,1,list(vertices),edges,tris])
    print(key,len(blocks))
    (out/f'blocks-{key}.json').write_text(json.dumps(blocks,separators=(',',':')))
