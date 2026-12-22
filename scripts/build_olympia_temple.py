"""Olympia, historical exterior. Use build_heritage_monuments.py's environment.
OSM way 146770889 (© OpenStreetMap contributors, ODbL), longitudinal axis
7.3 degrees north of east. Column dimensions and order from
https://www.fhw.gr/olympics/ancient/en/topo_templeofzeus.html
"""
from build_heritage_monuments import Site, pi

s = Site()
stone, marble, shade = 'decaa6', 'f7ebd5', 'a08b71'
red, blue = '904535', '374958'
for i in range(3):
    s.block(0,0,0,.43*i,66.6-i*1.2,30.08-i*1.2,.43,stone)
base=1.29
def column(x,z):
    def flute(i,r):
        return r - (0,.045,.062,.045)[i%4]
    for j in range(10):
        y=base+j*.965
        r=1.125-.025*j
        s.ring(y,r,y+.945,r-.0245,stone if j%3 else 'e5d3b6',80,flute,centre=(x,z))
        s.ring(y+.945,r-.0245,y+.965,r-.025,shade,80,flute,centre=(x,z))
    y=base+9.65
    for h,r,H,R in [(0,.875,.12,.94),(.12,.94,.16,.90),(.16,.90,.27,1.07),(.27,1.07,.51,1.29)]:
        s.ring(y+h,r,y+H,R,marble,64,centre=(x,z))
    s.block(0,x,z,y+.51,2.65,2.65,.37,marble)

for i in range(13):
    for j in range(6):
        if i in (0,12) or j in (0,5):
            column((i-6)*5.1,(j-2.5)*4.96)
# Cell walls and recessed doorways
for sign in (-1,1):
    s.block(0,0,sign*7.3,base,46,1.04,10.53,shade)
    for k in (-1,1):
        s.block(0,sign*21,k*5,base,1,5,10.53,shade)
        column(sign*22.5,k*2.48)
    s.block(0,sign*20.7,0,base,.4,5.4,10.53,'493122')
    s.block(0,sign*21.2,0,base+8,.8,6.4,2.53,stone)
for y,w,d,h,c in [(11.82,63.7,27.3,1.35,stone),(13.17,64,27.6,.14,red),
                    (13.31,63.7,27.3,1.45,marble),(14.76,64.4,28,.19,blue),
                    (14.95,65.2,28.8,.48,marble)]:
    s.block(0,0,0,y,w,d,h,c)
for a,count,run,edge in [(0,24,61.2,13.65),(pi,24,61.2,13.65),
                          (pi/2,10,24.8,31.85),(-pi/2,10,24.8,31.85)]:
    for i in range(count+1):
        x=run*(i/count-.5)
        s.block(a,x,edge,13.31,.9,.12,1.45,blue)
        for k in (-1,0,1):
            s.block(a,x+k*.32,edge+.07,13.31,.12,.06,1.45,'637687')
        s.block(a,x,edge,12.98,1,.19,.14,blue)
# Gable fields, sloping marble roof and raised tile seams
for sign in (-1,1):
    x=sign*31.83
    s.panel([(x,15.43,sign*14),(x,15.43,-sign*14),(x,19.55,0),(x,19.55,0)],
            shade,[(0,0),(28,0),(14,4),(14,4)])
    for i in range(86):
        x=(i-42.5)*.76
        for w,lift,c in [(.76,0,'e7dac6'),(.085,.07,marble)]:
            pts=[(x+sign*u*w,19.55-4.3*v+lift,sign*14.6*v)
                 for u,v in [(-.5,1),(.5,1),(.5,0),(-.5,0)]]
            s.panel(pts,c,[(0,0),(w,0),(w,15),(0,15)])
            if lift:
                for j in [0,2]:
                    a,b=pts[j],pts[j+1]
                    s.panel([a,b,(b[0],b[1]-lift,b[2]),(a[0],a[1]-lift,a[2])],
                            stone,[(0,0),(w,0),(w,lift),(0,lift)])
s.block(0,0,0,19.48,65.4,.5,.3,marble)
s.export('olympia-517',False,limestone=True)
