"""Identify tear lines in Terrarium fallback heights and fill from nearby terrain.

Use after the two scan passes. Exclude pure survey patches so real scanned
cliffs are retained. Do not modify the original source pack.
"""
import json
from pathlib import Path
import sys
import numpy as np
from PIL import Image


def repair(grid):
    # A single pixel can be thousands of metres lower than both neighbours.
    # Identify the lower side of an impossible jump, then extend into the
    # contaminated footprint using the original (unmodified) samples.
    mask=np.zeros(grid.shape,bool)
    for axis in (0,1):
        diff=np.diff(grid,axis=axis)
        mask.swapaxes(0,axis)[:-1] |= (diff>225).swapaxes(0,axis)
        mask.swapaxes(0,axis)[1:] |= (diff<-225).swapaxes(0,axis)
    if not mask.any():
        return grid,mask
    # Retain the adjacent high terrain. Across a seam the bilinear shoulder
    # can be several columns wide and less steep than the core.
    for _ in range(12):
        padded=np.pad(mask,1)
        around=np.pad(grid,1,mode='edge')
        expanded=mask.copy()
        for i,j in ((0,1),(1,0),(2,1),(1,2)):
            near=padded[i:i+257,j:j+257]
            height=around[i:i+257,j:j+257]
            expanded |= near & ((grid<=height+15) | (grid<-500))
        if np.array_equal(expanded,mask):
            break
        mask=expanded
    # Vertical/horizontal interpolation preserves slope on either side
    # of striped dropouts. Prefer the shorter valid span.
    result=grid.copy()
    distance=np.full(grid.shape,np.inf)
    for z,bad,res,dist in ((grid,mask,result,distance),(grid.T,mask.T,result.T,distance.T)):
        for row in np.flatnonzero(bad.any(axis=1)):
            valid=np.flatnonzero(~bad[row])
            if not len(valid):
                continue
            cols=np.flatnonzero(bad[row])
            right=np.searchsorted(valid,cols)
            left=valid[np.maximum(0,right-1)]
            hi=valid[np.minimum(len(valid)-1,right)]
            width=np.maximum(abs(cols-left),abs(cols-hi))
            width[left==hi]+=257
            use=cols[width<dist[row,cols]]
            res[row,use]=np.interp(use,valid,z[row,valid])
            dist[row,cols]=np.minimum(dist[row,cols],width)
    if np.isinf(distance[mask]).any() or mask.mean()>.15:
        raise ValueError('Requires manual review')
    return result,mask


def run(folder):
    route=json.loads((folder/'route.json').read_text())
    changes=[]
    for site in route:
        if site.get('surveyType') or site.get('filledNodes'):
            continue
        key=site['id']
        path=folder/(key+'.dem')
        raw=path.read_bytes()
        grid=np.frombuffer(raw,dtype='>i2',offset=4).reshape(257,257)*.5
        new,mask=repair(grid)
        if not mask.any():
            continue
        changes.append(dict(id=key,nodes=int(mask.sum()),before=float(grid.min()),after=float(new.min())))
        site.update(filledNodes=int(mask.sum()),minimum=float(new.min()),maximum=float(new.max()),std=round(float(new.std()),2))
        path.write_bytes(raw[:4]+np.rint(new*2).astype('>i2').tobytes())
    (folder/'repairs.json').write_text(json.dumps(changes,indent=2))
    (folder/'route.json').write_text(json.dumps(route,ensure_ascii=False,separators=(',',':')))
    print(len(changes),'patches repaired')


if __name__=='__main__':
    run(Path(sys.argv[1]))
