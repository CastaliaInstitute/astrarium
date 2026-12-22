"""Drape USGS first returns over mapped building footprints. Requires Shapely 2.1, NumPy, SciPy."""
import json, math, sys, urllib.request
from pathlib import Path
import xml.etree.ElementTree as ET
import numpy as np
from scipy.ndimage import gaussian_filter, maximum_filter, median_filter, distance_transform_edt
from shapely import Polygon,box,Point,contains_xy,constrained_delaunay_triangles,get_parts,union_all
out=Path(sys.argv[1])
grids=json.loads((out/'districts.js').read_text().split(' = ')[1].strip(';\n'))
for site,project,bbox in [('14965','CA_LosAngeles_1_B23','-118.2975,34.097,-118.291,34.103'),('14966','AZ_MaricopaPinal_1_2020','-111.849,33.603,-111.842,33.610')]:
    file=Path(f'/tmp/masonry{site}.osm')
    if not file.exists():urllib.request.urlretrieve('https://api.openstreetmap.org/api/0.6/map?bbox='+bbox,file)
    t=ET.parse(file)
    grid=grids[site]
    nodes={v.get('id'):((float(v.get('lon'))-grid['lon'])/grid['lonStep'],(grid['lat']-float(v.get('lat')))/grid['latStep']) for v in t.findall('node')}
    ways={v.get('id'):[nodes[n.get('ref')] for n in v.findall('nd')] for v in t.findall('way')}
    shapes={}
    for w in t.findall('way'):
        pts=ways[w.get('id')]
        if w.find('tag[@k="building"]') is not None and len(pts)>3 and pts[0]==pts[-1]:
            shapes[w.get('id')]=Polygon(pts)
    if site=='14965':shapes['6246565']=Polygon(ways['420183328'],[ways['420183334']])
    a=np.fromfile(out/f'district-{site}.f32','<f4').reshape(1201,1201)[::-1]
    a=a-a[600,600]
    h=np.load(f'/tmp/ept-{project}/{site}.npy')[::-1]
    blocks=[]; masks=[]
    for key,shape in shapes.items():
        if not shape.is_valid or shape.area<12 or shape.centroid.distance(Point(0,0))>180:continue
        l,b,r,u=shape.bounds
        x0,z0=math.floor(l)-1,math.floor(b)-1
        z,x=np.mgrid[z0:math.ceil(u)+2,x0:math.ceil(r)+2]
        height=h[z+600,x+600]
        roof=height+a[z+600,x+600]
        mask=contains_xy(shape,x,z)
        limit={'420183451':34,'420183425':21,'420183337':5.5}.get(key,14)
        valid=mask&(height>1.7)&(height<limit)
        print(site,key,round(shape.area),valid.sum(),mask.sum(),[round(i) for i in shape.bounds],np.round(np.percentile(height[mask],[20,50,90]),1))
        if not valid.any() or valid.sum()<.45*mask.sum():continue
        nearest=distance_transform_edt(~valid,return_distances=False,return_indices=True)
        surface=gaussian_filter(median_filter(roof[tuple(nearest)],3),.48)
        pts={}
        def vertex(pair):
            X,Z=pair
            i,j=round(X),round(Z)
            Y=max(surface[j-z0,i-x0],a[j+600,i+600]+1.8)
            return pts.setdefault((round(X,4),round(Z,4),round(float(Y),2)),len(pts))
        tris=[]
        for j in range(z0,math.ceil(u)):
            for i in range(x0,math.ceil(r)):
                cell=box(i,j,i+1,j+1)
                if not shape.intersects(cell):continue
                for tri in get_parts(constrained_delaunay_triangles(shape.intersection(cell))):
                    ids=[vertex(q) for q in tri.exterior.coords[:3]]
                    if len(set(ids))==3:tris.extend(ids)
        edges=set()
        for k in range(0,len(tris),3):
            A,B,C=tris[k:k+3]
            for edge in [(A,B),(B,C),(C,A)]:
                if edge[::-1] in edges:edges.remove(edge[::-1])
                else:edges.add(edge)
        links=dict(edges)
        assert len(links)==len(edges)
        rings=[]
        while links:
            ring=[min(links)]
            while (v:=links.pop(ring[-1]))!=ring[0]:ring.append(v)
            rings.append(ring)
        blocks.append([int(key),1,list(pts),rings,tris])
        masks.append(shape)
    clear=union_all(masks).buffer(4)
    smooth=gaussian_filter(h,1.3)
    zz,xx=np.where((smooth==maximum_filter(smooth,8))&(smooth>4))
    trees=[]
    for j,i in zip(zz,xx):
        X,Z=int(i)-600,int(j)-600
        if math.hypot(X,Z)>185 or clear.contains(Point(X,Z)):continue
        if site=='14965' and -80<X<35 and -15<Z<92:continue
        H=float(h[j-2:j+3,i-2:i+3].max())
        if 4<H<35:trees.append([X,Z,round(H,1),round(min(5,H*.24),1)])
    print(site,len(blocks),len(trees))
    (out/f'blocks-{site}.json').write_text(json.dumps(dict(estate=blocks,trees=trees),separators=(',',':')))
