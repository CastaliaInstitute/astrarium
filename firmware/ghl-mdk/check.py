"""Compare energy measurements on a single connected GHL Gazell Lab board."""
import statistics
import time
import serial
from serial.tools.list_ports import comports


def measure(port):
    rows = []
    for _ in range(12):
        port.write(b's')
        line = port.readline().strip()
        if not line.startswith(b'RSSI ') or len(line) != 161:
            raise SystemExit(f'Unexpected response {line!r}. Replug the lab board and retry.')
        rows.append(bytes.fromhex(line[5:].decode()))
    return [-statistics.median(col) for col in zip(*rows)]


def compare(off, on):
    return sorted(((b-a, 2402+i, a, b) for i, (a,b) in enumerate(zip(off,on))), reverse=True)


def main():
    ports = [p.device for p in comports() if (p.vid,p.pid)==(0xcafe,0x4005)
             and p.product and 'GHL Gazell Lab' in p.product]
    if len(ports) != 1:
        raise SystemExit('Connect exactly one GHL Gazell Lab board. Found '+str(ports))
    print('Serial port', ports[0])
    with serial.Serial(ports[0],115200,timeout=3) as port:
        time.sleep(.5)
        port.reset_input_buffer()
        input('Turn the guitar OFF, then press Return. ')
        off = measure(port)
        input('Start guitar sync close to the board, then press Return immediately. ')
        on = measure(port)
        print('MHz    off    on    change (dB), largest increases first')
        for delta, mhz, a, b in compare(off,on)[:10]:
            print(f'{mhz} {a:6.1f} {b:6.1f} {delta:+6.1f}')
        print('Other radios also affect these readings. This does not verify pairing.')


if __name__ == '__main__':
    main()
