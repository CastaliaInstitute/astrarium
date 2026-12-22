"""Fetch the CC0 Poly Haven field textures and check their published digests."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import md5
import json
from pathlib import Path
from urllib.request import Request, urlopen

OUT = Path(__file__).resolve().parents[1] / 'parent-pwa/battles'
SOURCES = {
    'wool-normal': 'poly_wool_herringbone',
    'leather-normal': 'brown_leather',
    'summer': 'kloppenheim_05_puresky',
    'woodland': 'forest_ground_04',
    'pasture': 'leafy_grass',
    'stone': 'rock_boulder_dry',
    'planks': 'weathered_planks',
    'brick': 'brick_wall_001',
    'slate': 'roof_slates_02',
    'bark': 'bark_brown_02',
}


def fetch(url):
    req = Request(url, headers={'User-Agent':'Castalia Institute Atlas projector asset builder'})
    with urlopen(req, timeout=100) as file:
        return file.read()


def download(item):
    label, name = item
    info = json.loads(fetch('https://api.polyhaven.com/files/' + name))
    image, ext = ('hdri', 'hdr') if label == 'summer' else ('Diffuse', 'jpg')
    if label.endswith('-normal'):
        image = 'nor_gl'
    spec = info[image]['1k'][ext]
    data = fetch(spec['url'])
    if md5(data).hexdigest() != spec['md5']:
        raise ValueError(name)
    (OUT / (label+'.'+ext)).write_bytes(data)
    print(label, len(data))


if __name__ == '__main__':
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(download, SOURCES.items()))
