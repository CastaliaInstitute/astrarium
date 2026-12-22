"""Package browser-sized textures while preserving the atlas meshes and rigs."""
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
import json
from pathlib import Path
import struct
import sys

from PIL import Image


def repack(source, destination):
    data = memoryview(source.read_bytes())
    magic, version, size = struct.unpack_from("<4sII", data)
    json_size, json_type = struct.unpack_from("<I4s", data, 12)
    assert (magic, version, size, json_type) == (b"glTF", 2, len(data), b"JSON")
    document = json.loads(bytes(data[20:20 + json_size]))
    bin_size, bin_type = struct.unpack_from("<I4s", data, 20 + json_size)
    assert bin_type == b"BIN\x00" and 28 + json_size + bin_size == size
    buffer = data[28 + json_size:]
    if len(document["buffers"]) != 1 or document.get("extensionsUsed"):
        destination.write_bytes(data)
        return

    textures = {image["bufferView"]: image["mimeType"] for image in document.get("images", [])
                if "bufferView" in image}
    packed = bytearray()
    for index, view in enumerate(document["bufferViews"]):
        offset, length = view.get("byteOffset", 0), view["byteLength"]
        segment = buffer[offset:offset + length]
        mime = textures.get(index)
        if mime in {"image/jpeg", "image/png"}:
            with Image.open(BytesIO(segment)) as image:
                image.thumbnail((768, 768), Image.Resampling.LANCZOS)
                encoded = BytesIO()
                if mime == "image/jpeg":
                    image.convert("RGB").save(encoded, "JPEG", quality=77, optimize=True)
                else:
                    image.save(encoded, "PNG", optimize=True)
                if encoded.tell() < length:
                    segment = encoded.getvalue()
        packed.extend(b"\0" * (-len(packed) % 4))
        view["byteOffset"], view["byteLength"] = len(packed), len(segment)
        packed.extend(segment)
    packed.extend(b"\0" * (-len(packed) % 4))
    document["buffers"][0]["byteLength"] = len(packed)
    header = json.dumps(document, separators=(",", ":")).encode()
    header += b" " * (-len(header) % 4)
    with destination.open("wb") as output:
        output.write(struct.pack("<4sIII4s", b"glTF", 2, 28 + len(header) + len(packed), len(header), b"JSON"))
        output.write(header)
        output.write(struct.pack("<I4s", len(packed), b"BIN\x00"))
        output.write(packed)


def main(source_dir, destination_dir):
    destination_dir.mkdir(parents=True, exist_ok=True)
    files = sorted({source_dir / Path(line.strip()).name for line in sys.stdin if line.strip()})
    with ThreadPoolExecutor(max_workers=6) as pool:
        list(pool.map(lambda file: repack(file, destination_dir / file.name), files))
    original_size = sum(file.stat().st_size for file in files)
    output_size = sum((destination_dir / file.name).stat().st_size for file in files)
    print(f"Packed {len(files)} models: {original_size / 1e6:.0f} MB → {output_size / 1e6:.0f} MB")


if __name__ == "__main__":
    main(*(Path(arg) for arg in sys.argv[1:]))
