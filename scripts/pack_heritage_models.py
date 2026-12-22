"""Losslessly index the triangle streams in the generated projector asset directory."""
from pathlib import Path
import struct
import sys


def pack(raw):
    groups, = struct.unpack_from('>I', raw)
    if not 1 <= groups <= 8:
        raise ValueError('Invalid structure group count')
    out = bytearray(struct.pack('>i', -groups))
    offset = 4
    for _ in range(groups):
        count, size = struct.unpack_from('>II', raw, offset)
        offset += 8
        if count % 3 or not 0 < count <= 250000 or not 0 < size <= 16000000:
            raise ValueError('Invalid vertex or image count')
        end = offset + count * 32
        table = {}
        indices = []
        for j in range(offset, end, 32):
            vertex = raw[j:j+32]
            indices.append(table.setdefault(vertex, len(table)))
        vertices = list(table)
        if b''.join(vertices[i] for i in indices) != raw[offset:end]:
            raise ValueError('Index round trip failed')
        fmt = 'H' if len(table) <= 65535 else 'I'
        out.extend(struct.pack('>III', count, size, len(table)))
        out.extend(b''.join(vertices))
        out.extend(struct.pack(f'<{count}{fmt}', *indices))
        out.extend(raw[end:end+size])
        offset = end + size
    if offset != len(raw):
        raise ValueError('Truncated or trailing structure data')
    return out


if __name__ == '__main__':
    source, output = map(Path, sys.argv[1:])
    if source.resolve() == output.resolve():
        raise ValueError('Use a separate build directory')
    output.mkdir(parents=True, exist_ok=True)
    for path in sorted(source.glob('*.structure')):
        (output / path.name).write_bytes(pack(path.read_bytes()))
