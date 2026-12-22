"""Exercise the orbit height calculations over a full revolution, offline."""
import csv
import json
import math
from pathlib import Path
import sys
from zipfile import ZipFile

import numpy as np


def orbit(site, grid):
    span=site['span']
    radius=site['orbitRadius']
    rate=.225
    step=rate/60
    theta=np.arange(0,2*math.pi,step)
    x,z=-radius*np.sin(theta),radius*np.cos(theta)
    def height(x,z):
        u=128+256*x/span
        v=128+256*z/span
        if min(u.min(),v.min())<0 or max(u.max(),v.max())>=256:
            raise ValueError('Orbit leaves the registered patch')
        i,j=u.astype(int),v.astype(int)
        u-=i
        v-=j
        return (1-v)*((1-u)*grid[j,i]+u*grid[j,i+1])+v*((1-u)*grid[j+1,i]+u*grid[j+1,i+1])
    floor=height(x,z)
    ahead=height(x-z*rate*2,z+x*rate*2)
    target=np.maximum(floor+.88*radius,np.maximum(floor,ahead)+25)
    center=grid[128,128]
    target=np.maximum(target,center+.36*radius)
    if site.get('modelHeight'):
        target=np.maximum(target,center+.51*site['modelHeight']+.85*radius)
    for t in (.2,.4,.6,.8):
        target=np.maximum(target,center+(height(x*t,z*t)-center+3)/t)
    alt=target.copy()
    for i in range(1,len(alt)):
        alt[i]=max(floor[i]+5,alt[i-1]+(target[i]-alt[i-1])*.09)
    if not np.isfinite(alt).all() or np.min(alt-floor)<4.999:
        raise ValueError('Invalid clearance for '+site['id'])
    return dict(poses=len(alt),min_clearance=round(float(np.min(alt-floor)),2),
                max_delta=round(float(np.max(abs(np.diff(alt)))),3),
                terrain_range=round(float(np.ptp(grid)),1))


def check(apk,out):
    root='assets/scene/unesco/'
    with ZipFile(apk) as archive:
        route=json.loads(archive.read(root+'route.json'))
        rows=[]
        for index,site in enumerate(route):
            raw=archive.read(root+site['id']+'.dem')
            heights=np.frombuffer(raw,dtype='>i2',offset=4).reshape(257,257)*.5
            sources=site.get('scanSources',[])
            for src in sources:
                if not all(src.get(k) for k in ('sha256','credit','license','source','filename')):
                    raise ValueError('Missing credit at '+site['id'])
            rows.append(dict(index=index,id=site['id'],name=site['name'],component=site.get('component'),
                latitude=site['latitude'],longitude=site['longitude'],span=site['span'],
                source=site.get('surveyType','merged grid' if sources else 'relief'),
                survey_fraction=site.get('scanCoverage',0),structure=bool(site.get('modelHeight')),
                files=' | '.join(s['filename'] for s in sources),**orbit(site,heights)))
    with Path(out).open('w') as f:
        writer=csv.DictWriter(f,fieldnames=rows[0])
        writer.writeheader()
        writer.writerows(rows)
    print(len(rows),'orbits',sum(r['poses'] for r in rows),'poses')
    print('Minimum clearance',min(r['min_clearance'] for r in rows),'m')
    print('Largest vertical step',max(r['max_delta'] for r in rows),'m')


if __name__=='__main__':
    check(*sys.argv[1:])
