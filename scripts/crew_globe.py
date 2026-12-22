"""Shared orthographic Earth picker. Coordinates use east-positive longitude."""
import math
import threading
import unicodedata
from heritage_story import CATALOG, SPECIAL, OFFSET

STOPS = []
for item in CATALOG:
    lat,lon=map(math.radians,item["location"])
    index=SPECIAL.index(item["id"]) if item["id"] in SPECIAL else OFFSET+len(STOPS)-sum(x[0]<4 for x in STOPS)
    STOPS.append((index, item, math.sin(lat), math.cos(lat), lon))


class Globe:
    def __init__(self):
        self.lock=threading.RLock()
        self.lat,self.lon,self.zoom=math.radians(43.723),math.radians(10.395),0
        self.focus()

    def focus(self):
        s,c=math.sin(self.lat),math.cos(self.lat)
        index,item,*_=max(STOPS,key=lambda r:r[2]*s+r[3]*c*math.cos(r[4]-self.lon))
        levels=("Earth","Earth + Moon","Earth + Mars","Solar System")
        level=max(0,-math.floor(self.zoom+.5))
        name=item.get("component",item["name"])
        label=unicodedata.normalize("NFKD",name).encode("ascii","ignore").decode()
        self.state=dict(lat=self.lat,lon=self.lon,zoom=self.zoom,level=level,scale=levels[level],
                        index=index,name=name,location=item["location"],country=" / ".join(item["countries"]),
                        short=levels[level] if level else (label[:23]+"..." if len(label)>25 else label))

    def move(self,op,x,y):
        with self.lock:
            radius=161*2**max(0,self.zoom)
            if op=="Z":
                self.zoom=min(10,max(-3,self.zoom+x/100))
            elif op=="G":
                self.lon-=x/(radius*max(.12,math.cos(self.lat)))
                self.lat=max(-1.55,min(1.55,self.lat+y/radius))
            elif op=="K":
                if self.state["level"]:
                    self.zoom=min(0,self.zoom+1)
                elif math.hypot(x,y)<33:
                    return self.state["index"]
                else:
                    u,v=x/radius,-y/radius
                    if u*u+v*v>1:return
                    d=math.sqrt(max(0,1-u*u-v*v))
                    s,c=math.sin(self.lat),math.cos(self.lat)
                    self.lat=math.asin(max(-1,min(1,v*c+d*s)))
                    self.lon+=math.atan2(u,d*c-v*s)
                    self.zoom=min(10,self.zoom+1)
            else:
                raise ValueError
            self.lon=(self.lon+math.pi)%(2*math.pi)-math.pi
            self.focus()
