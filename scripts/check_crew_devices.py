"""Exercise pairing, authenticated upload and reboot confirmation without Wi-Fi."""
import hashlib
import hmac
import json
import time
from pathlib import Path
from tempfile import TemporaryDirectory
import crew_devices as ota

with TemporaryDirectory() as folder:
    uid = "112233445566"
    ip = "192.168.50.2"
    data, build = ota.firmware()
    manager = ota.Devices(Path(folder))
    def beat(address):
        return manager.heartbeat("usb",["BOARD",uid,address,"0"*64])
    beat("-")
    manager.api(dict(action="pair",id=uid,ssid="Test network",password="example-only"))
    cmd,ssid,pw,key = beat("-").decode().split()
    assert cmd=="PAIR" and bytes.fromhex(ssid)==b"Test network"
    assert bytes.fromhex(pw)==b"example-only" and not beat(ip)
    assert key not in json.dumps(manager.api(dict(action="list")))
    assert "example-only" not in (Path(folder)/(uid+".json")).read_text()
    manager=ota.Devices(Path(folder))
    installed=[]
    def board(addr,method,path,body=None,headers=None):
        assert addr==ip
        if method=="GET":
            return json.dumps(dict(id=uid,nonce="a"*32,build=build if installed else "0"*64)).encode()
        assert path=="/update" and body==data
        digest=hashlib.sha256(body).hexdigest()
        assert headers["X-Image"]==digest
        assert headers["X-Proof"]==hmac.new(bytes.fromhex(key),("a"*32+":"+digest).encode(),"sha256").hexdigest()
        installed.append(True)
        return b"rebooting"
    ota.wireless=board
    manager.api(dict(action="update",id=uid))
    for _ in range(60):
        if not manager.rows[uid]["busy"]:
            break
        time.sleep(.1)
    assert manager.rows[uid]["status"]=="Updated and verified"
    print("Pairing, persisted identity, upload proof and simulated restart passed")
