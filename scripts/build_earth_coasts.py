"""Build Astrarium's 3 arc-minute ocean shelf grid.
uv run --with scipy --with pillow scripts/build_earth_coasts.py [NOAA.tif]
Source: NOAA ETOPO 2022 v1, doi:10.25921/fd45-gt74. Pixel centres, north first.
"""
from pathlib import Path
import gzip
import sys
from urllib.request import urlretrieve

import numpy as np
from PIL import Image
from scipy.ndimage import label

url = 'https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/60s/60s_surface_elev_gtif/ETOPO_2022_v1_60s_N90W180_surface.tif'
target = Path(__file__).resolve().parents[1] / 'parent-pwa/earth-landing/etopo-3min.bin.gz'
source = sys.argv[1] if len(sys.argv)>1 else urlretrieve(url)[0]
Image.MAX_IMAGE_PIXELS = 240_000_000
with Image.open(source) as im:
    assert im.size == (21600,10800) and im.tag_v2[33922][3:5] == (-180,90)
    # Preserve point elevations instead of averaging cliffs with deep water.
    data = np.asarray(im)[1::3,1::3].copy()
assert np.isfinite(data).all() and data.min()>-12000 and data.max()<9500
# Find the connected ocean at today's shoreline, including date-line seams.
regions, count = label(data<0, structure=np.ones((3,3)))
ocean = np.zeros(count+1, dtype=bool)
ocean[regions[1800,600]] = True  # open Pacific
left,right = regions[:,0],regions[:,-1]
while True:
    before = ocean.sum()
    ocean[left[ocean[right]]] = True
    ocean[right[ocean[left]]] = True
    ocean[0] = False
    if before == ocean.sum():
        break
# Metre resolution from -64 to +12. Coarser spacing offshore and in mountains.
code = np.rint(data)+164
deep = data < -64
high = data > 12
code[deep] = 100-np.rint(np.sqrt(-64-data[deep]))
code[high] = 176+np.rint(np.sqrt((data[high]-12)/1.5))
code[(data<0)&(code>=164)] = 163
code = np.clip(code,0,254).astype('uint8')
code[(data<0)&~ocean[regions]] = 255
target.write_bytes(gzip.compress(code.tobytes(),compresslevel=7,mtime=0))
print(target, target.stat().st_size, 'bytes')
