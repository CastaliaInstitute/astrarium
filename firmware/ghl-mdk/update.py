from listen import board
from pathlib import Path
import subprocess,time
root=Path('/Volumes/UF2BOOT')
info=root/'INFO_UF2.TXT'
if not info.exists():
    with board() as port:
        port.write(b'x')
        time.sleep(.15)
        port.write(b'UF2')
        time.sleep(.05)
for _ in range(50):
    if info.exists():break
    time.sleep(.2)
data=info.read_text().splitlines()
if not {'Board-ID: nRF52840-MDK-USB-DONGLE','SoftDevice: not found'} <= set(data):raise SystemExit(data)
subprocess.run(['cp','-X','ghl-lab.uf2',str(root/'GHL.UF2')],check=True)
time.sleep(3)
with board() as port:
    port.write(b'?')
    time.sleep(.25)
    print(port.read_all())
