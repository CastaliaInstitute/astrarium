# /// script
# requires-python = ">=3.11"
# dependencies = ["trimesh>=4.10", "numpy", "shapely>=2.1", "scipy","pyproj"]
# ///
"""Build a metric study model from the local ODbL way extract. Run with uv run."""
from pathlib import Path
import json, math, gzip
import numpy as np
from pyproj import Transformer
from shapely import Polygon, LineString, Point, box, union_all, contains_xy, prepare, constrained_delaunay_triangles
import trimesh as tm

root=Path(__file__).resolve().parents[1]
out=root/'artifacts/chichen'
out.mkdir(exist_ok=True)
source=json.loads((root/'models/chichen/grounds.json').read_text())
project=Transformer.from_crs(4326,'+proj=aeqd +lat_0=20.68274 +lon_0=-88.56865 +datum=WGS84 +units=m',always_xy=True)
ways={i:(tags,np.array(project.transform(*np.array(p).T)).T) for i,tags,p in source['ways']}
rng=np.random.default_rng(483)
bounds=box(-650,-590,650,910)
scene=tm.Scene()
stats={}
def rgb(c):return np.array(list(bytes.fromhex(c)),float)
def emit(name,v,f,col):
    v=np.asarray(v,float)
    mesh=tm.Trimesh(vertices=np.column_stack([v[:,0],v[:,2],-v[:,1]]),faces=np.asarray(f),process=False)
    mesh.visual.vertex_colors=np.broadcast_to((np.clip(np.asarray(col)/255,0,1)**1.8*255).astype('uint8'),(len(v),3))
    scene.add_geometry(mesh,node_name=name,geom_name=name)
    stats[name]=[len(mesh.faces),mesh.bounds.round(3).tolist()]
def patches(name,areas):
    verts=[];colors=[]
    for shape,z,c in areas:
        for tri in constrained_delaunay_triangles(shape).geoms:
            pts=list(tri.exterior.coords)[:3]
            a,b,d=pts
            if (b[0]-a[0])*(d[1]-a[1])<(d[0]-a[0])*(b[1]-a[1]):pts.reverse()
            verts.extend((x,y,z) for x,y in pts)
            colors.extend([rgb(c)]*3)
    if verts:emit(name,verts,np.arange(len(verts)).reshape(-1,3),colors)
def footprint(i):return Polygon(ways[i][1]).buffer(0)
def center(i):return np.array(footprint(i).centroid.coords[0])
def rotation(deg):
    a=np.deg2rad(deg);return np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]])
# The mesh is Z-up while modelling, then converted once to glTF's Y-up convention.
holes=[];clear=[];roads=[];woods=[]; lawns=[]
for i,(tag,p) in ways.items():
    if tag.get('natural')=='wood':woods.append(footprint(i))
    if tag.get('natural')=='grassland' or tag.get('landuse')=='grass':lawns.append(footprint(i))
    if tag.get('historic')=='ruins' or 'building' in tag:clear.append(footprint(i).buffer(2))
    if 'highway' in tag:
        k=tag['highway']
        width={'primary':11,'tertiary':7,'service':5,'residential':6,'unclassified':5}.get(k,2.1)
        if i==949472521:width=7
        road=LineString(p).buffer(width/2,quad_segs=3).intersection(bounds)
        if not road.is_empty:
            clear.append(road.buffer(2.3))
            roads.append((road,.04 if width>4 else .02,'777873' if width>4 and i!=949472521 else 'd4bb90'))

