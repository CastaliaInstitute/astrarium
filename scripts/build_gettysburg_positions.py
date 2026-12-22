"""Register Bachelder's 1876 sheets to the existing Warren survey.
Requires OpenCV, NumPy and OpenJPEG's opj_decompress. Source and credit:
Library of Congress, Geography and Map Division, https://www.loc.gov/item/lva0000067/
Run with a temporary download directory as the first argument.
"""
from pathlib import Path
import subprocess
import sys
import urllib.request
import cv2 as cv
import numpy as np

root = Path(__file__).resolve().parents[1] / 'parent-pwa' / 'battles'
cache = Path(sys.argv[1])
cache.mkdir(exist_ok=True, parents=True)
cv.setNumThreads(4)


def features(gray):
    reduced = cv.resize(gray, None, fx=.56, fy=.56, interpolation=cv.INTER_AREA)
    points, descriptors = cv.SIFT_create(nfeatures=22000).detectAndCompute(reduced, None)
    return np.array([k.pt for k in points]) / .56, descriptors


def terms(points):
    x, y = (points.T - np.array([[1920], [2129]])) / 2000
    return np.stack([x, y, np.ones_like(x), x*x, y*y, x*y], axis=1)


# Reuse the same geographic transformation as the interactive scene.
transform = subprocess.check_output(['node', '--input-type=module', '-e',
    "import {surveyPixel} from './survey.js'; for(const [x,z] of [[-2220,-3330],[3040,-3330],[-2220,3683.333333333]])console.log(...surveyPixel(x,z))"], cwd=root)
origin, east, south = np.fromstring(transform.decode(), sep=' ').reshape(3, 2)
base, descriptors = features(cv.imread(str(root / 'warren.jpg'), 0))
matcher = cv.FlannBasedMatcher(dict(algorithm=1, trees=5), dict(checks=72))
for day, suffix in enumerate('abc', 1):
    source = cache / f'gb-{suffix}.jp2'
    raw = source.with_suffix('.ppm')
    if not source.exists():
        urllib.request.urlretrieve('https://tile.loc.gov/storage-services/service/gmd/gmdlva/glva/glva01/lva00067'+suffix+'.jp2', source)
    if not raw.exists():
        subprocess.run(['opj_decompress', '-r', '1', '-i', str(source), '-o', str(raw)], check=True)
    scan = cv.imread(str(raw))
    points, desc = features(cv.cvtColor(scan, cv.COLOR_BGR2GRAY))
    pairs = [a for a,b in matcher.knnMatch(desc, descriptors, k=2) if a.distance < .73*b.distance]
    x = np.array([base[a.trainIdx] for a in pairs])
    y = np.array([points[a.queryIdx] for a in pairs])
    # Hold out every fifth candidate. Reject mismatches on the training
    # subset only. A quadratic allows for modest paper and scan distortion.
    test = np.arange(len(x)) % 5 == 0
    _, mask = cv.estimateAffine2D(x[~test], y[~test], ransacReprojThreshold=11)
    keep = np.flatnonzero(~test)[mask.ravel().astype(bool)]
    assert len(keep) > 500
    coeff = np.linalg.lstsq(terms(x[keep]), y[keep], rcond=None)[0]
    residual = np.linalg.norm(terms(x[test]) @ coeff - y[test], axis=1)
    print(day, len(keep), 'matches, held-out median residual in half-size scan pixels', np.median(residual))
    assert np.median(residual) < 4
    n = 3072
    result = np.empty((4096,n,3), dtype=np.uint8)
    for j in range(0,4096,128):
        v,u = np.mgrid[j:j+128,:n].reshape(2,-1,1)
        coords = origin + (u+.5)/n*(east-origin) + (v+.5)/4096*(south-origin)
        grid = (terms(coords) @ coeff).astype(np.float32).reshape(128,n,2)
        result[j:j+128] = cv.remap(scan,grid,None,cv.INTER_CUBIC)
    assert cv.imwrite(str(root / f'positions-{day}.webp'),result,[cv.IMWRITE_WEBP_QUALITY,83])
