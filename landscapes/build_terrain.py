"""Resample Mapzen Terrarium heights into square local grids. Requires NumPy and Pillow."""
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from math import asinh, cos, pi, radians, tan
from pathlib import Path
from subprocess import check_output
import json

import numpy as np
from PIL import Image

root = Path(__file__).resolve().parent.parent / 'parent-pwa' / 'landscapes' / 'terrain'
root.mkdir(exist_ok=True)
# latitude, longitude, width (km), slippy tile zoom, samples per edge
sites = {
    6: (35.361, 138.727, 34, 12, 513),
    8: (-1.469, -78.817, 36, 11, 385),
    1: (29.80, 119.68, 22, 12, 385),
    7: (42.30, -72.63, 14, 12, 385),
    12: (-37.76, 145.06, 12, 12, 385),
    # Modern terrain approximations for the Western paintings.
    16: (43.20, -109.60, 24, 12, 385),
    17: (42.18, -74.06, 9, 13, 385),
    18: (35.21, 139.0, 14, 12, 385),
    24: (37.728, -119.533, 10, 13, 385),
    25: (37.74, -119.60, 20, 12, 385),
    27: (51.42, -116.22, 20, 12, 385),
    28: (44.72, -110.49, 18, 12, 385),
    29: (39.47, -106.481, 18, 12, 385),
    31: (39.3, -106.2, 28, 12, 385),
    32: (39.633, -105.817, 18, 12, 385),
}

def build(key, lat, lon, width, zoom, count):
    n = 2**zoom
    cx = n*(.5+lon/360)
    cy = n*(.5-asinh(tan(radians(lat)))/(2*pi))
    step = width*n/(40075.016686*cos(radians(lat)))
    axis = np.linspace(-step/2,step/2,count)
    def coord(center):
        pixels = (axis+center)*256-.5
        start = int(pixels.min()//256)
        end = int((pixels.max()+1)//256)
        return range(start,end+1), pixels-256*start
    xs,x = coord(cx)
    ys,y = coord(cy)
    def tile(xy):
        a,b = xy
        url = f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{zoom}/{a}/{b}.png'
        data = check_output(['curl','--retry','3','--max-time','35','-fsSL',url])
        rgb = np.asarray(Image.open(BytesIO(data)).convert('RGB'), dtype=float)
        return rgb @ [256,1,1/256]-32768
    with ThreadPoolExecutor(5) as pool:
        tiles = list(pool.map(tile,[(a,b) for b in ys for a in xs]))
    dem = np.block([tiles[i:i+len(xs)] for i in range(0,len(tiles),len(xs))])
    i,j = np.meshgrid(x,y)
    u,v = i.astype(int),j.astype(int)
    def row(k):
        return dem[k,u]*(1-(i-u))+dem[k,u+1]*(i-u)
    heights = row(v)*(1-(j-v))+row(v+1)*(j-v)
    assert np.isfinite(heights).all() and heights.min()>-500 and heights.max()<9000
    heights.round().astype('<i2').tofile(root/f'{key}.i16')
    print(key,count,heights.min(),heights.max(),heights[count//2,count//2],flush=True)

if __name__=='__main__':
    for key,params in sites.items():
        build(key,*params)
    (root/'sites.json').write_text(json.dumps(sites,indent=2)+'\n')