def cenote(i,name,depth,radius):
    # Periodic contours preserve the angular shoreline while constraining the rim span.
    c=center(i)
    p=ways[i][1][:-1]-c
    a=np.arctan2(p[:,1],p[:,0]); order=np.argsort(a)
    n=240;theta=np.arange(n)*2*np.pi/n
    radius0=np.interp(theta,a[order],np.linalg.norm(p,axis=1)[order],period=2*np.pi)
    unit=np.c_[np.cos(theta),np.sin(theta)]
    radius0=sum(np.roll(radius0,j) for j in range(-4,5))/9
    radius0*=2*radius/np.ptp((unit*radius0[:,None])[:,0])
    raw=radius0+.26*np.sin(theta*17)+.17*np.sin(theta*51)
    raw*=2*radius/np.ptp((unit*raw[:,None])[:,0])
    outline=Polygon(c+unit*raw[:,None])
    holes.append(outline);clear.append(outline.buffer(1.8))
    z=np.array([.02,-.42,-1.2,-2.1,-3.6,-4.4,-5,-6.25,-8,-8.6,-10,-11.7,-12.4,-12.85,-14.6,-15.1,-15.8,-17,-18.5,-19.7,-20,-21.2,-22,-23])*depth/22
    offset=[0,-.15,.32,.43,-.28,.19,.86,1.3,1.1,.54,1.9,2.45,1.38,.89,.74,.92,.35,.29,1.06,.76,.2,.33,.22,.21]
    verts=[];colors=[];faces=[]
    for j,(h,delta) in enumerate(zip(z,offset)):
        r=raw+delta+.35*np.sin(6*theta+j*.28)+.12*rng.normal(size=n)
        if not j:r=raw
        for k,xy in enumerate(c+r[:,None]*unit):
            hz=h if j in (0,len(z)-1) else h+.24*math.sin(theta[k]*5+j*.24)+rng.uniform(-.07,.07)
            verts.append([*xy,hz])
            tint=rgb('b9aa88' if j<8 else '918974' if j<17 else '656c5d')
            if j in (2,6,10,11,17,21):tint*=.64
            colors.append(tint*rng.uniform(.77,1.18))
            if j:
                b=(j-1)*n+k; nxt=(j-1)*n+(k+1)%n
                faces.extend([[b,nxt,nxt+n],[b,nxt+n,b+n]])
    emit(name+' | limestone',verts,faces,colors)
    v=[[*c,-depth]];cols=[rgb('50968c')];f=[]
    for j,s in enumerate([.25,.52,.72,.88,1,1.14]):
        for k,xy in enumerate(c+unit*(raw*s)[:,None]):
            v.append([*xy,-depth])
            cols.append(rgb('559989')*(1-.69*s**2)*rng.uniform(.99,1.01))
            b=1+j*n+k; nxt=1+j*n+(k+1)%n
            f.extend([[b-n,b,nxt],[b-n,nxt,nxt-n]] if j else [[0,b,nxt]])
    emit(name+' | water',v,f,cols)
    return c
sink=cenote(49475768,'Cenote Sagrado',22,30)
cenote(49475784,'Xtoloc',8,26)
clear.append(Point(sink+[0,-37]).buffer(21))
# Approximated stone terrace at the south lip in the supplied oblique reference.

cuts=union_all(holes)
patches('Yucatan | ground',[(bounds-cuts,-.03,'778458')])
patches('Clearing',[(union_all(lawns).intersection(bounds)-cuts,-.012,'9d9d65'),(Point(sink+[0,-39]).buffer(20)-cuts,-.01,'cbb993')])
patches('Paths and roads',[(p-cuts,z,c) for p,z,c in roads])
base=tm.creation.box()
class Masonry:
    def __init__(self,name,origin,angle):
        self.name=name;self.c=np.array(origin);self.R=rotation(angle)
        self.v=[];self.f=[];self.col=[]
    def block(self,x,y,z,w,l,h,taper=0,c='ccba98',turn=0):
        # Each face gets its own normal for crisp edges.
        pts=base.vertices[base.faces].reshape(-1,3).copy()
        upper=pts[:,2]>0
        pts*=np.array([w,l,h])
        pts[upper,:2]*=[1-2*taper/w,1-2*taper/l]
        pts[:,:2]=(pts[:,:2]@rotation(turn).T+[x,y])@self.R.T+self.c
        pts[:,2]+=z+h/2
        self.f.extend(len(self.v)+np.arange(len(pts)).reshape(-1,3))
        self.v.extend(pts)
        self.col.extend(rgb(c)[None,:]*np.where(upper[:,None],1,.81)*rng.uniform(.91,1.035))
    def finish(self):emit(self.name,self.v,self.f,self.col)
def pyramid(i,name,w,h,tiers,angle,sides):
    m=Masonry(name,center(i),angle)
    rise=h/tiers;run=w*.36
    for j in range(tiers):
        width=w-2*run*j/tiers
        m.block(0,0,rise*j,width,width,rise,.39*run/tiers)
        m.block(0,0,rise*(j+1)-.25,width-.88*run/tiers,width-.88*run/tiers,.26,c='b6a482')
    count=91 if i==991787521 else 44
    for face in sides:
        for j in range(count):
            d=w/2+3.5-(run+1.6)*(j+.5)/count
            x,y=rotation(face)@[0,d]
            tip=h*(j+1)/count
            m.block(x,y,0,w*.15,(run+1.6)/count+.004,tip,turn=face)
            for side in [-1,1]:
                u,v=rotation(face)@[side*w*.084,d]
                m.block(u,v,0,w*.018,(run+1.6)/count+.005,tip+.52,c='dfcfac',turn=face)
    if i==991787521:
        # Recessed courses help distinguish the nine sloping terraces.
        for j in range(tiers):
            half=w/2-run*j/tiers
            m.block(0,0,j*rise+rise-.47,2*half-1.21,2*half-1.21,.14,c='887758')
        m.block(0,0,h,12.2,10.6,4.7,c='bda784')
        for x in [-2.5,0,2.5]:m.block(x,5.32,h,1.91,.14,3.9,c='322b22')
        for sign in [-1,1]:m.block(sign*6.12,0,h,.15,2.6,3.65,c='352d23')
        for j in range(3):m.block(0,0,h+4.7+j*.43,13.1-j*.35,11.6-j*.35,.433)
    else:
        for x in range(-5,6,2):
            for y in [-4,1,5]:m.block(x,y,h,.83,.83,2.9)
    m.finish()
