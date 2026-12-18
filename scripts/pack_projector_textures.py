"""Package GPU-ready mip chains. Requires ImageMagick and Arm astcenc 5.7.1."""
import os, struct, subprocess, tempfile
from pathlib import Path

root=Path(__file__).resolve().parents[1]
assets=root/'player/projectorlauncher/src/main/assets/scene'
enc=os.environ.get('ASTCENC','astcenc')
def run(*args):
    return subprocess.check_output(args)
with tempfile.TemporaryDirectory() as temp:
    folder=Path(temp)
    for name,block in [('satellite',4),('rock',5),('ashlar',5),('canopy',5),('aerial_grass_rock',5)]:
        src=assets/(name+'.jpg')
        w,h=map(int,run('magick','identify','-format','%w %h',src).split())
        buf=bytearray(struct.pack('<4sIII',b'AST1',w,h,block))
        size=0
        level=folder/'level.png'
        target=folder/'level.astc'
        while True:
            run('magick',src,'-filter','Box','-resize',f'{w}x{h}!','-depth','8','PNG24:'+str(level))
            run(enc,'-cl',level,target,f'{block}x{block}','-medium','-silent','-j','4')
            payload=target.read_bytes()
            assert payload[:7]==bytes([0x13,0xab,0xa1,0x5c,block,block,1])
            assert len(payload)==16+16*((w+block-1)//block)*((h+block-1)//block)
            buf.extend(payload[16:])
            size+=w*h*4
            if max(w,h)==1:break
            w,h=max(1,w//2),max(1,h//2)
        (assets/(name+'.astcmips')).write_bytes(buf)
        print(name,size,len(buf)-16,flush=True)
