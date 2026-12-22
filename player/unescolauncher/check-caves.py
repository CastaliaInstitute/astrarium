"""Check packed bounds, page-relative indices and local visibility margins."""
from array import array
from pathlib import Path
import struct

for site in ('mammoth', 'carlsbad'):
    path = Path(__file__).parent / 'src/main/assets' / (site + '.cave')
    with path.open('rb') as f:
        n, indices, cells = struct.unpack('<III', f.read(12))
        ranges = [struct.unpack('<III6f', f.read(36)) for _ in range(cells)]
        vertices = f.read(20*n)
        cursor = 0
        for count, far, base, x,y,z, dx,dy,dz in ranges:
            base &= 0x7fffffff
            assert count and count%3 == far%3 == 0 and base <= cursor
            data = array('H')
            data.fromfile(f, count+far)
            first, last = base+min(data), base+max(data)
            assert first == cursor and last < n and last-first+1 == len(set(data))
            if far:
                assert set(data[count:]) <= set(data[:count])
            for vertex in range(first,last+1):
                px,py,pz = struct.unpack_from('<fff', vertices, vertex*20)
                assert abs(px-x) <= dx+.001 and abs(py-y) <= dy+.001 and abs(pz-z) <= dz+.001
            cursor = last+1
        assert cursor==n and sum(r[0]+r[1] for r in ranges)==indices and not f.read()
        print(f'{site}: {cells} cells, {len(set(r[2]&0x7fffffff for r in ranges))} pages, {indices} indices verified')
