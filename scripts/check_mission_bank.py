"""Verify GeneralUser GM coverage and optionally verify the projector APK copy."""
import hashlib
from pathlib import Path
import struct
import sys
import zipfile

root = Path(__file__).resolve().parents[1] / "parent-pwa"
folder = root / "vendor/gm-1"
bank = b"".join((folder / name).read_bytes() for name in ("bank-aa", "bank-ab"))
assert hashlib.sha256(bank).hexdigest() == "f45b6b4a68b6bf3d792fcbb6d7de24dc701a0f89c5900a21ef3aaece993b839a"
# SF2 preset headers are 38 bytes. Exclude the terminal EOP record.
start = bank.rindex(b"phdr") + 8
size, = struct.unpack_from("<I", bank, start - 4)
assert size % 38 == 0
patches = [struct.unpack_from("<HH", bank, offset + 20)
           for offset in range(start, start + size - 38, 38)]
assert {program for program, group in patches if group == 0} == set(range(128))
assert len({program for program, group in patches if group == 128}) == 11
print("Verified all 128 GM programs and 11 drum kits")
if len(sys.argv) > 1:
    with zipfile.ZipFile(sys.argv[1]) as apk:
        for path in [*folder.iterdir(), *root.glob("missions/*.mid"), root / "saucer-mission-music.js"]:
            if path.is_file() and not path.name.startswith("."):
                assert apk.read("assets/pwa/" + path.relative_to(root).as_posix()) == path.read_bytes(), path
    print("Projector APK matches local assets")
