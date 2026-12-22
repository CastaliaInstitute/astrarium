"""Three USB peers sharing a disposable local room."""
import os
import json
from urllib.request import urlopen, Request
import pty
import subprocess
import sys
import time
from pathlib import Path


pairs = [pty.openpty() for _ in range(3)]
host = subprocess.Popen([sys.executable, str(Path(__file__).with_name("astrarium_usb.py")),
                         *(os.ttyname(s) for m,s in pairs), "--listen", "18953"],
                        stdout=subprocess.PIPE, text=True)
try:
    url=host.stdout.readline().strip()
    assert "18953" in url
    def view():
        body=json.dumps(dict(room=url.split("=")[1],action="view")).encode()
        return json.load(urlopen(Request("http://127.0.0.1:18953/api/nautilus-ballot",body,
                            {"Content-Type":"application/json"})))
    for _ in pairs:
        assert "connected" in host.stdout.readline()

    def send(i, op, a, scene=1):
        os.write(pairs[i][0], f"ASTRO1 {op} {scene} {a} 0 123 1 1 0\n".encode())

    def expect(i, text):
        import select
        end = time.monotonic()+4
        data = b""
        while time.monotonic()<end:
            fd = pairs[i][0]
            ready=select.select([m for m,s in pairs],[],[],.2)[0]
            for other in ready:
                if other!=fd:
                    os.read(other,4096)
            if fd in ready:
                data += os.read(fd,4096)
                if text.encode() in data:
                    return
        raise AssertionError((text,data[-120:]))

    for i,role in enumerate((0,1,5)):
        expect(i,f"CREW -1 0 {role}")
    send(0,"R",0)
    expect(0,"CREW 0 0 0")
    send(1,"R",0)
    expect(1,"CREW -1 1 1")
    send(1,"R",1)
    send(2,"R",2)
    expect(0,"CREW 0 6 0")
    send(2,"V",2)
    expect(0,"VOTES 0 0 1 0")
    send(0,"V",2)
    for i in range(3):
        expect(i,"ASTRO1 2 2 1")
    send(1,"R",-1,2)
    expect(2,"CREW 2 1 5")
    send(2,"R",1,2)
    expect(0,"CREW 0 2 0")
    send(2,"F",80,2)
    time.sleep(.25)
    assert not view()["pose"]
    send(1,"R",5,2)
    expect(0,"CREW 0 34 0")
    send(1,"F",60,2)
    for _ in range(15):
        time.sleep(.1)
        if view()["pose"]:
            break
    assert view()["fpv"] and view()["pose"]["mode"]=="fly"
    expect(2,"RANGE ")
    send(2,"R",6,2)
    expect(0,"CREW 0 96 0")
    send(2,"M",1,2)
    expect(2,"SENT")
    assert view()["callout"]=="Slow down"
    print("Helm, Navigator and Communication passed")
    print("Three roles, duplicate rejection, voting, shared travel and role handoff passed")
finally:
    host.terminate()
    host.wait()
    for m,s in pairs:
        os.close(m)
        os.close(s)
