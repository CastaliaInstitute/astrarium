"""Reproject USGS 3DEP survey tiles for El Capitan or Grand Canyon onto north-up grids."""
import json, sys, math
from pathlib import Path
import numpy as np
import rasterio
from rasterio.warp import transform, reproject, Resampling
from rasterio.transform import from_origin
from rasterio.merge import merge
from contextlib import ExitStack
out = Path(sys.argv[1])
lon, lat = -119.6362112, 37.729707
project = 'CA_YosemiteNP_2019_D19'
urls = [f'https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/{project}/TIFF/USGS_1M_11_x26y{row}_{project}.tif' for row in [418,419]]
slug, symbol = 'el-capitan', 'elCapitan'
if sys.argv[2:] == ['grand-canyon']:
    slug, symbol = 'grand-canyon', 'grandCanyon'
    lon, lat = -112.1465509, 36.0666662
    project = 'AZ_GrandCanyonNP_2019_B19'
    urls = [f'https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/{project}/TIFF/USGS_1M_12_x39y400_{project}.tif']
    urls.append('https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/AZ_NWGrandCanyonNP_D25/TIFF/USGS_1M_12_x39y400_AZ_NWGrandCanyonNP_D25.tif')
with ExitStack() as stack:
    src = [stack.enter_context(rasterio.open('/vsicurl/'+url)) for url in urls]
    crs=src[0].crs
    x,y=transform('EPSG:4326',crs,[lon],[lat])
    x,y=round(x[0]),round(y[0])
    raw,affine=merge(src,bounds=(x-1750,y-1750,x+1750,y+1750))
    n=1601
    dx=2/(111320*math.cos(math.radians(lat)))
    dy=2/111000
    grid=np.empty((n,n),dtype='<f4')
    reproject(raw[0],grid,src_transform=affine,src_crs=crs,src_nodata=src[0].nodata,
              dst_crs='EPSG:4326',dst_transform=from_origin(lon-n/2*dx,lat+n/2*dy,dx,dy),
              resampling=Resampling.bilinear,dst_nodata=np.nan)
    assert np.isfinite(grid).all() and 1000<grid.min()<1800 and 2000<grid.max()<3000
    print(grid.min(),grid[800,800],grid.max())
    for j in range(400,1301,100): print(2*(800-j),grid[j,400:1201:100].astype(int))
    name=slug+'-3dep.f32'
    grid[::-1].tofile(out/name)
    meta=dict(url='surfaces/'+name,west=lon-800*dx,south=lat-800*dy,lonStep=dx,latStep=dy,width=n,height=n,blendCells=180,sources=urls)
    (out/(slug+'.js')).write_text('export const '+symbol+' = '+json.dumps(meta,indent=2)+';\n')
