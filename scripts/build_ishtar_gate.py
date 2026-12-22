"""Historical exterior, metres. Plan from Koldewey dimensions compiled at
https://history.babyloniantwins.com/records-site/records/ishtar_gatehouses
OSM 1229757678 and 1232744828 define the approach axis. © OpenStreetMap contributors.
Run as build_heritage_monuments.py. Relief silhouettes are schematic.
"""
from math import sin,cos,pi
from build_heritage_monuments import Site

s=Site()
blue,lapis,gold,ivory,shade='174c92','1f62ac','ffc253','fff0c2','102d58'
def box(x,y,z,w,h,d,c):
    s.block(0,x,z,y,w,d,h,c)

def border(x,y,z,w):
    for dy,h,c in [(0,.13,gold),(.13,.34,shade),(.47,.13,gold)]:
        box(x,y+dy,z,w,h,.07,c)
    n=round(w/.58)
    for i in range(n):
        u=x+w*((i+.5)/n-.5)
        for k in range(6):
            a=k*pi/3
            box(u+.09*cos(a),y+.26+.09*sin(a),z-.045,.082,.08,.04,ivory)
        box(u,y+.25,z-.05,.1,.1,.04,gold)

def animal(x,y,z,sign,dragon):
    c=gold if dragon else ivory
    # Tapered bands form the body, legs, horns, neck and curling tail.
    def line(points):
        for (u,v,r),(U,V,R) in zip(points,points[1:]):
            L=((U-u)**2+(V-v)**2)**.5
            dx,dy=(V-v)/L,(u-U)/L
            pts=[(x+sign*(a+dx*b),y+h+dy*b,z) for a,h,b in
                 [(u,v,r),(U,V,R),(U,V,-R),(u,v,-r)]]
            s.panel(pts,c,[(a,b) for a,b,_ in pts])
    line([(-.71,.63,.11),(-.55,.69,.25),(.04,.68,.22),(.43,.7,.26),(.56,.72,.17)])
    for a in [-.48,.38]:
        for t in [-1,1]:
            line([(a+t*.08,.67,.102),(a+t*.16,.3,.055),(a+t*.29,.06,.034),(a+t*.29+.1,.04,.038)])
    if dragon:
        line([(.4,.67,.16),(.61,.92,.1),(.54,1.25,.08),(.68,1.4,.09),(.99,1.39,.046)])
        line([(-.53,.71,.1),(-.97,.59,.045),(-1.44,1.05,.005)])
    else:
        line([(.36,.74,.21),(.61,.94,.16),(.8,.91,.14),(1.03,.82,.072)])
        line([(.7,1.01,.07),(.62,1.23,.04),(.7,1.4,.003)])
        line([(-.6,.76,.05),(-.95,.59,.025),(-1.04,.16,.04)])

def parapet(x,z,w,d,h):
    # Separate stone terrace surface from the glazed parapet trim.
    box(x,h+.012,z,w,.05,d,'b89262')
    for sign in [-1,1]:
        box(x,h-.23,z+sign*d/2,w+.28,.23,.28,gold)
        box(x+sign*w/2,h-.23,z,.28,.23,d,gold)
    for side in [-1,1]:
        for a,b in [(w,0),(d,1)]:
            n=round(a/1.32)
            for i in range(n):
                u=a*((i+.5)/n-.5)
                for j in range(3):
                    t=1-.26*j
                    box(x+(side*w/2 if b else u),h+j*.25,z+(u if b else side*d/2),
                        .45 if b else t,.25,t if b else .45,lapis)

def gate(z,width,depth,tower,projection,height):
    r=4.25
    spring=9
    back=z+depth
    for side in [-1,1]:
        # Recessed panels along the side elevations.
        n=round(depth/3)
        for j in range(n+1):
            box(side*width/2,0,z+.32+(depth-.64)*j/n,.42,height-.25,.62,lapis)
        for dy in [1.2,height-1.2,height-1.7]:
            box(side*width/2,dy,z+depth/2,.48,.14,depth,gold)
        w=width/2-r
        box(side*(r+w/2),0,z+depth/2,w,height,depth,blue)
        x=side*(r+.27+tower/2)
        front=z-projection
        box(x,0,front+projection/2,tower,height,projection,lapis)
        box(x,height,front+3.1,tower,3.65,6.2,lapis)
        parapet(x,front+3.1,tower,6.2,height+3.65)
        for level in [height-1.1,height+2.68]:
            border(x,level,front-.04,tower)
        for k in range(int((height-1.25)/2.4)):
            for col in [-1,1]:
                animal(x+col*tower*.23,.4+k*2.4,front-.035,-side,k%2)
        for col in [-1,0,1]:
            box(x+col*1.55,height+1.12,front-.028,.37,.79,.06,shade)
    # Real semicircular opening with continuous soffit and glazed archivolt.
    for i in range(48):
        a,b=i*pi/48,(i+1)*pi/48
        def pt(t,R,Z):return (R*cos(t),spring+R*sin(t),Z)
        def face(p,c):s.panel(p,c,[(x+Z,y) for x,y,Z in p])
        for Z in [z,back]:
            p,q=pt(a,r,Z),pt(b,r,Z)
            face([p,q,(q[0],height,Z),(p[0],height,Z)],blue)
        face([pt(a,r,z),pt(b,r,z),pt(b,r,back),pt(a,r,back)],shade)
        face([pt(a,r,z-.04),pt(b,r,z-.04),pt(b,r+.25,z-.04),pt(a,r+.25,z-.04)],gold)
    box(0,height-.34,z+depth/2,2*r,.34,depth,blue)
    border(0,height-1.1,z-.05,2*r+.5)
    for side in [-1,1]:box(side*(r+.125),0,z-.04,.25,spring,.09,gold)
    parapet(0,z+depth/2,width,depth,height)
gate(-19,28,9.68,6.2,2.05,16.5)
gate(0,32,22.05,9.05,4.09,21)
for side in [-1,1]:
    box(12*side,0,-4.66,2,10,9.32,blue)
    parapet(12*side,-4.66,2,9.32,10)
box(0,-.12,.5,8.5,.12,43.1,'bf946b')
s.export('ishtar-278',True)
