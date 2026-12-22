"""Package only the application and verify the resulting UF2 against the ELF."""
import struct
from pathlib import Path
from elftools.elf.elffile import ELFFile

base = 0x1000
image = bytearray()
with open('.build/app.elf','rb') as f:
    elf = ELFFile(f)
    for seg in elf.iter_segments():
        if seg['p_type'] != 'PT_LOAD' or not seg['p_filesz']:
            continue
        address = seg['p_paddr']
        if address == 0 and seg['p_filesz'] < base:  # ELF headers
            continue
        assert address == base + len(image)
        image.extend(seg.data())
    symbols = {s.name:s['st_value'] for s in elf.get_section_by_name('.symtab').iter_symbols()}
    assert symbols['__etext'] + symbols['__bss_start__']-symbols['__data_start__'] == base+len(image)
    assert struct.unpack_from('<I',image)[0] == 0x20040000
    for index, name in [(1,'Reset_Handler'),(15,'SysTick_Handler'),(17,'RADIO_IRQHandler'),
                        (26,'TIMER2_IRQHandler'),(36,'SWI0_EGU0_IRQHandler'),(55,'USBD_IRQHandler')]:
        addr = struct.unpack_from('<I',image,index*4)[0]
        assert addr == symbols[name] and addr&1 and base < addr < base+len(image),name
        assert addr != symbols.get('Default_Handler')
image.extend(b'\xff'*(-len(image)%256))
assert base+len(image)<=0xe4000
count=len(image)//256
fmt=struct.Struct('<8I256s220xI')
def header(i):
    return (0x0a324655,0x9e5d5157,0x2000,base+256*i,256,i,count,0xada52840)
path=Path('ghl-lab.uf2')
path.write_bytes(b''.join(fmt.pack(*header(i),image[256*i:256*i+256],0x0ab16f30) for i in range(count)))
data=path.read_bytes()
assert len(data)==count*512
for i,block in enumerate(fmt.iter_unpack(data)):
    assert block[:8]==header(i) and block[-1]==0x0ab16f30
    assert block[8]==image[i*256:i*256+256]
print(f'Verified {count} blocks at {base:#x} through {base+len(image)-1:#x}')
