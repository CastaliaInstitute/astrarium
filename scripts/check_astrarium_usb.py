"""Exercise a single-visitor USB tour on a pseudo-terminal without a board."""
import json
import os
import pty
import select
import subprocess
import sys
import time
from urllib.request import Request, urlopen

master, slave = pty.openpty()
bridge = subprocess.Popen([sys.executable, os.path.join(os.path.dirname(__file__), "astrarium_usb.py"),
                           os.ttyname(slave), "--listen", "18952"], stdout=subprocess.PIPE, text=True)
try:
    screen = bridge.stdout.readline().strip()
    assert screen.startswith("http://127.0.0.1:18952/")
    assert "connected" in bridge.stdout.readline()
    def wait_frame(seq, stage):
        end = time.monotonic() + 3
        while time.monotonic() < end:
            if select.select([master], [], [], .3)[0]:
                data = os.read(master, 4096).decode()
                if f"ASTRO1 {seq} 0 {stage} " in data:
                    return
        raise AssertionError((seq,stage))

    def emit(op, seq, a=0, b=0):
        os.write(master, f"ASTRO1 {op} {seq} {a} {b} 2 0 1 0\n".encode())

    wait_frame(1,0)
    emit("V", 1)
    wait_frame(2,1)
    for _ in range(4):
        emit("F", 2, 60, 40)
        time.sleep(.09)
    def gauges():
        data = json.dumps(dict(action="view",room=screen.split("=")[-1])).encode()
        with urlopen(Request("http://127.0.0.1:18952/api/nautilus-ballot",data,
                             {"Content-Type":"application/json"}), timeout=2) as response:
            return json.load(response)["instruments"]
    active = gauges()
    assert active["speed"] > 0 and active["altitude"] > 123
    emit("S", 2)
    time.sleep(.15)
    assert gauges()["speed"] == 0
    emit("V",2,1)
    wait_frame(3,2)
    emit("V",3)
    wait_frame(4,0)
    print("USB tour, motion telemetry, release and return passed")
finally:
    bridge.terminate()
    bridge.wait()
    os.close(master)
    os.close(slave)
