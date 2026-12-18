"""Bake clustered broadleaf crowns into the existing HY320 terrain chunks."""
import math
import random
import struct
from pathlib import Path

path = Path('player/projectorlauncher/src/main/assets/scene/terrain.bin')
header = struct.Struct('<iii4f')
vertex = struct.Struct('<9f')
rng = random.Random(934)
data = path.read_bytes()
offset = 4
chunks = []
crowns = []
seen = set()

def crown(x, y, z, radius, verts, indices):
    base = len(verts) // vertex.size
    height = rng.uniform(.63, 1.05) * radius
    phase = rng.uniform(0, math.tau)
    tint = rng.uniform(.86, 1.12)
    def add(nx, ny, nz):
        light = tint * (.72 + .39 * ny + .19 * nz - .22 * nx)
        verts.extend(vertex.pack(x+radius*nx, y+height*ny, z+radius*nz,
                                 nx, ny, nz, light*.9, light, light*.94))
    add(0, 1, 0)
    for ring, (r, h) in enumerate(((.68, .73), (1, .05), (.72, -.74))):
        for j in range(7):
            angle = phase + math.tau * (j + .35 * ring) / 7
            width = r * rng.uniform(.89, 1.12)
            add(math.cos(angle)*width, h + rng.uniform(-.14,.14), math.sin(angle)*width)
            a = base + 1 + ring*7 + j
            b = base + 1 + ring*7 + (j+1)%7
            if ring:
                indices.extend(struct.pack('<6I',a,b,a-7,b,b-7,a-7))
            else:
                indices.extend(struct.pack('<3I',base,b,a))

for _ in range(struct.unpack_from('<I',data)[0]):
    k,v,n,x,y,z,r = header.unpack_from(data,offset)
    end = offset + header.size + v*36 + n*4
    # The low-detail forest grid runs across the Sacred Cenote.
    # Remove intersecting triangles, including submerged grid cells.
    if k == 3 and math.hypot(x-94.8,z+526.2) < r+50:
        vb = data[offset+28:offset+28+36*v]
        ib = data[offset+28+36*v:end]
        def clear(i):
            px,_,pz = vertex.unpack_from(vb,i*36)[:3]
            return math.hypot((px-94.8)/33,(pz+526.2)/30) > 1.03
        kept = b''.join(struct.pack('<3I',*face) for face in struct.iter_unpack('<3I',ib)
                        if all(clear(i) for i in face))
        chunks.append(header.pack(k,v,len(kept)//4,x,y,z,r)+vb+kept)
    elif k != 12:
        chunks.append(data[offset:end])
    if k == 3:
        verts, indices = bytearray(), bytearray()
        for j in range(v):
            px,py,pz = struct.unpack_from('<3f',data,offset+28+36*j)
            if py < 1 or (px,pz) in seen:
                continue
            seen.add((px,pz))
            if math.hypot((px-94.8)/33,(pz+526.2)/30) < 1.17:
                continue
            near = min(math.hypot(px-cx,pz-cz) for cx,cz in
                       [(-227,175),(0,0),(96,-540),(130,-660)])
            if near > 174:
                continue
            for dx,dz in [(-3,-2),(3,2),(0,4)]:
                cx = px + dx + rng.uniform(-2,2)
                cz = pz + dz + rng.uniform(-2,2)
                if math.hypot(cx+226.765,cz-175.04) < 26:
                    continue
                crown(cx,py-rng.uniform(1,3),cz,rng.uniform(3.6,6.1),verts,indices)
        if indices:
            crowns.append(header.pack(12,len(verts)//36,len(indices)//4,x,y,z,r+16)+verts+indices)
    offset = end
assert offset == len(data) and crowns
chunks.extend(crowns)
path.write_bytes(struct.pack('<I',len(chunks))+b''.join(chunks))
print('Crown tiles',len(crowns),'bytes',sum(map(len,crowns)))
