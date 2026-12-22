"""Bake local occlusion into a separate byte stream with Blender's mesh BVH.

Run after build_gettysburg_people.py. The source bundle stays unchanged.
"""
from math import cos, sin, sqrt
from pathlib import Path
from struct import unpack_from
from mathutils import Vector
from mathutils.bvhtree import BVHTree

folder = Path(__file__).resolve().parents[1] / 'parent-pwa/battles'
data = (folder / 'people.bin').read_bytes()
offset = 0
output = bytearray()
for shape in range(10):
    if shape < 9:
        offset += 4
    count, length = unpack_from('<II', data, offset)
    offset += 8
    vertices = [Vector(unpack_from('<hhh', data, offset+i*6)) / 10000 for i in range(count)]
    offset += count*9 + count % 2
    faces = [unpack_from('<HHH', data, offset+i*2) for i in range(0,length,3)]
    offset += length*2
    normals = [Vector((0,0,0)) for _ in vertices]
    for a,b,c in faces:
        n = (vertices[b]-vertices[a]).cross(vertices[c]-vertices[a])
        for j in (a,b,c):
            normals[j] += n
    bvh = BVHTree.FromPolygons(vertices,faces,all_triangles=True)
    samples = 54
    for point,normal in zip(vertices,normals):
        normal.normalize()
        tangent = normal.orthogonal().normalized()
        bitangent = normal.cross(tangent)
        blocked = 0
        # Cosine-weighted hemisphere, with the maximum distance limited to
        # facial creases and local spaces between fingers.
        for j in range(samples):
            r = sqrt((j+.5)/samples)
            t = 2.39996323*j
            direction = normal*sqrt(1-r*r)+r*(cos(t)*tangent+sin(t)*bitangent)
            distance = bvh.ray_cast(point+normal*.00016,direction,.034)[3]
            if distance is not None:
                blocked += 1-distance/.034
        output.append(round(255*(1-.84*blocked/samples)))
assert offset == len(data)
(folder/'occlusion.bin').write_bytes(output)
print(len(output),'baked vertices')
