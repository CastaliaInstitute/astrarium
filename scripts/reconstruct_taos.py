"""Build closed exterior relief from the Taos GLBs decoded by decode_taos.mjs.
All lengths are in metres. Run with numpy, scipy, scikit-image and gltfpack.
Open Heritage 3D, Nolte Engineering / URC Ventures / CyArk,
DOI 10.26301/yva5-pc90, adapted under CC BY-NC-SA 4.0.
"""
import json, sys, subprocess, tempfile, struct
from pathlib import Path
import numpy as np
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
def save(f, p, c, t, alpha=None):
    pos = p.astype("<f4")
    color = np.c_[c, np.full(len(c), 255) if alpha is None else alpha * 255].astype(
        "u1"
    )
    idx = t.flatten().astype("<u4")
    blob = b""
    views = []
    acc = []
    for a, kind, ctype in [
        (pos, "VEC3", 5126),
        (color, "VEC4", 5121),
        (idx, "SCALAR", 5125),
    ]:
        acc.append(
            dict(bufferView=len(views), componentType=ctype, count=len(a), type=kind)
        )
        views.append(dict(buffer=0, byteOffset=len(blob), byteLength=a.nbytes))
        blob += a.tobytes()
    acc[0].update(min=pos.min(0).tolist(), max=pos.max(0).tolist())
    acc[1]["normalized"] = True
    d = dict(
        asset=dict(
            version="2.0",
            copyright="Open Heritage 3D / "
            + "Nolte Engineering, URC Ventures, CyArk, DOI 10.26301/yva5-pc90"
            + " / CC BY-NC-SA 4.0 / reconstructed exterior with inferred roofs and walls",
        ),
        scene=0,
        scenes=[dict(nodes=[0])],
        nodes=[dict(mesh=0)],
        meshes=[
            dict(
                primitives=[
                    dict(attributes=dict(POSITION=0, COLOR_0=1), indices=2, material=0)
                ]
            )
        ],
        materials=[
            dict(
                doubleSided=True,
                alphaMode="BLEND" if alpha is not None else "OPAQUE",
                pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=1),
            )
        ],
        buffers=[dict(byteLength=len(blob))],
        bufferViews=views,
        accessors=acc,
    )
    j = json.dumps(d).encode()
    j += b" " * (-len(j) % 4)
    open(f + ".glb", "wb").write(
        struct.pack("<4sIII4s", b"glTF", 2, len(blob) + len(j) + 28, len(j), b"JSON")
        + j
        + struct.pack("<I4s", len(blob), b"BIN\0")
        + blob
    )
    print(f, len(p), len(t), flush=True)


def reconstruct(file):
    node=json.loads(Path(file+'.json').read_text())
    buf=Path(file+'.raw').read_bytes()
    count=len(buf)//12
    p=np.frombuffer(buf,'<u2',count*4).reshape(-1,4)[:,:3]*node['scale']
    c=np.frombuffer(buf,'u1',offset=count*8).reshape(-1,4)[:,:3].astype(float)
    north='hlauuma' in file
    step=.12 if north else .16
    index=np.rint(p[:,[0,2]]/step).astype(int)+2
    h=np.zeros(index.max(0)+3,dtype='f')
    np.maximum.at(h,tuple(index.T),p[:,1])
    # Bridge breaks between wall returns and reconstruct unobserved roof decks.
    # A smaller kernel on the plaza face retains its offsets and setbacks.
    short=nd.grey_closing(h,size=9,mode='constant')
    span=nd.grey_closing(h,size=35,mode='constant')
    # Infill behind the measured face, without pushing the facade outwards.
    roof=nd.minimum_filter(span,size=9)
    h=np.maximum(short,roof)
    if not north:
        edge=np.minimum.outer(np.minimum(np.arange(h.shape[0]),np.arange(h.shape[0])[::-1]),np.minimum(np.arange(h.shape[1]),np.arange(h.shape[1])[::-1]))*step
        h*=np.clip((edge-1)/5,0,1)
        h[h<1.85]=0
    h=nd.median_filter(h,size=5)
    h=nd.grey_opening(h,size=4)
    h[h<.8]=0
    label,n=nd.label(h>0)
    h[np.bincount(label.ravel())[label]<90]=0
    # Extend walls to grade, round the adobe corners and seal the underside.
    y=np.arange(-2,int(h.max()/step)+4)*step
    solid=((y[None,:,None]<h[:,None,:])&(y[None,:,None]>=0)&(h[:,None,:]>0)).astype('f')
    field=nd.gaussian_filter(solid,(.85,.75,.85),mode='constant')
    v,t,_,_=marching_cubes(field,.5,spacing=(step,)*3,allow_degenerate=False)
    v-=2*step
    # Sample measured colours only near their original positions. Fade to the
    # local adobe palette on inferred surfaces instead of stretching doorways.
    d,i=cKDTree(p).query(v,k=4,workers=4)
    base=np.median(c,axis=0)
    if not north:base=base*1.22
    rgb=np.median(c[i],axis=1)
    w=np.exp(-(d[:,0]/.39)**2)[:,None]
    rgb=w*rgb+(1-w)*base
    # Fine irregularities of earthen plaster, including on interpolated faces.
    rng=np.random.default_rng(492)
    rgb*=rng.normal(1,.045,(len(v),1))
    rgb=np.clip(rgb*1.08+[2,1,0],0,255)
    with tempfile.TemporaryDirectory() as tmp:
        src=tmp+'/shell'
        save(src,v+node['translation'],rgb,t)
        subprocess.run(['gltfpack','-i',src+'.glb','-o',file[:-4]+'-solid.glb','-cc','-vp','15','-si','0.56'],check=True)
for file in sys.argv[1:]:reconstruct(file)
