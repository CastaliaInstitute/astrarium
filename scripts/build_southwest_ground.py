"""Reproject public USGS 3DEP bare-earth grids to local one-metre spacing.
Run with rasterio and numpy. Pass the inspect/surfaces destination directory.
"""
import json, math, sys
from pathlib import Path
import numpy as np
import rasterio as rio
from rasterio.warp import reproject, Resampling, transform
from rasterio.transform import from_origin
out=Path(sys.argv[1])
grids={}
for name,x,y,project,tile in [
 ('taos',-105.545063,36.43954,'NM_USFSEnchantedCircle_D24','13_x45y404'),
 ('cliff',-108.47344202,37.16646159,'CO_Southwest_NRCS_2018_D18','12_x72y412'),
 ('spruce',-108.486936177,37.183774825,'CO_Southwest_NRCS_2018_D18','12_x72y412')]:
 url=f'https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/{project}/TIFF/USGS_1M_{tile}_{project}.tif'
 with rio.open('/vsicurl/'+url) as src:
  X,Y=transform('EPSG:4326',src.crs,[x],[y])
  i,j=src.index(X[0],Y[0])
  window=rio.windows.Window(j-330,i-330,661,661)
  data=src.read(1,window=window,masked=True)
  assert not data.mask.any()
  dx=1/(111320*math.cos(math.radians(y)))
  dy=1/111000
  a=np.full((601,601),np.nan,dtype='<f4')
  reproject(data.data,a,src_transform=src.window_transform(window),src_crs=src.crs,
            dst_crs='EPSG:4326',dst_transform=from_origin(x-300.5*dx,y+300.5*dy,dx,dy),
            resampling=Resampling.bilinear,dst_nodata=np.nan)
  assert np.isfinite(a).all() and a.min()>1900 and a.max()<2300
  file=f'{name}-3dep.f32'
  a[::-1].tofile(out/file)
  print(name,a.min(),a[300,300],a.max())
  grids[name]=dict(url='surfaces/'+file,west=x-300*dx,south=y-300*dy,lonStep=dx,latStep=dy,
      width=601,height=601,blendCells=65,source=url)
(out/'southwest.js').write_text('export const southwest = '+json.dumps(grids,indent=2)+';\n')
