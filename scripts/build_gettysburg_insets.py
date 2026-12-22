"""Pack six equal angular PASDA exports in row order for the terrain shader."""
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path
from subprocess import check_output
from PIL import Image

centers = [(39.84389236,-77.24191725),(39.82002410,-77.22013235),
           (39.81300000,-77.23636000),(39.814438,-77.232103),
           (39.83093749992712,-77.23114583332764),(39.815578125,-77.23518671875)]
service = 'https://imagery.pasda.psu.edu/arcgis/rest/services/pasda/NAIP2024/MapServer/export'
side = 1024

def tile(center):
    y,x = center
    r = .003
    bbox = ','.join(f'{v:.9f}' for v in (x-r,y-r,x+r,y+r))
    url = f'{service}?bbox={bbox}&bboxSR=4326&imageSR=4326&size={side},{side}&format=jpg&f=image'
    data = check_output(['curl','-fsSL','--retry','3','--max-time','90',url])
    image = Image.open(BytesIO(data))
    assert image.size == (side,side)
    return image.convert('RGB')

if __name__ == '__main__':
    atlas = Image.new('RGB',(3*side,2*side))
    with ThreadPoolExecutor(3) as workers:
        for i,image in enumerate(workers.map(tile,centers)):
            atlas.paste(image,((i%3)*side,(i//3)*side))
    atlas.save(Path(__file__).resolve().parents[1]/'parent-pwa/battles/insets.webp',quality=91)
