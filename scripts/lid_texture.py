"""Rebuild the posterior of Met 27.3.559 and bake its two photographs."""
from pathlib import Path
import cv2
import numpy as np
from scipy import ndimage as nd
import trimesh, xatlas
from numba import njit
from skimage.measure import marching_cubes
from PIL import Image

root=Path(__file__).resolve().parents[1]/'artifacts/flito'
src=root/'lid-study'
out=root/'lid-texture'
out.mkdir(exist_ok=True)
mesh=trimesh.load(src/'refined.glb',force='mesh',process=False)

@njit(cache=True)
def raster(coords,values,faces,h,w):
    result=np.full((h,w,values.shape[1]),-1000.,np.float32)
    for i,j,k in faces:
        a,b=coords[i]
        c,d=coords[j]
        e,f=coords[k]
        det=(c-a)*(f-b)-(e-a)*(d-b)
        if abs(det)<1e-9: continue
        for y in range(max(0,int(min(b,d,f))),min(h,int(max(b,d,f))+1)):
            for x in range(max(0,int(min(a,c,e))),min(w,int(max(a,c,e))+1)):
                u=((x-a)*(f-b)-(y-b)*(e-a))/det
                v=((y-b)*(c-a)-(x-a)*(d-b))/det
                if u>=-1e-6 and v>=-1e-6 and u+v<=1.000001:
                    for t in range(values.shape[1]):
                        val=(1-u-v)*values[i,t]+u*values[j,t]+v*values[k,t]
                        if t==0 and val<result[y,x,0]:break
                        result[y,x,t]=val
    return result

def photograph(file,mask):
    a=cv2.imread(str(mask),-1)[:,:,3]>127
    y,x=np.where(a)
    scale=115/np.ptp(y)
    center=np.median(x[y>y.max()-25])
    img=cv2.imread(str(file))[:,:,::-1]
    # Extend clean interior colors over antialiased cutout boundaries.
    inside=nd.binary_erosion(a,iterations=3)
    img=img[tuple(nd.distance_transform_edt(~inside,return_distances=False,return_indices=True))]
    edges=np.array([(np.where(a[i])[0][[0,-1]]-center)*scale for i in range(y.max(),y.min()-1,-1)])
    return img,scale,center,y.max(),edges

front=photograph(src/'front.jpg',root/'thebes/544848.png')
side=photograph(src/'side.jpg',out/'side-mask.png')
def outline(photo,y):
    edges=photo[-1]
    return [np.interp(y,np.linspace(0,115,len(edges)),nd.gaussian_filter1d(col,2)) for col in edges.T]

def build():
    import open3d as o3d
    # Retain the anterior depth field. The unseen half is a succession of
    # half-ellipses, anchored at the centerline of the basal plug.
    step=.4
    x=np.arange(-72,72,step)[None,:]
    y=np.arange(-2,117,step)[:,None]
    vertices=mesh.vertices*1000
    depth=raster((vertices[:,:2]+[72,2])/step,vertices[:,2:3],mesh.faces,len(y),x.size)[:,:,0]
    valid=depth>-500
    left,right=outline(front,y)
    back,_=outline(side,y)
    radial=np.sqrt(np.clip(1-((2*x-left-right)/(right-left))**2,0,1))
    posterior=back*radial
    z=np.arange(-72,72,step,dtype=np.float32)
    solid=(z>=posterior[:,:,None])&(z<=depth[:,:,None])&valid[:,:,None]
    field=nd.gaussian_filter(solid.astype(np.float32),1.1)
    points,faces,_,_=marching_cubes(field,.5,allow_degenerate=False)
    points=points[:,[1,0,2]]*step-[72,2,72]
    m=o3d.geometry.TriangleMesh(o3d.utility.Vector3dVector(points),o3d.utility.Vector3iVector(faces))
    m=m.simplify_quadric_decimation(85000,boundary_weight=10).filter_smooth_taubin(4)
    m=trimesh.Trimesh(np.asarray(m.vertices),np.asarray(m.triangles))
    m=max(m.split(only_watertight=False),key=lambda t:t.area)
    m.fix_normals()
    m.vertices[:,1]-=m.bounds[0,1]
    m.vertices[:,1]*=115/m.extents[1]
    print('solid',m.extents,m.is_watertight,m.is_volume,len(m.faces),flush=True)
    assert m.is_volume
    m.export(out/'surface.ply')
    atlas=xatlas.Atlas()
    atlas.add_mesh(m.vertices.astype('f'),m.faces.astype('uint32'))
    opts=xatlas.PackOptions()
    opts.padding=6
    opts.resolution=1536
    atlas.generate(pack_options=opts)
    indices,faces,uv=atlas[0]
    np.savez(out/'unwrap.npz',indices=indices,faces=faces,uv=uv)
