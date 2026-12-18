"""Pack HY320 normal and color attributes without changing positions or topology."""
import struct
import sys
import zlib
from pathlib import Path

source, target = map(Path, sys.argv[1:])
raw = (source / 'terrain.bin').read_bytes()
count, = struct.unpack_from('<I', raw)
result = bytearray(raw[:4])
offset = 4
for _ in range(count):
    _, vertices, indices = struct.unpack_from('<III', raw, offset)
    result.extend(raw[offset:offset+28])
    offset += 28
    end = offset + 36 * vertices
    for point in struct.iter_unpack('<12s6f', memoryview(raw)[offset:end]):
        result.extend(struct.pack('<12s6e', *point))
    offset = end + indices * 4
    result.extend(raw[end:offset])
if offset != len(raw):
    raise ValueError('Terrain length mismatch')
mask = bytearray((source / 'chambers.bin').read_bytes())
# Only carry the visibility cache forward if it matched the original survey.
if struct.unpack_from('<I', mask)[0] == zlib.crc32(raw):
    struct.pack_into('<I', mask, 0, zlib.crc32(result))
else:
    struct.pack_into('<I', mask, 0, zlib.crc32(result) ^ 0xffffffff)
target.mkdir(parents=True, exist_ok=True)
(target / 'terrain.bin').write_bytes(result)
(target / 'chambers.bin').write_bytes(mask)
