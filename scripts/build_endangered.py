"""Generate Atlas wildlife GLBs. Python 3 + NumPy. X forward, Y up."""
from pathlib import Path
import json, struct, math
import numpy as np

OUT = Path(__file__).resolve().parents[1]/'parent-pwa/endangered/models'
OUT.mkdir(exist_ok=True)
black, white, cream = '20202a','fff8ea','ffdfac'

class Animal:
    def __init__(self):
        self.nodes, self.pivots, self.motion, self.faces = [], [], [], []
        self.bone('Spine',(0,0,0))

    def bone(self,name,p,axis=2,amount=0,phase=0,parent=0):
        i=len(self.nodes)
        offset=np.subtract(p,self.pivots[parent]).tolist() if i else list(p)
        self.nodes.append(dict(name=name, translation=offset))
        self.pivots.append(p)
        if i: self.nodes[parent].setdefault('children',[]).append(i)
        if amount: self.motion.append((i,axis,amount,phase))
        return i

    def loft(self,rings,color,j=0,n=12,blend=None):
        # Rings are (x, center y, vertical radius, lateral radius, center z).
        rows=[]
        for x,y,h,w,*z in rings:
            rows.append([(x,y+h*math.cos(t), (z or [0])[0]+w*math.sin(t))
                         for t in [k*math.tau/n for k in range(n)]])
        for a,b in zip(rows,rows[1:]):
            for k in range(n):
                c=color(k,n) if callable(color) else color
                for tri in [(a[k-1],a[k],b[k]),(a[k-1],b[k],b[k-1])]:
                    self.faces.append((tri,c,j,blend))

    def oval(self,p,size,c,j=0,angle=0,tilt=0):
        x,y,z=p
        a,b,d=size
        rings=[]
        for u in np.linspace(-math.pi/2,math.pi/2,9):
            v=math.sin(u)
            rings.append((x+a*v,y+angle*v,b*math.cos(u),d*math.cos(u),z+tilt*v))
        self.loft(rings,c,j)

    def save(self,name,clip):
        data=bytearray()
        views,acc=[],[]
        def pack(values,kind='VEC3',dtype='<f4'):
            a=np.array(values,dtype=dtype)
            views.append(dict(buffer=0,byteOffset=len(data),byteLength=a.nbytes))
            data.extend(a.tobytes())
            spec=dict(bufferView=len(views)-1,count=len(a),type=kind,componentType=5121 if dtype=='u1' else 5126)
            if kind in ('SCALAR','VEC3'):
                spec.update(min=a.reshape(len(a),-1).min(0).tolist(),max=a.reshape(len(a),-1).max(0).tolist())
            acc.append(spec)
            return len(acc)-1
        pos=[]; colors=[]; joints=[]; weights=[]
        for tri,c,j,blend in self.faces:
            for p in tri:
                pos.append(p)
                colors.append([(v/255)**2.2 for v in bytes.fromhex(c)])
                other,t=blend(p) if blend else (0,0)
                joints.append([j,other if t else 0,0,0])
                weights.append([1-t,t,0,0])
        verts=np.array(pos).reshape(-1,3,3)
        norm=np.cross(verts[:,1]-verts[:,0],verts[:,2]-verts[:,0])
        norm[np.linalg.norm(norm,axis=1)<1e-10]=[1,0,0]
        norm/=np.maximum(1e-10,np.linalg.norm(norm,axis=1)[:,None])
        attrs=dict(POSITION=pack(pos),NORMAL=pack(norm.repeat(3,0)),COLOR_0=pack(colors),
                   JOINTS_0=pack(joints,'VEC4','u1'),WEIGHTS_0=pack(weights,'VEC4'))
        for view in views: view["target"]=34962
        matrices=np.tile(np.eye(4),(len(self.nodes),1,1))
        matrices[:,3,:3]=-np.array(self.pivots)
        skin=dict(joints=list(range(len(self.nodes))),inverseBindMatrices=pack(matrices,'MAT4'),skeleton=0)
        anim=dict(name=clip,channels=[],samplers=[])
        times=np.linspace(0,2 if clip=='Swim' else 1.6,33)
        clock=pack(times,'SCALAR')
        for i,axis,amount,phase in self.motion:
            angles=amount*np.sin(times/times[-1]*math.tau+phase)/2
            q=np.zeros((len(times),4))
            q[:,axis]=np.sin(angles)
            q[:,3]=np.cos(angles)
            anim['channels'].append(dict(sampler=len(anim['samplers']),target=dict(node=i,path='rotation')))
            anim['samplers'].append(dict(input=clock,output=pack(q,'VEC4')))
        doc=dict(asset=dict(version='2.0',generator='Atlas wildlife'),scene=0,scenes=[dict(nodes=[0,len(self.nodes)])],
                 nodes=self.nodes+[dict(mesh=0,skin=0,name=name)],skins=[skin],animations=[anim],
                 meshes=[dict(primitives=[dict(attributes=attrs)])],accessors=acc,bufferViews=views,buffers=[dict(byteLength=len(data))])
        s=json.dumps(doc,separators=(',',':')).encode()
        s+=b' '*(-len(s)%4)
        (OUT/(name+'.glb')).write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(s)+len(data),len(s),b'JSON')+s+struct.pack('<I4s',len(data),b'BIN')+data)