pyramid(991787521,'El Castillo',55.3,24,9,-24,[0,90,180,270])
pyramid(99995083,'Templo de los Guerreros',39,12,4,-20,[90])
pyramid(49475777,'El Osario',29,8,4,-18,[0,90,180,270])
m=Masonry('Cenote | south terrace study',sink+[0,-35],-8)
m.block(0,0,.01,18,7,.37,c='b1a18d')
for u in (-8,8):m.block(u,0,.38,.8,6,.78,c='aa9574')
for u in range(-7,8):m.block(u,2.7,.38,.96,.82,rng.uniform(.4,1.1))
m.finish()
m=Masonry('Gran Juego de Pelota',center(49475769),-16)
for sign in [-1,1]:
    m.block(sign*21,0,0,13,101,7.6)
    m.block(sign*21,0,7.6,14,102,.62)
    m.block(0,sign*75,0,58,13,3.1,.9)
    m.block(0,sign*75,3.1,16,8,3.5)
    m.block(0,sign*75,6.6,17,9,.45)
    m.block(0,sign*70,3.2,7,2,2.6,c='493e30')
m.finish()
m=Masonry('Grupo de las Mil Columnas',center(99995083),-20)
columns=footprint(161293691)
for x in np.arange(-70,122,3.75):
    for y in np.arange(-180,40,3.75):
        q=Point(m.c+m.R@[x,y])
        if columns.contains(q) and (abs(x)>22 or y<-22):
            m.block(x,y,0,.98,.98,rng.uniform(1.8,3.8))
m.finish()
for i,(tag,p) in ways.items():
    if i in [991787521,99995083,49475777,49475769,161293691,161293709,1219202221,49475772]:continue
    if not (tag.get('historic')=='ruins' or 'building' in tag):continue
    poly=footprint(i)
    if not bounds.contains(poly) or poly.area<6:continue
    if poly.centroid.y>707 and poly.centroid.x>20:continue
    corners=np.array(poly.minimum_rotated_rectangle.exterior.coords)
    d=corners[1]-corners[0];w=np.linalg.norm(d);l=np.linalg.norm(corners[2]-corners[1])
    m=Masonry(tag.get('name',str(i)),poly.centroid.coords[0],np.degrees(np.arctan2(d[1],d[0])))
    if i==49475778:
        m.block(0,0,0,59,50,5,2)
        m.block(0,0,5,29,28,4,1)
        for j in range(16):
            m.block(0,0,9,12,1.76,8,turn=j*11.25)
    elif tag.get('historic')=='ruins':
        if i==49475776:
            m.block(0,0,0,w,l,1.2)
            for x in np.arange(-w*.45,w*.46,4):
                for y in [-l*.42,l*.42]:m.block(x,y,1.2,.9,.9,3.2)
        else:
            m.block(0,0,0,w,l,1.4,.45)
            m.block(0,0,1.4,w*.84,l*.84,1.3,.25)
    else:
        m.block(0,0,0,w,l,4,c='bbb3a0')
    m.finish()

# MM74 reference point, historical strip alignment inferred from the long service corridor.
airport=np.array(project.transform(-88.566817,20.689730))
strip=Polygon(np.array([[-400,-14],[400,-14],[400,14],[-400,14]])@rotation(-14).T+airport)
patches('MM74 | inferred former strip',[(strip,.09,'928878')])
clear.append(strip.buffer(13))
# Build a continuous polyline through the published footways, including the short spur to the rim.
rim=ways[49475801][1]
approach=ways[1529240713][1]
cross=ways[659613390][1]
causeway=ways[949472521][1]
print('Approach',approach,'cross',cross,'rim',rim,'causeway',causeway)
route=np.vstack([airport,[183,743],[148,723],approach,cross,rim[1:],rim[-2::-1],causeway[1:],[27,126],[22,101],[20,79]])
route=route[np.r_[True,np.linalg.norm(np.diff(route,axis=0),axis=1)>.1]]
walk=LineString(route)
print('rim distance',sink,walk.distance(Point(sink)), 'length',walk.length)
clear.append(walk.buffer(5.6))
patches('Walk | links',[(walk.buffer(1.6).difference(cuts),.07,'cdb892')])
clear.extend([box(-173,-58,105,153),footprint(49475769).buffer(6),box(-115,704,230,889)])
# Fill gaps in mapped land cover outside cleared plazas. These are not surveyed trees.
for i in [49475777,49475778,49475779,49475785,49475786,49475787,103150085,1458862275]:
    clear.append(footprint(i).buffer(9))
