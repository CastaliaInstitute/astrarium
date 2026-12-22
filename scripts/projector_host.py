#!/usr/bin/env python3
"""Run the two Astrarium PWAs, their LAN relay, and a disk-backed Gaia catalog."""
import argparse
from functools import cached_property, partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import ssl
from threading import Lock
from urllib.parse import parse_qs, urlsplit

import numpy as np
import star_server
from communicator_votes import Ballots

BALLOT = "/api/nautilus-ballot"

ROOT = Path(__file__).resolve().parents[1]
FLIGHT = "/api/nautilus-flight"
CREW = "/api/nautilus-crew"
CAMERA = "/api/nautilus-camera"
SCREENS = {"front", "port", "starboard"}
VIEWS = SCREENS | {"follow", "cockpit"}
STATIONS = {"helm", "engineering", "navigation"}


class ProjectorServer(ThreadingHTTPServer):
    def __init__(self, address):
        self.lock = Lock()
        self.ballots = Ballots()
        self.flight = {}
        self.crew = {}
        self.cameras = {}
        self.sequence = 0
        super().__init__(address, partial(Handler, directory=ROOT / "parent-pwa"))

    @cached_property
    def solar_sky(self):
        # One sample per occupied angular cell in the brightest band.
        # Real distances are unavailable here. This is a solar-system sky background.
        manifest = star_server.MANIFEST
        level = Path(star_server.CATALOG) / "L0"
        keys = np.fromfile(level / "sky_index.bin", dtype="<u8").reshape(-1, 2)[:, 0]
        keys = np.union1d(keys, np.fromfile(level / "shell_index.bin", dtype="<u8").reshape(-1, 2)[:, 0])
        ra_bins, dec_bins = manifest["ra_bins"], manifest["dec_bins"]
        keys = keys[::max(1, (len(keys) + 29999) // 30000)]
        ra = ((keys // dec_bins + .5) / ra_bins) * 2 * np.pi
        dec = ((keys % dec_bins + .5) / dec_bins - .5) * np.pi
        return np.column_stack((ra, dec)).astype("<f4").tobytes()


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        if self.path.startswith("/api/nautilus-"):
            self.send_header("Cache-Control", "no-store")
        super().end_headers()

    _send = star_server.Handler._send

    def reply(self, code, value):
        self._send(code, json.dumps(value, allow_nan=False).encode())

    def do_GET(self):
        url = urlsplit(self.path)
        if url.path == "/Mission-planner.html":
            name = "Mission-planner.html"
            try:
                guide = (ROOT / "artifacts" / "docents" / name).read_bytes()
            except FileNotFoundError:
                self.send_error(404, "Build the mission guides first")
                return
            self._send(200, guide, "text/html; charset=utf-8")
        elif url.path == "/api/v1/solar-sky":
            try:
                sky = self.server.solar_sky
            except (OSError, ValueError, KeyError):
                self.reply(503, {"error": "Gaia sky sample unavailable"})
                return
            self._send(200, sky, "application/octet-stream")
        elif url.path.startswith("/api/v1/"):
            star_server.Handler.do_GET(self)
        elif url.path in (FLIGHT, CREW, CAMERA):
            with self.server.lock:
                value = {
                    FLIGHT: self.server.flight,
                    CREW: self.server.crew,
                    CAMERA: self.server.cameras.get(self.screen(url), {}),
                }[url.path]
                body = json.dumps(value).encode()
            self._send(200, body)
        else:
            super().do_GET()

    @staticmethod
    def screen(url):
        return parse_qs(url.query).get("screen", [""])[0]

    def do_POST(self):
        url = urlsplit(self.path)
        if url.path in ("/api/crew-devices","/api/crew-fpv","/api/crew-state","/api/crew-scope"):
            origin = "http://127.0.0.1:" + str(self.server.server_port)
            if (self.client_address[0]!="127.0.0.1" or self.headers.get("Origin")!=origin
                    or self.headers.get("Host")!=origin[7:] or not hasattr(self.server,"devices")):
                self.reply(403,{"error":"Open the local USB projector"})
                return
            try:
                n=int(self.headers.get("Content-Length","0"))
                if not 0<n<=65536:
                    raise ValueError
                raw=self.rfile.read(n)
                if url.path=="/api/crew-scope" and hasattr(self.server,"usb_crew"):
                    change=json.loads(raw)
                    if (change.get("room")!=self.server.usb_code or change.get("op") not in ("G","Z","K")
                            or not all(type(change.get(k))==int and abs(change[k])<=1000 for k in ("x","y"))):
                        raise ValueError
                    self.server.usb_crew.globe.move(change["op"],change["x"],change["y"])
                    self.reply(200,self.server.usb_crew.globe.state)
                    return
                if url.path == "/api/crew-state":
                    if raw != b"state":
                        raise ValueError
                    self.reply(200, self.server.devices.mirrors.snapshot(self.server.devices))
                    return
                if url.path=="/api/crew-devices":
                    req=json.loads(raw)
                    if not isinstance(req,dict):
                        raise ValueError
                    self.reply(200,self.server.devices.api(req))
                else:
                    if (not hasattr(self.server,"usb_crew") or self.headers.get("X-Room")!=self.server.usb_code):
                        raise ValueError
                    self.server.usb_crew.publish(self.headers.get("X-Scene"),raw)
                    self.reply(200,{"ok":True})
            except (ValueError,TypeError,OSError,AttributeError):
                self.reply(400,{"error":"Check board, Wi-Fi settings and firmware"})
            return
        if url.path not in (FLIGHT, CREW, CAMERA, BALLOT):
            self.reply(404, {"error": "Unknown relay"})
            return
        if self.headers.get_content_type() != "application/json":
            self.reply(415, {"error": "Expected JSON"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 16384:
                self.reply(413, {"error": "Invalid relay payload size"})
                return
            packet = json.loads(self.rfile.read(length))
            json.dumps(packet, allow_nan=False)
            if not isinstance(packet, dict):
                raise ValueError
            if url.path == BALLOT:
                with self.server.lock:
                    result = self.server.ballots.handle(packet)
                    if (result[0]==200 and packet.get("action")=="view" and hasattr(self.server,"usb_crew")
                            and packet.get("room")==self.server.usb_code):
                        self.server.usb_crew.annotate(result[1])
                self.reply(*result)
                return
            self.accept(url, packet)
        except (ValueError, UnicodeError, TypeError):
            self.reply(400, {"error": "Invalid relay packet"})
            return
        self.reply(200, {"ok": True})

    def accept(self, url, packet):
        server = self.server
        with server.lock:
            if url.path == FLIGHT:
                since = packet.get("activeSince")
                if (packet.get("kind") not in {"local", "world"}
                        or type(since) not in (int, float)
                        or not isinstance(packet.get("state"), dict)):
                    raise ValueError
                if since >= server.flight.get("activeSince", 0):
                    server.flight = packet
            elif url.path == CREW:
                station, command = packet.get("station"), packet.get("command")
                if station not in STATIONS or not isinstance(command, dict):
                    raise ValueError
                server.sequence += 1
                server.crew[station] = {"sequence": server.sequence, "command": command}
            else:
                screen, camera = self.screen(url), packet.get("camera")
                if screen not in SCREENS or camera not in VIEWS:
                    raise ValueError
                server.sequence += 1
                server.cameras[screen] = {"sequence": server.sequence, "camera": camera}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalog", required=True, type=Path, help="directory on the USB drive that contains manifest.json")
    parser.add_argument("--bind", default="0.0.0.0")
    parser.add_argument("--port", default=8900, type=int)
    parser.add_argument("--cert", type=Path)
    parser.add_argument("--key", type=Path)
    args = parser.parse_args()
    if bool(args.cert) != bool(args.key):
        parser.error("--cert and --key must be supplied together")
    star_server.CATALOG = str(args.catalog.resolve())
    try:
        star_server.load_catalog()
    except (OSError, ValueError, KeyError) as error:
        parser.error(f"could not open catalog: {error}")
    with ProjectorServer((args.bind, args.port)) as server:
        if args.cert:
            context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
            context.load_cert_chain(args.cert, args.key)
            server.socket = context.wrap_socket(server.socket, server_side=True)
        print(f"Astrarium LAN host on {args.bind}:{server.server_port}", flush=True)
        server.serve_forever()


if __name__ == "__main__":
    main()