def marine(name):
    a=Animal()
    o,b=a.oval,a.bone
    shark=name=='whale-shark'
    pink=name=='amazon-dolphin'
    vaq=name=='vaquita'
    c={'vaquita':'718899','hectors-dolphin':'98adba','amazon-dolphin':'dc8d95','whale-shark':'356481'}[name]
    dark='323641' if not pink else 'b76476'
    axis=1 if shark else 2
    tail=b('Peduncle',(-.55,0,0),axis,.32)
    fluke=b('Caudal fin',(-1.52,0,0),axis,.4,-1,tail)
    def coat(k,n):
        return white if 5<=k<=8 else c
    a.loft([(-1.84,0,0,0),(-1.56,0,.11,.09),(-1,.02,.21,.16),(-.4,.02,.34,.29),
            (.25,0,.42,.36),(.85,0,.39,.36),(1.22,0,.32,.33),(1.42,-.04,.22,.28),
            (1.54,-.09,.12,.25 if shark else .12),(1.57,-.1,0,0)],coat,blend=lambda p:(tail,min(1,max(0,(-p[0]-.35)*1.6))))
    if pink: o((1.62,-.13,0),(.48,.066,.084),c)
    if shark:
        o((1.55,-.095,0),(.04,.045,.24),black)
        for s in [-1,1]:
            o((-1.81,.09*s,0),(.29,.11,.053),c,fluke,-.35*s)
        for x,h,w in [(-.4,.34,.29),(.25,.4,.36),(.85,.38,.36)]:
            for i in range(4):
                for t in np.linspace(-1.5,1.5,9):
                    o((x+(i-1.5)*.145,h*math.cos(t),w*math.sin(t)),(.034,.034,.034),cream)
    else:
        for s in [-1,1]: o((-1.77,0,.25*s),(.21,.055,.3),dark,fluke,0,-.18*s)
    if name=='hectors-dolphin': o((-.12,.37,0),(.23,.19,.05),black)
    else: a.loft([(-.48,.33,0,0),(-.31,.51,.22,.05),(.04,.32,.06,.07),(.12,.29,0,0)],c if shark or pink else dark)
    for s in [-1,1]:
        fin=b('Flipper'+str(s),(.64,-.1,.26*s),0,.18*s,1)
        o((.39,-.26,.48*s),(.39,.067,.145),dark if not shark else c,fin,.16,-.26*s)
        if vaq or name=='hectors-dolphin': o((1.19,.015,.31*s),(.19,.128,.05),dark)
        o((1.24,.055,.35*s),(.046,.046,.03),black)
        o((1.25,.069,.377*s),(.012,.012,.01),white)
    a.save(name,'Swim')

def turtle():
    a=Animal()
    o,b=a.oval,a.bone
    o((0,0,0),(1,.39,.73),'673927')
    o((0,-.12,0),(.97,.29,.72),'edbd68')
    for x in [-.68,-.34,0,.34,.68]:
        for z in [-.4,0,.4]:
            o((x,.315*math.sqrt(1-x*x-z*z/.54),z),(.19,.105,.21),'bf6928' if z else 'e59636')
    head=b('Neck',(.72,0,0),1,.17)
    o((1.05,.015,0),(.43,.21,.23),'d1984d',head)
    o((1.42,-.04,0),(.13,.12,.13),cream,head,-.07)
    for s in [-1,1]:
        o((1.29,.085,.178*s),(.061,.064,.043),black,head)
        for x in [-.64,.62]:
            f=b('Paddle'+str((x,s)),(x,0,.46*s),0,(.64 if x>0 else .21)*s,x)
            o((x-.19,-.06,.84*s),(.44,.086,.27),'af7137',f,0,(-.46 if x>0 else -.18)*s)
    a.save('hawksbill','Swim')

