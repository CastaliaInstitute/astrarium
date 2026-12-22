"""Package smaller GPU mip levels for memory-limited lunar viewer startup."""
from pathlib import Path
from PIL import Image
root = Path(__file__).resolve().parents[1]/'parent-pwa/lunar'
for name in ['moon.jpg','slopes.webp','global-lola.png']:
    with Image.open(root/name) as tex:
        tex.reduce(2).save(root/('half-'+name),quality=92)