clear.extend([box(37,-209,285,96),box(-395,-75,-172,75),strip.buffer(19)])
canopy=union_all(woods+[box(-685,-590,679,126)]).intersection(bounds).difference(union_all(clear+lawns))
prepare(canopy)
# Crowns in separate LOD groups, with dense irregular limestone-rim vegetation.
def grove(step,near,subdivision,name):
    x,y=np.meshgrid(np.arange(-650,650,step),np.arange(-590,910,step))
    x=x.ravel()+rng.uniform(-.42,.42,x.size)*step;y=y.ravel()+rng.uniform(-.42,.42,y.size)*step
    detail=np.hypot(x-sink[0],y-sink[1])<109
    where=contains_xy(canopy,x,y)&(detail if near else ~detail)
    xy=np.c_[x[where],y[where]]
    count=len(xy)
    h=rng.uniform(7,17,count)
    radius=rng.uniform(.62,1.01,count)*step
    shape=tm.creation.icosphere(subdivisions=subdivision)
    def batch(shape,pos,size,tint,depth,shade):
        verts=shape.vertices
        p=verts[None,:,:]*size[:,None,:]
        p*=rng.uniform(1-depth,1+depth,(*p.shape[:2],1))
        p+=pos[:,None,:]
        indices=shape.faces[None,:,:]+np.arange(count)[:,None,None]*len(verts)
        color=tint[:,None,:]*np.maximum(.22,1+shade*verts[None,:,2,None])*rng.uniform(.79,1.11,(count,len(verts),1))
        return p.reshape(-1,3),indices.reshape(-1,3),color.reshape(-1,3)
    tint=np.array([rgb(c) for c in ['3d5843','536b41','5a7047','365744','476749','607344','4d6440']])[rng.integers(0,7,count)]
    def chunks(label,v,f,c):
        step_m=55 if near else 165
        group=np.floor((xy+[660,605])/step_m).astype(int)
        groups=group[:,0]*100+group[:,1]
        n=len(v)//count
        for g in np.unique(groups):
            take=groups==g
            indices=f.reshape(count,-1,3)[take]%n
            indices+=np.arange(take.sum())[:,None,None]*n
            emit(label+'_'+str(g),v.reshape(count,n,3)[take].reshape(-1,3),indices.reshape(-1,3),c.reshape(count,n,3)[take].reshape(-1,3))
    chunks(name,*batch(shape,np.c_[xy,h*.65],np.c_[radius,radius,h*.43],tint,.19,.46))
    if near:
        for n in range(3):
            spread=xy+rng.uniform(-3.5,3.5,xy.shape)
            chunks('Understory '+str(n),*batch(tm.creation.icosphere(subdivisions=1),np.c_[spread,h*.78],np.c_[radius*.7,radius*.67,h*.29],tint,.31,.42))
    trunk=tm.creation.cylinder(radius=1,height=1,sections=6)
    chunks(name+' | trunks',*batch(trunk,np.c_[xy,h*.31],np.c_[radius*.064,radius*.064,h*.64],np.tile(rgb('554536'),(count,1)),.04,.25))
grove(10.2,False,1,'Forest')
grove(5.1,True,2,'Cenote canopy')
scene.metadata.update({'attribution':source['credit'],'units':'metres','projection':'AEQD at 20.68274, -88.56865. East +X, north -Z, up +Y.'})
glb=scene.export(file_type='glb',include_normals=False)
(out/'chichen-itza.glb').write_bytes(glb)
(out/'chichen-itza.glb.gz').write_bytes(gzip.compress(glb,compresslevel=5,mtime=0))
def world(points):return np.round(np.array(points)*[1,-1],3).tolist()
meta=dict(airport=world(airport),cenote=world(sink),temple=world(center(991787521)),walk=world(route),rim=world(rim[-1]),distance=round(walk.length,2),credit=source['credit'])
(out/'route.json').write_text(json.dumps(meta,ensure_ascii=False))
(out/'dimensions.json').write_text(json.dumps(stats,indent=1,ensure_ascii=False))
print(len(glb),len(scene.geometry))
