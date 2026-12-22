#!/usr/bin/env python3
"""Restore the licensed Scan the World specimen used in the Qin tour."""
from hashlib import sha256
from pathlib import Path
from urllib.request import urlopen

URL = ('https://zenodo.org/api/records/21248299/files/'
       '75cbd6b1aeccb1959a8eb9b1a42da7ed_normalized.glb/content')
SHA256 = 'e42d3ee35269beb05c86572ee2a7b63a00992749cedde03f9fd1acd20776fe15'
TARGET = Path(__file__).resolve().parents[1] / 'parent-pwa/heritage/qin/warrior.glb'


def main():
    if TARGET.exists() and sha256(TARGET.read_bytes()).hexdigest() == SHA256:
        print('Scan already verified.')
        return
    with urlopen(URL, timeout=120) as response:
        content = response.read()
    if sha256(content).hexdigest() != SHA256:
        raise ValueError('Downloaded scan does not match the pinned checksum')
    TARGET.parent.mkdir(parents=True, exist_ok=True)
    TARGET.write_bytes(content)
    print('Scan restored.')


if __name__ == '__main__':
    main()
