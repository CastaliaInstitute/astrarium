"""Local-only projector controls for paired 175C boards."""
import hashlib
import hmac
import http.client
import ipaddress
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import threading
import time

IMAGE = Path(__file__).resolve().parents[1] / "firmware/175c/build-voice/astrarium.bin"


def firmware():
    data = IMAGE.read_bytes()
    if (not 256 < len(data) <= 0x300000 or data[0] != 0xe9 or data[12:14] != b'\x09\x00'
            or data[80:112].rstrip(b'\0') != b'astrarium' or
            hashlib.sha256(data[:-32]).digest() != data[-32:]):
        raise ValueError("Invalid application image")
    return data, data[176:208].hex()


def wireless(ip, method, path, body=None, headers=None):
    addr = ipaddress.IPv4Address(ip)
    if not addr.is_private or addr.is_loopback or addr.is_unspecified:
        raise ValueError("Expected a local board address")
    conn = http.client.HTTPConnection(str(addr), 8075, timeout=40)
    try:
        conn.request(method, path, body, headers or {})
        reply = conn.getresponse()
        if reply.status != 200:
            raise ValueError("Board rejected request")
        return reply.read(1024)
    finally:
        conn.close()


class Devices:
    def __init__(self, directory=None):
        self.root = directory or Path.home()/".astrarium"/"paired"
        self.root.mkdir(mode=0o700, parents=True, exist_ok=True)
        self.rows = {}
        self.jobs = {}
        self.lock = threading.Lock()
        for f in self.root.glob("*.json"):
            if re.fullmatch("[a-f0-9]{12}", f.stem):
                self.rows[f.stem] = dict(json.loads(f.read_text()), seen=0, status="Last known address")

    def save(self, uid):
        row = self.rows[uid]
        temp = self.root/(uid+".tmp")
        with os.fdopen(os.open(temp, os.O_WRONLY|os.O_TRUNC|os.O_CREAT, 0o600), "w") as f:
            json.dump({k:row.get(k) for k in ("key","ip","build")}, f)
        temp.replace(self.root/(uid+".json"))

    def heartbeat(self, port, fields):
        _, uid, ip, build = fields
        if not re.fullmatch("[a-f0-9]{12}", uid) or not re.fullmatch("[a-f0-9]{64}", build):
            return b''
        with self.lock:
            row = self.rows.setdefault(uid, dict(status="USB ready"))
            row.update(port=port, seen=time.monotonic(), build=build)
            if ip != "-" and ip != row.get("ip"):
                row.update(ip=str(ipaddress.IPv4Address(ip)), status="Wi-Fi connected")
                if row.get("key"):
                    self.save(uid)
            return self.jobs.pop(uid, b'')

    @staticmethod
    def network():
        try:
            listing=subprocess.check_output(["/usr/sbin/networksetup","-listallhardwareports"],text=True,timeout=3)
            device=re.search(r"Hardware Port: Wi-Fi\s+Device: (en[0-9]+)",listing)
            if device:
                output=subprocess.check_output(["/usr/sbin/networksetup","-getairportnetwork",device[1]],text=True,timeout=3)
                name=output.partition(": ")[2].rstrip("\n")
                if name and name!="<redacted>" and len(name.encode())<=32:
                    return name
        except (OSError,subprocess.SubprocessError):
            pass
        return ""

    def api(self, req):
        if req.get("action")=="network":
            return {"ssid":self.network()}
        with self.lock:
            action = req.get("action")
            if action == "list":
                try:
                    build = firmware()[1][:12]
                except (OSError, ValueError):
                    build = None
                return dict(build=build, boards=[dict(id=k, port=Path(r.get("port","")).name,
                    usb=time.monotonic()-r["seen"]<4, ip=r.get("ip"), paired=bool(r.get("key")),
                    build=r["build"][:12], status=r["status"], busy=r.get("busy",False))
                    for k,r in self.rows.items()])
            uid = req.get("id")
            if action=="ble-save":
                key=req.get("key","")
                build=req.get("build","")
                if (not re.fullmatch("[0-9a-f]{12}",uid) or not re.fullmatch("[0-9a-f]{64}",key)
                        or not re.fullmatch("[0-9a-f]{64}",build)):
                    raise ValueError
                row=self.rows.setdefault(uid,dict(seen=0))
                row.update(key=key,build=build,ip=None,status="Joining Wi-Fi…")
                self.save(uid)
                return {"ok":True}
            row = self.rows.get(uid)
            if not row or row.get("busy"):
                raise ValueError("Board unavailable")
            if action=="ble-open":
                if time.monotonic()-row["seen"]>=4:
                    raise ValueError
                self.jobs[uid]=b"WIFI\n"
                row.update(status="Use Connect via Bluetooth within two minutes")
            elif action=="ble-ip":
                ip=ipaddress.IPv4Address(req["ip"])
                if not ip.is_private or ip.is_loopback or ip.is_unspecified or not row.get("key"):
                    raise ValueError
                row.update(ip=str(ip),status="Wi-Fi connected")
                self.save(uid)
            elif action == "pair":
                ssid, password = req.get("ssid","").encode(), req.get("password","").encode()
                if not 1<=len(ssid)<=32 or not 8<=len(password)<=63 or time.monotonic()-row["seen"]>=4:
                    raise ValueError("Connect USB and check Wi-Fi details")
                key = row.get("key") or secrets.token_hex(32)
                row.update(key=key, ip=None, status="Joining Wi-Fi…")
                self.save(uid)
                self.jobs[uid] = f"PAIR {ssid.hex()} {password.hex()} {key}\n".encode()
            elif action in ("check","update") and row.get("ip") and row.get("key"):
                row.update(busy=True, status="Contacting board…")
                threading.Thread(target=self.transfer,args=(uid,action),daemon=True).start()
            else:
                raise ValueError("Pair over USB first")
            return {"ok":True}

    def transfer(self,uid,action):
        row = self.rows[uid]
        ip = row["ip"]
        def probe():
            info = json.loads(wireless(ip,"GET","/device"))
            if info["id"]!=uid or not re.fullmatch("[0-9a-f]{32}",info["nonce"]):
                raise ValueError("Identity mismatch")
            return info
        try:
            info = probe()
            row.update(build=info["build"],status="Online")
            if action=="update":
                data, build = firmware()
                digest = hashlib.sha256(data).hexdigest()
                proof = hmac.new(bytes.fromhex(row["key"]),(info["nonce"]+":"+digest).encode(),"sha256").hexdigest()
                row.update(status="Sending firmware over Wi-Fi…")
                if wireless(ip,"POST","/update",data,{"X-Image":digest,"X-Proof":proof})!=b"rebooting":
                    raise ValueError("No confirmation")
                row.update(status="Verifying restart…")
                for _ in range(20):
                    time.sleep(1.5)
                    try:
                        if probe()["build"]==build:
                            row.update(build=build,status="Updated and verified")
                            break
                    except (OSError,ValueError,http.client.HTTPException):
                        pass
                else:
                    row.update(status="Restart unconfirmed. Check USB.")
            with self.lock:
                self.save(uid)
        except (OSError,ValueError,KeyError,TypeError,http.client.HTTPException):
            row.update(status="Could not verify board. Check connection and retry.")
        finally:
            row.update(busy=False)