def land(name,c):
    a=Animal()
    o,b=a.oval,a.bone
    tiger,ape,ferret,elephant,rhino,panda=[name==x for x in ['tiger','orangutan','ferret','forest-elephant','black-rhino','red-panda']]
    heavy=elephant or rhino
    h=.61 if heavy else .31 if ferret else .45
    w=h*.8
    floor=-h-(.55 if heavy or tiger else .32)
    if tiger:
        rings=[]
        for x in np.linspace(-1,1,41):
            radius=math.sqrt(1-x*x)
            rings.append((x,0,h*radius,w*radius))
        for i,pair in enumerate(zip(rings,rings[1:])):
            a.loft(pair,lambda k,n: black if 2<i<37 and i%5 in (0,1) and (k<4 or k>9) else c)
    elif ape:
        o((.12,.16,0),(.73,.51,.41),c,angle=.32)
        o((.53,.44,0),(.46,.46,.48),c)
    else:
        o((0,0,0),(1,h,w),c)
    if heavy: o((.49,.12,0),(.54,h,w),c)
    for s in [-1,1]:
        for front in [-1,1]:
            x=(.65 if front>0 else -.28) if ape else .57*front
            z=w*.7*s
            phase=math.pi if front*s>0 else 0
            if ape and front>0:
                z=.34*s
                o((x,.21,z),(.24,.43,.21),c)
            leg=b('Upper'+str((s,front)),(x,0,z),2,.23,phase)
            knee=b('Lower'+str((s,front)),(x,floor*.53,z),2,.16,phase+1.6,leg)
            r=.22 if heavy else .125 if ferret else .164
            limb=black if panda or ferret else c
            o((x,floor*.23,z),(r*1.17,-floor*.39,r),limb,leg)
            o((x,floor*.72,z),(r*.77,-floor*.29,r*.79),limb,knee)
            o((x+.055,floor+.066,z),(r*1.08,.10,r*.85),black if ape else limb,knee)
            if tiger:
                for y in [-.25,-.4]: o((x,y,z+s*.122),(.143,.032,.046),black,leg,.035)
    y=.62 if ape else .26 if not rhino else .02
    j=b('Head',(.75,y,0),2,.071,1)
    R=.45 if heavy else .27 if ferret else .36
    o((1,y,0),(R,R,R),c,j)
    if ape: o((1.21,y,0),(.2,.29,.29),'51332b',j)
    if elephant:
        last=j
        for i in range(7):
            x=1.32+.055*i
            yy=y-.12-i*.137
            radius=.166-i*.013
            seg=b('Trunk'+str(i),(x,yy,0),2,.064,i*.35,last)
            o((x,yy-.062,0),(radius,.165,radius),c,seg,.006)
            last=seg
    elif rhino:
        o((1.32,-.12,0),(.37,.24,.295),c,j)
        for x,r in [(1.33,.16),(1.54,.29)]:
            a.loft([(x-.12,.095,0,0),(x,.13,.093,.10),(x+.083,.13+r*.5,r*.58,.055),(x+.12,.15+r,0,0)],cream,j)
    else:
        snout='91604d' if ape else cream
        o((1+R*.75,y-.107,0),(.182,.134,R*.638),snout,j)
        o((1+R*.75+.154,y-.075,0),(.058,.055,.087),black,j)
    for s in [-1,1]:
        if elephant:
            ear=b('Ear'+str(s),(.85,y,.34*s),1,.16*s,0,j)
            o((.84,y,.465*s),(.154,.431,.33),'817c81',ear,0,-.12*s)
            o((1.42,-.17,.24*s),(.26,.055,.055),cream,j,-.205)
        else:
            o((.91,y+R*.78,R*.65*s),(.106,.17 if rhino else .118,.11),cream if panda else c,j)
            o((.984,y+R*.81,R*.68*s),(.056,.075,.078),black,j)
        if panda or ferret:
            o((1+R*.59,y+.024,R*.72*s),(.128,.128,.079),white if panda else black,j,-.05)
        if tiger:
            for dy in [0,.115]: o((1.01,y+dy,R*.954*s),(.122,.031,.036),black,j,-.05)
        ex=1+R*.76
        ez=R*.65+.036
        o((ex,y+.045,ez*s),(.055,.057,.052),black,j)
        o((ex+.03,y+.062,(ez+.032)*s),(.014,.014,.014),white,j)
    if not ape:
        last=0
        for i in range(8 if not heavy else 4):
            x=-.83-i*(.144 if not heavy else .04)
            yy=.08-i*(.061 if not heavy else .137)
            seg=b('Tail'+str(i),(x,yy,0),1,.105,i*.43,last)
            col=(cream if panda else black) if (panda or tiger) and i%2 else c
            r=.173 if panda else .08 if not heavy else .043
            o((x,yy,0),(.113 if not heavy else .065,r if not heavy else .099,r),col,seg,.043)
            last=seg
    a.save(name,'Walk')

for species in ['vaquita','hectors-dolphin','amazon-dolphin','whale-shark']:
    marine(species)
turtle()
for species,color in zip(['tiger','orangutan','ferret','forest-elephant','black-rhino','red-panda'],
                         ['ed882d','af4920','d7b381','98949a','858992','c64f23']):
    land(species,color)
