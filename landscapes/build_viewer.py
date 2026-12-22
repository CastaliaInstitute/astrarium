"""Package the static artwork and viewer for the LCARS dashboard."""
from pathlib import Path
import shutil

root = Path(__file__).resolve().parent
dest = root.parent / 'parent-pwa' / 'landscapes'
dest.mkdir(exist_ok=True)
for folder in ('images', 'depth'):
    shutil.copytree(root / folder, dest / folder, dirs_exist_ok=True)
for name in ('collection.js', 'fly.html', 'index.html', 'world.svg'):
    shutil.copyfile(root / name, dest / name)
(dest / 'fly.js').write_text((root / 'fly.js').read_text().replace('../parent-pwa/vendor/', '../vendor/'))
(dest / 'works.js').write_text((root / 'collection.js').read_text() + '\nexport default atlas.features;\n')
