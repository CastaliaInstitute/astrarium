#!/usr/bin/env python3
"""Build the Qin regional terrain from AWS/Mapzen Terrarium elevation tiles.
Requires numpy and Pillow. Coordinates are approximate local east/up/south metres.
"""
from io import BytesIO
import json
from math import cos, radians, asinh, tan, pi, floor
from pathlib import Path
from urllib.request import urlopen
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / 'parent-pwa/heritage/qin'
LAT, LON = 34.3825, 109.2615
ZOOM, N = 13, 513
R = 6378137
SCALE = cos(radians(LAT))
WORLD = 256 * 2**ZOOM
STEP = 2*pi*R/WORLD*SCALE
BASE = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium'

def pixel(lat, lon):
    return (lon+180)/360*WORLD, (1-asinh(tan(radians(lat)))/pi)/2*WORLD

def main():
    ROOT.mkdir(parents=True, exist_ok=True)
    cx, cy = pixel(LAT, LON)
    left, top = round(cx)-(N//2), round(cy)-(N//2)
    grid = np.empty((N,N), dtype=np.float32)
    sources = []
    for ty in range(top//256, (top+N-1)//256+1):
        for tx in range(left//256, (left+N-1)//256+1):
            url = f'{BASE}/{ZOOM}/{tx}/{ty}.png'
            with urlopen(url, timeout=20) as response:
                rgb = np.asarray(Image.open(BytesIO(response.read())).convert('RGB'), dtype=np.float32)
            h = rgb[:,:,0]*256+rgb[:,:,1]+rgb[:,:,2]/256-32768
            x0, x1 = max(left,tx*256), min(left+N,(tx+1)*256)
            y0, y1 = max(top,ty*256), min(top+N,(ty+1)*256)
            grid[y0-top:y1-top,x0-left:x1-left] = h[y0-ty*256:y1-ty*256,x0-tx*256:x1-tx*256]
            sources.append(url)
    origin_x, origin_y = left+N//2, top+N//2
    from build_heritage_geometry import Glb
    extras = dict(resolutionMeters=STEP, originPixel=[origin_x,origin_y], zoom=ZOOM,
                  latitude=LAT, longitude=LON, source='Mapzen Terrain Tiles on AWS',
                  note='Regional elevation raster; not an archaeological survey.')
    with (ROOT/'terrain.glb').open('wb') as out:
        glb = Glb('Qin regional elevation', extras)
        row, col = np.indices(grid.shape, dtype=np.float32)
        pos = np.stack(((col-N//2)*STEP, grid-grid.min(), (row-N//2)*STEP), axis=-1).reshape(-1,3)
        dy, dx = np.gradient(grid, STEP)
        normals = np.stack((-dx, np.ones_like(grid), -dy), axis=-1).reshape(-1,3)
        normals /= np.linalg.norm(normals, axis=1)[:,None]
        a = np.arange(N*N, dtype=np.uint32).reshape(N,N)[:-1,:-1].ravel()
        indices = np.stack((a,a+N,a+1,a+1,a+N,a+N+1), axis=1).ravel()
        glb.add_primitive(attributes={'POSITION':glb.accessor(pos.astype('<f4'),'VEC3',5126,34962,True),
            'NORMAL':glb.accessor(normals.astype('<f4'),'VEC3',5126,34962)},
            indices=glb.accessor(indices.astype('<u4'),'SCALAR',5125,34963),
            material=glb.unlit_material([0.53,0.61,0.40,1]))
        # Use scene lighting to reveal relief.
        glb.document['materials'][0].pop('extensions',None)
        glb.document.pop('extensionsUsed',None)
        glb.write(out)
    markers = []
    for name, lat, lon, kind in [
        ('Mausoleum mound', 34+22/60+53.1/3600, 109+15/60+13.2/3600, 'mound'),
        ('Terracotta Army pits', 34+23/60+6.7/3600, 109+16/60+24.4/3600, 'pits')]:
        px, py = pixel(lat,lon)
        col, row = int(round(px-left)), int(round(py-top))
        markers.append(dict(name=name, latitude=lat, longitude=lon, kind=kind,
            x=(px-origin_x)*STEP, z=(py-origin_y)*STEP,
            elevation=float(grid[row,col])))
    (ROOT/'site.json').write_text(json.dumps(dict(**extras, sources=sources,
        heightRange=[float(grid.min()),float(grid.max())], markers=markers), indent=2)+'\n')

if __name__ == '__main__':
    main()
