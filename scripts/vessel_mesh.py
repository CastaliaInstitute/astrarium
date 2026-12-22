import numpy as np
import json, struct

def export(out,photo,coords,idx,tex,N,key,credit):
    coords=np.array(coords,dtype='<f4')
    indices=np.array(idx,dtype='<u4').reshape(-1,3)
    faces=coords[indices]
    n=np.cross(faces[:,1]-faces[:,0],faces[:,2]-faces[:,0])
    normals=np.zeros_like(coords)
    for k in range(3):np.add.at(normals,indices[:,k],n)
    normals/=np.maximum(np.linalg.norm(normals,axis=1,keepdims=True),1e-10)
    assert np.isfinite(normals).all() and (N is None or normals[80*N,2]>0)
    binary=bytearray()
    views=[];attrs=[]
    for data,kind in [(coords,'VEC3'),(normals,'VEC3'),(np.array(tex,dtype='<f4'),'VEC2'),(indices.flatten(),'SCALAR')]:
        attrs.append(dict(bufferView=len(views),componentType=5125 if kind=='SCALAR' else 5126,count=len(data),type=kind))
        views.append(dict(buffer=0,byteOffset=len(binary),byteLength=data.nbytes))
        binary.extend(data.tobytes())
    attrs[0].update(min=coords.min(0).tolist(),max=coords.max(0).tolist())
    jpeg=photo.read_bytes()
    views.append(dict(buffer=0,byteOffset=len(binary),byteLength=len(jpeg)))
    binary.extend(jpeg);binary.extend(bytes(-len(binary)%4))
    model=dict(asset=dict(version='2.0',copyright=credit),
     scene=0,scenes=[dict(nodes=[0])],nodes=[dict(mesh=0)],meshes=[dict(primitives=[dict(attributes=dict(POSITION=0,NORMAL=1,TEXCOORD_0=2),indices=3,material=0)])],
     materials=[dict(doubleSided=True,pbrMetallicRoughness=dict(baseColorTexture=dict(index=0),metallicFactor=0,roughnessFactor=.94))],
     textures=[dict(source=0)],images=[dict(bufferView=4,mimeType='image/jpeg')],buffers=[dict(byteLength=len(binary))],bufferViews=views,accessors=attrs)
    s=json.dumps(model).encode()
    s+=b' '*(-len(s)%4)
    (out/f'study-{key}.glb').write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(s)+len(binary),len(s),b'JSON')+s+struct.pack('<I4s',len(binary),b'BIN\0')+binary)
    print(len(indices),'triangles',attrs[0]['max'])
