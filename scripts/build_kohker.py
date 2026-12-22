"""Prasat Prang exterior, metres. Same build environment as build_heritage_monuments.
https://whc.unesco.org/document/190173#page=34
OSM ways 995200574–580 and 378425773 (© OpenStreetMap contributors, ODbL).
Approximate terrace profiles, stonework, eastern stair damage and summit remains.
"""
from build_heritage_monuments import Site
import math
import random

r = random.Random(1667)
s = Site()
stone = ['918777','877f6c','988c76','827766','958672','877f72','777262']
trim = ['ada089','a99b87','9a907d']
# Individual stone courses, with a slight inward batter and projecting coping.
for tier, width in enumerate([64,52,41,31,23,16.4,14.5]):
    y = tier * 5
    s.block(0,0,0,y,width-1.32,width-1.32,4.98,'5a5042')
    for row in range(12):
        cap = row in (0,10,11)
        w = width - .071 * row + (.24 if row==11 else 0)
        h = 5 / 12
        for side in range(4):
            a = math.pi/2 * side
            u = -w/2
            while u < w/2:
                end = min(w/2, u + r.uniform(.62,1.45))
                if w/2 - end < .4: end = w/2
                # Overlap the ends of alternating courses at the corner.
                d = r.uniform(.85,.96)
                s.block(a,(end+u)/2,w/2-d/2+r.uniform(-.025,.025),y+row*h,
                        end-u-.009,d,h-.007,r.choice(trim if cap else stone))
                u = end
    s.block(0,0,0,y+4.05,width-.46,width-.46,.14,"51493d")
    # Stair climbs from the east. Show an incomplete run, not a modern walkway.
    far = [37,32,26,20.5,15.5,11.5,8.2][tier]
    near = width/2 - .45
    for j in range(20):
        x = far + (near-far)*j/20
        for k in range(-3,4):
            damage = r.random() * (1.1 if tier in (1,2,4) else .36)
            s.block(0,x,k*.82,y,(far-near)/20+.48,.83,max(.11,(j+1)*.25-damage) + (.38 if abs(k)==3 else 0),
                    r.choice(['716453','776951','5e5848','877f6c'] if abs(k)<3 else trim))
# Low fragmentary stone setting on the summit. No conjectural tower.
for i in range(4):
    for j in range(-4,5):
        s.block(i*math.pi/2,j*.86,3.74,35,.85,.84,r.uniform(.34,.53),r.choice(trim))
        if r.random()<.46:
            s.block(i*math.pi/2,j*.86,3.74,35.38,.82,.82,r.uniform(.19,.46),r.choice(stone))
s.export('kohker-1667',False,limestone=True)
