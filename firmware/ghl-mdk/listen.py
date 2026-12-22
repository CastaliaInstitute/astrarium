"""Run the measured-channel receiver and retain the first profile with frames."""
import serial,time,pathlib
from serial.tools.list_ports import comports
def board():
    port,=[d.device for d in comports() if d.serial_number=='DDBC9CB76A35FEE8' and d.vid==0xcafe]
    return serial.Serial(port,115200,timeout=.12)
if __name__=='__main__':
    path=pathlib.Path('.build')/f'guitar-{int(time.time())}.log'
    print(path)
    with board() as p,path.open('x',buffering=1) as f:
        p.write(b'x');time.sleep(.15);p.reset_input_buffer()
        deadline=time.monotonic()+180
        i=0
        count=0
        try:
            while time.monotonic()<deadline:
                mode='mn21ba'[i%6];i+=1
                p.write(mode.encode())
                end=time.monotonic()+1.25
                while time.monotonic()<end and time.monotonic()<deadline:
                    line=p.readline().decode(errors='replace').strip()
                    if not line:continue
                    print(time.time(),mode,line,file=f)
                    if line.startswith('RX '):
                        count+=1
                        if count<=5:print(mode,line)
                        end=time.monotonic()+6
                p.write(b'x');time.sleep(.06);p.reset_input_buffer()
        finally:
            p.write(b'x')
    print('frames',count)
