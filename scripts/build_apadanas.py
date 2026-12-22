"""Open-roof architectural studies. See build_heritage_monuments.py for usage.
https://www.iranicaonline.org/articles/persepolis/
https://www.iranicaonline.org/articles/susa-iii-the-achaemenid-period/
Hall dimensions, column counts and orders are historical. Wall cut heights,
capital profiles, entablature beams, colours and room partitions interpretive.
"""
from math import pi, cos, sin
from build_heritage_monuments import Site

def build(susa):
    s=Site()
    half=54.5 if susa else 55
    inside=29 if susa else 30
    stone='bbab91' if susa else '9a948b'
    ash='625d55'
    wall='d1ac78' if susa else 'ccb294'
    glaze='25636e' if susa else '783d33'
    gold='d8aa52'
    base=.55 if susa else 2.8
    height=20 if susa else 19.5
    def block(x,z,y,w,d,h,c):
        s.block(0,x,z,y,w,d,h,c)
    block(0,0,0,2*half,2*half,base,stone)
    block(0,0,base-.12,2*half+.2,2*half+.2,.16,'cbbda6')
    def column(x,z,side=False,outer=False):
        def ring(y,r,Y,R,c,n=24,profile=None):
            s.ring(base+y,r,base+Y,R,c,n,profile,centre=(x,z))
        if outer:
            ring(.04,1.58,.22,1.58,ash)
            ring(.22,1.58,.9,1,stone)
        else:
            block(x,z,base+.04,2.92,2.92,.42,ash)
            block(x,z,base+.46,2.5,2.5,.44,stone)
        ring(.9,1.27,1.16,1.27,stone)
        ring(1.16,1.27,1.32,.95,ash)
        top=height-2 if side and not susa else height-4.9
        ring(1.32,.95,top,.72,stone,96,lambda i,r:r-.056*(i%2))
        ring(.045,1.97,.05,1.39,'918475')
        ring(top,.72,top+.28,1.03,gold)
        if top<height-3:
            ring(top+.28,1.26,top+1,.78,stone)
            ring(top+1,.78,top+1.72,1.22,stone)
            ring(top+1.72,1.22,top+1.85,1.22,ash)
            block(x,z,base+top+1.85,1.36,1.36,1.2,stone)
        # Paired protomes facing away from the beam saddle.
        for sign in [-1,1]:
            def oval(offset,dy,length,width,h,c,lateral=0):
                def point(i,j):
                    theta=i*pi/6
                    phi=(j-3)*pi/6
                    u=sign*(offset+length*cos(theta)*cos(phi))
                    v=lateral+width*sin(theta)*cos(phi)
                    return (x+(u if side else v),base+height+dy+h*sin(phi),z+(v if side else u))
                for i in range(12):
                    for j in range(6):
                        pts=[point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)]
                        s.panel(pts,c,[(X+Z,Y) for X,Y,Z in pts])
            oval(.88,-1.25,1.14,.68,.68,ash)
            oval(1.47,-.72,.55,.59,.89,stone)
            oval(1.94,-.87,.43,.42,.33,ash)
            for k in [-1,1]:
                oval(1.83,-.47,.1,.084,.087,ash,k*.39)
                if not (side and x>0 and not susa):
                    oval(1.45,.12,.13,.12,.43,gold,k*.45)
    # Paired heads straddle the timber lintel.
    pitch=(inside-4.8)/2.5
    grid=[(i-2.5)*pitch for i in range(6)]
    for x in grid:
        for z in grid:column(x,z)
        for edge in (39,49):
            column(x,-edge,outer=True)
            for sign in [-1,1]:column(sign*edge,x,True,True)
    # Expose all 36 columns through a roof cutaway.
    for z in [-39,-49]:
        block(0,z,base+height-.67,59,.74,.78,'604132')
    for sign in [-1,1]:
        for x in [39,49]:block(sign*x,0,base+height-.67,.74,59,.78,'604132')
    def masonry(x,z,w,d,h):
        block(x,z,base,w,d,h,wall)
        block(x,z,base+h,w+.16,d+.16,.36,glaze)
        block(x,z,base+h+.36,w+.2,d+.2,.12,gold)
    for sign in [-1,1]:
        for edge in [0,-1,1]:
            centre=0 if not edge else (inside+16)/2*(1 if edge>0 else -1)
            width=12 if not edge else inside-12
            masonry(centre,sign*(inside+2),width,4,5)
            masonry(sign*(inside+2),centre,4,width,5)
        for other in [-1,1]:
            size=half-32
            cx,cz=sign*(32+size/2),other*(32+size/2)
            h=6 if susa else 10
            for k in [-1,1]:
                masonry(cx+k*(size-3)/2,cz,3,size,h)
                masonry(cx,cz+k*(size-3)/2,size-3,3,h)
            masonry(cx,cz,2,size-4,3)
    if not susa:
        for angle in (pi,pi/2):
            for sign in [-1,1]:
                for i in range(28):
                    s.block(angle,sign*(32-.83*i),58,0,.83,6,(i+1)*.1,stone)
            s.block(angle,0,58,0,18.4,6,base,stone)
            for k in range(28):
                s.block(angle,(k-13.5)*.63,61.06,.4,.52,.12,1.9,ash)
    s.export('susa-1455' if susa else 'persepolis-114',False,limestone=True)

for susa in (False,True):build(susa)
