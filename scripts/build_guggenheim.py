"""Generate the museum district and Central Park canopy after the terrain and EPT steps."""
import sys,json
from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter,maximum_filter
from build_piazza_blocks import build
build(14967,40.78295,-73.959,"-73.9614,40.7797,-73.9565,40.7859",[170149134,266938639],8)
file=Path(sys.argv[1])/'blocks-14967.json'
data=json.loads(file.read_text())
h=np.load('/tmp/ept-NY_NewYorkCity/14967.npy')
smooth=gaussian_filter(h,1.7)
trees=[]
for j,i in zip(*np.where((smooth==maximum_filter(smooth,10))&(smooth>8))):
    x,z=int(i)-600,600-int(j)
    if x*x+z*z>238**2 or .873*x+.488*z>-46:continue
    height=float(h[j-2:j+3,i-2:i+3].max())
    if 8<height<35:trees.append([x,z,round(height,1),round(min(6,height*.24),1)])
print('trees',len(trees))
file.write_text(json.dumps(dict(blocks=data,trees=trees),separators=(',',':')))
