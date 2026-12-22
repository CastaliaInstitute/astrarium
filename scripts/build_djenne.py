"""Djenné Great Mosque and surrounding earthen blocks. OSM contributors, ODbL."""
from build_piazza_blocks import build
from pathlib import Path
import sys,json
build(116,13.905099,-4.55544,'-4.5604,13.9009,-4.5508,13.9097',[],1)
path=Path(sys.argv[1])/'blocks-116.json'
data=json.loads(path.read_text())
mosque=next(b for b in data if b[0]==11916275)
assert len(mosque[3])==2
path.write_text(json.dumps(dict(mosque=mosque,blocks=[b for b in data if b!=mosque]),separators=(',',':')))