if __name__=='__main__' and not (out/'unwrap.npz').exists():build()

def bake():
    m=trimesh.load(out/'surface.ply',process=False)
    atlas=np.load(out/'unwrap.npz')
    ids,faces,uv=[atlas[k] for k in ('indices','faces','uv')]
    size=1536
    coords=uv.copy()
    coords[:,1]=1-coords[:,1]
    coords=coords*size-.5
    samples=raster(coords,np.asarray(m.vertices)[ids],faces,size,size)
    active=samples[:,:,0]>-500
    xyz=samples[active]
    x,y,z=xyz.T
    def sample(photo,horizontal):
        img,scale,center,bottom,_=photo
        return np.stack([nd.map_coordinates(ch,[bottom-y/scale,center+horizontal/scale],order=1,mode='nearest') for ch in img.transpose(2,0,1)],axis=1).astype('f')
    def visibility(horizontal,depth,axis,sign):
        pts=np.asarray(m.vertices)
        buf=raster((pts[:,[axis,1]]+[75,3])*4,sign*pts[:,[2 if axis==0 else 0]],m.faces,490,610)[:,:,0]
        nearest=nd.map_coordinates(buf,[(y+3)*4,(horizontal+75)*4],order=1)
        return np.clip(1-(nearest-depth)/4,0,1)
    def smooth(t):
        t=np.clip(t,0,1)
        return t*t*(3-2*t)
    # Camera at +Z for the front, -X for the profile. Mirror the profile
    # onto the unseen opposite flank. Use a broad feather over the temples.
    a=sample(front,x)
    b=sample(side,z)
    visible=visibility(x,z,0,1)
    sidevis=visibility(z,abs(x),2,-1)
    w=smooth((z-.38*abs(x)+3)/13)*smooth((z+2)/15)
    w=w*(.65+.35*visible)
    w+= (1-w)*(1-sidevis)*visible*smooth((z-10)/22)
    w=np.maximum(w,smooth((abs(x)-40)/9)*smooth((z+6)/12))
    rgb=a*w[:,None]+b*(1-w[:,None])
    # Continue the plain ceramic band across the hidden center, avoiding
    # repeated edge pixels on the rear and the underside of the stopper.
    left,_=outline(side,y)
    rear=smooth((-z-.86*abs(x))/23)
    # Use a softly varying clay field with fine grain from an undecorated
    # region. Do not repeat the bright studio reflection around the back.
    img,scale,center,bottom,_=side
    clay=img[135:270,243:301].astype("f")
    grain=clay-nd.gaussian_filter(clay,(2,2,0))
    col=(np.arctan2(x,-z)*58+65)/scale
    detail=np.stack([nd.map_coordinates(c,[y/scale,col],mode='reflect',order=1)
                     for c in grain.transpose(2,0,1)],axis=1)
    base=sample(side,left+30)
    rows=np.clip((y*2).astype(int),0,230)
    weight=np.bincount(rows,minlength=231)
    means=np.stack([np.bincount(rows,weights=c,minlength=231)/np.maximum(weight,1)
                    for c in base.T],axis=1)
    patch=nd.gaussian_filter1d(means,6,axis=0)[rows]+detail*.75
    rgb+=rear[:,None]*(patch-rgb)
    rgb[y<.4]=[95,50,31]
    image=np.zeros((size,size,3),np.uint8)
    image[active]=np.clip(rgb,0,255)
    image=image[tuple(nd.distance_transform_edt(~active,return_distances=False,return_indices=True))]
    texture=Image.fromarray(image)
    texture.save(out/'pottery.png')
    material=trimesh.visual.material.PBRMaterial(baseColorTexture=texture,metallicFactor=0,roughnessFactor=.95)
    visual=trimesh.visual.TextureVisuals(uv=uv,material=material)
    result=trimesh.Trimesh(m.vertices[ids]/1000,faces,vertex_normals=m.vertex_normals[ids],visual=visual,process=False)
    result.metadata.update(source='https://www.metmuseum.org/art/collection/search/544848',method='Two Met photographs. Rear inferred from outlines, mirrored flank, extrapolated ceramic texture.')
    result.export(out/'textured.glb')
    check=trimesh.load(out/'textured.glb',force='mesh',process=False)
    print('texture',check.visual.material.baseColorTexture.size,'dimensions',check.extents)
    check.merge_vertices(merge_tex=True,merge_norm=True)
    print('closed',check.is_volume)
    assert check.is_volume
if __name__=='__main__':bake()
