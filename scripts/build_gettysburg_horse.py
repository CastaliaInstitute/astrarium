"""Blender 4.4 --background --factory-startup --python scripts/build_gettysburg_horse.py"""
from math import sin, cos, tau
from pathlib import Path
import struct
import bpy

# Coordinates are metres in the viewer's Y-up frame. Merge overlapping muscle
# volumes into one manifold surface before smoothing and simplifying.
points, faces = [], []
def rounded(rows):
    # Interpolate muscle sections before the voxel union. Retain the
    # measured stations and their extrema at the withers and croup.
    result = []
    for i in range(len(rows)-1):
        a,b,c,d = rows[max(0,i-1)],rows[i],rows[i+1],rows[min(i+2,len(rows)-1)]
        for j in range(5):
            t = j/5
            result.append(tuple(v + .5*t*((w-u) + t*((2*u-5*v+4*w-x) +
                                t*(3*(v-w)+x-u))) for u,v,w,x in zip(a,b,c,d)))
    return result + [rows[-1]]

def sweep(rows, axis='y', curved=False):
    start = len(points)
    n = 48 if curved else 24
    if curved:
        rows = rounded(rows)
    for j,(x,y,z,w,d) in enumerate(rows):
        for i in range(n):
            a = tau*i/n
            u, v = w*sin(a), d*cos(a)
            points.append((x+u,y+v,z) if axis=='z' else (x+u,y,z+v))
            if j:
                p, q = start+(j-1)*n+i, start+(j-1)*n+(i+1)%n
                faces.append((p,q,q+n,p+n))
    faces.extend([tuple(range(start,start+n)), tuple(range(len(points)-1,len(points)-n-1,-1))])


sweep([(0,y,z,w,h) for z,y,w,h in [
    (-1,1.34,.045,.1),(-.93,1.28,.22,.25),(-.8,1.28,.337,.364),
    (-.62,1.28,.357,.421),(-.45,1.275,.318,.373),(-.35,1.253,.305,.353),
    (-.16,1.215,.347,.386),(.12,1.208,.37,.421),(.34,1.247,.342,.431),
    (.49,1.284,.321,.435),(.67,1.24,.299,.342),(.786,1.25,.21,.254),(.83,1.24,.1,.145)]], 'z', curved=True)
sweep([(0,y,z,w,d) for y,z,w,d in [
    (1.23,.56,.24,.28),(1.49,.55,.278,.395),(1.65,.584,.225,.348),
    (1.8,.725,.178,.283),(1.976,.849,.141,.213),(2.088,.949,.133,.156),(2.169,1.03,.082,.083)]], curved=True)
sweep([(0,y,z,w,d) for z,y,w,d in [
    (.91,2.043,.07,.084),(1.02,2.015,.151,.197),(1.112,2,.173,.19),
    (1.211,1.993,.14,.139),(1.33,1.927,.11,.125),(1.447,1.848,.101,.112),
    (1.525,1.794,.119,.118),(1.615,1.765,.094,.084),(1.655,1.757,.056,.042)]], 'z')
for side in (-1,1):
    sweep([(side*x,y,z,w,d) for x,y,z,w,d in [
        (.082,2.118,1.013,.054,.058),(.096,2.196,1.044,.041,.055),(.123,2.321,1.08,.006,.012)]])
    for front in (True,False):
        muscle = [
            (.36,.565,.043,.051),(.53,.55,.055,.068),(.603,.549,.062,.062),(.74,.557,.066,.08),
            (.83,.551,.086,.11),(.957,.542,.106,.16),(1.135,.536,.135,.202),
            (1.32,.51,.153,.226),(1.49,.463,.133,.148),(1.59,.412,.066,.075)
        ] if front else [
            (.385,-.767,.053,.061),(.519,-.759,.065,.086),(.615,-.736,.076,.131),
            (.73,-.678,.089,.172),(.885,-.592,.12,.19),(1.03,-.59,.147,.272),
            (1.213,-.653,.174,.316),(1.43,-.653,.175,.267),(1.546,-.631,.121,.18)]
        foot = .57 if front else -.736
        shift = (.074 if front else -.087)*side
        sweep([(side*.182,y,z+shift*max(0,1-y),w,d) for y,z,w,d in [
            (0,foot+.05,.079,.109),(.087,foot+.029,.067,.084),(.122,foot+.006,.055,.066),
            (.173,foot-.016,.056,.065),(.216,foot-.023,.061,.071),(.283,foot-.02,.047,.052),*muscle]])

mesh=bpy.data.meshes.new("Horse")
mesh.from_pydata(points,[],faces)
obj=bpy.data.objects.new("Horse",mesh)
bpy.context.collection.objects.link(obj)
bpy.context.view_layer.objects.active=obj
obj.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode='OBJECT')
mesh.remesh_voxel_size=.013
bpy.ops.object.voxel_remesh()
for kind in ['SMOOTH','DECIMATE']:
    mod=obj.modifiers.new(kind,kind)
    if kind=='SMOOTH':
        mod.iterations=10
        mod.factor=.84
    else:
        mod.ratio=.17
    bpy.ops.object.modifier_apply(modifier=mod.name)
mesh=obj.data
mesh.calc_loop_triangles()
assert 1000<len(mesh.vertices)<65536
dest=Path(__file__).resolve().parents[1]/'parent-pwa/battles/horse.bin'
with dest.open('wb') as file:
    file.write(struct.pack('<II',len(mesh.vertices),len(mesh.loop_triangles)*3))
    for v in mesh.vertices:
        file.write(struct.pack('<hhh',*[round(x*10000) for x in v.co]))
    for tri in mesh.loop_triangles:
        file.write(struct.pack('<HHH',*tri.vertices))
print('Horse',len(mesh.vertices),len(mesh.loop_triangles))
