"""Bosch, Bird and Ward (2026), https://doi.org/10.1594/PANGAEA.915420 CC BY 4.0."""
import zipfile,struct,zlib,subprocess,pathlib
folder=pathlib.Path('artifacts/mammoth/data')
folder.mkdir(parents=True,exist_ok=True)
url='https://hs.pangaea.de/Images/Documentation/Mammoth_Cave_Bosch_2020/BoschR_2020_Roaring-River.zip'
def fetch(span,f):
    subprocess.run(['curl','-fsSL','--retry','3','--max-filesize','20000000','-r',span,url,'-o',str(f)],check=True)
tail=folder/'directory.bin'
if not tail.exists():fetch('-300000',tail)
data=tail.read_bytes()
i=data.rindex(b'PK\x05\x06')
offset=int.from_bytes(data[i+16:i+20],'little')-data.index(b'PK\x01\x02')
z=zipfile.ZipFile(tail)
for info in z.filelist:
    if not info.filename.endswith((".ply","list.txt","cameras_v2.txt","00000014.jpg","00000014.txt")):continue
    path=folder/pathlib.Path(info.filename).name
    if path.exists():continue
    start=offset+info.header_offset
    fetch(f'{start}-{start+info.compress_size+1023}',folder/'record.bin')
    d=(folder/'record.bin').read_bytes()
    assert d.startswith(b'PK\x03\x04')
    n=30+sum(struct.unpack_from('<HH',d,26))
    v=d[n:n+info.compress_size]
    if info.compress_type==8:v=zlib.decompress(v,-15)
    assert len(v)==info.file_size and zlib.crc32(v)==info.CRC
    path.write_bytes(v)
    print(path,len(v),flush=True)
