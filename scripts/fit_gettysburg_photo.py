"""Fit the PA-341 exterior to LOC ppmsca.12564 using NumPy only."""
import numpy as np

# Local coordinates (feet) from leister.js and manually read pixels from
# the complete 1024 x 789 print. Reserve window centres for a separate check.
points=np.array([
    [-12.98,15.18,0,309,327],[12.98,15.18,0,481,342],
    [-12.9,9.8,-8.39,275,388],[12.9,9.8,8.39,518,376],
    [-12.8,6.73,14.15,354,399],[12.8,6.73,14.15,546,406],
    [-11.4,17.04,.59,318,309],
    [-4.22,6.62,13.25,425,403],[-.74,6.62,13.25,452,404],
    [5.56,6.62,13.25,497,405],
    [-5.55,4.35,8,393,421],[5.55,4.35,8,471,425]
])
xyz=points[:,:3]*.3048
pixels=points[:,3:]
center=np.array([464,354.5])

def project(v):
    yaw,pitch,roll,d,y,f,offset=v
    sx,sy,sz=np.sin(v[:3])
    cx,cy,cz=np.cos(v[:3])
    # Camera azimuth measured from south, positive towards east.
    right=np.array([cx,0,-sx])
    back=np.array([sx*cy,sy,cx*cy])
    up=np.cross(back,right)
    origin=np.array([d*sx,y,d*cx])+right*offset
    basis=np.array([cz*right+sz*up,sz*right-cz*up,-back])
    camera=(xyz-origin)@basis.T
    return center+f*camera[:,:2]/camera[:,2:]

def residual(v):
    # Weak priors limit the focal-length/distance ambiguity of a single view.
    return np.r_[(project(v)-pixels)[:-2].ravel(),(v[4]-1.3)*5,v[2]*200,(v[3]-25)*.4]

v=np.array([-.45,-.09,0.,25.,1.3,560.,2.])
for _ in range(50):
    r=residual(v)
    j=np.column_stack([(residual(v+dv)-r)/1e-6 for dv in np.eye(7)*1e-6])
    delta=np.linalg.lstsq(j,-r,rcond=None)[0]
    v=min([v+delta*t for t in (0.,.125,.25,.5,1.)],key=lambda p:np.linalg.norm(residual(p)))
error=np.linalg.norm(project(v)-pixels,axis=1)
print('yaw pitch roll distance height above floor focal pixels lateral shift',v)
print('Fit RMS in pixels',np.mean(error[:-2]**2)**.5,'held out windows',error[-2:])
print('Projection',np.round(project(v),1))
# Verify the camera values used by the live Three.js view, including its
# sign convention (positive Three.js pitch looks up).
from pathlib import Path
from re import search
source=(Path(__file__).resolve().parents[1]/'parent-pwa/battles/field.js').read_text()
def extract(expression):
    return float(search(expression,source).group(1))
current=np.array([extract(r'const yaw=([-\.0-9]+),range='),
                  -extract(r'shot.rotation.set\(([.0-9]+),'),
                  extract(r'shot.rotation.set\([.0-9]+,yaw,([.0-9]+)'),
                  extract(r',range=([.0-9]+),offset='),
                  extract(r'anchor.z\)\+\.56\+([.0-9]+)'),
                  extract(r'411/\(2\*([.0-9]+)'),
                  extract(r',offset=([.0-9]+)')])
np.testing.assert_allclose(current,v,atol=1e-6)
assert np.mean(error[:-2]**2)**.5<5 and max(error[-2:])<4
