#!/usr/bin/env python3
"""Join an existing UNESCO room over USB or run a local single-visitor tour."""
import argparse
import crew_speech
from crew_globe import Globe
import heritage_story
import io
from crew_devices import Devices
from astrolabe_mirror import Mirrors
import json
import re
import secrets
import threading
import time
from urllib.request import Request, urlopen
from urllib.error import HTTPError

import serial
from heritage_story import SITES, SPANS, instruments, elevation


def packet(state, vote=-1, busy=False):
    site = list(SITES).index(state["site"]) if state["site"] in SITES else 0
    stage = 2 if state.get("detail") else int(bool(state["site"]))
    gauges = state.get("instruments") or {}
    if stage and not gauges:
        gauges = instruments(dict(site=state["site"],pose=default_pose(state)),0)
    if state.get("route") is not None:stage=2
    if state.get("mission"):
        stage=2 if state.get("answer") else 1
    scene = int(state["scene"].split("-")[1])
    return (f'ASTRO1 {scene} {site} {stage} {round(gauges.get("speed", 0))} '
            f'{gauges.get("altitude", -1)} {gauges.get("azimuth", 150)} {vote} {int(busy)}\n').encode()


ROLES = ("Conductor", "Navigator", "Scientist", "Cartographer", "Explorer", "Helm", "Communication")
HELM, COMMS = 5, 6
MESSAGES = ("Ready!", "Slow down", "Look here!", "I need help")


def default_pose(state):
    return dict(angle=.52, height=1.12 if state["site"]=="Machu Picchu" else .55, mode="fly")


class Crew:
    """Coordinate one local USB group. Only one device may hold each role."""
    def __init__(self):
        self.roles = {}
        self.globe=Globe()
        self.frame = None
        self.message = None
        self.lock = threading.Lock()

    def publish(self, scene, raw):
        from PIL import Image
        with Image.open(io.BytesIO(raw), formats=["JPEG"]) as img:
            if img.size != (224,224):
                raise ValueError("Frame size")
            out = io.BytesIO()
            img.convert("RGB").save(out,"JPEG",quality=55)
            data = out.getvalue()
        if len(data)>16384:
            raise ValueError("Frame too large")
        self.frame = (scene,time.monotonic(),data)

    def annotate(self, state):
        with self.lock:
            state["fpv"] = HELM in self.roles.values()
            if not state.get("site") and not state.get("mission"):
                state["globe"]=self.globe.state
            msg = self.message
            if msg and msg[0]==state["scene"] and time.monotonic()-msg[1]<6:
                state["callout"] = msg[2]

    def claim(self, port, role):
        with self.lock:
            if role == -1:
                self.roles.pop(port, None)
            elif 0 <= role < len(ROLES) and role not in self.roles.values():
                self.roles[port] = role
            return self.roles.get(port, -1)

    def status(self, port, start):
        with self.lock:
            mask = sum(1 << r for p, r in self.roles.items() if p != port)
            return f"CREW {self.roles.get(port, -1)} {mask} {start}\n".encode()


def run(port, request, solo, crew=None, start=0, devices=None):
    device = secrets.token_hex(12)
    vote, busy, scene = -1, False, None
    state = None
    refresh = 0
    while True:
        try:
            with serial.Serial(port, 115200, timeout=.035, write_timeout=1.5, exclusive=True) as cable:
                speech=crew_speech.Turn()
                last_frame = 0
                role = crew.roles.get(port, -1) if crew else -1
                scene, refresh = None, 0
                print("USB connected", port, flush=True)
                while True:
                    fields = cable.readline().decode("ascii", "ignore").strip().split()
                    if len(fields)==5 and fields[0] in ("PCM","UTT"):
                        speech.receive(fields,cable,state,role,ROLES)
                    if devices and len(fields)==4 and fields[0]=="BOARD":
                        command=devices.heartbeat(port,fields)
                        if command:
                            cable.write(command)
                    if len(fields) == 9 and fields[0] == "ASTRO1":
                        op = fields[1]
                        try:
                            seq,a,b,frames,contacts,touch,page = map(int,fields[2:])
                        except ValueError:
                            continue
                        if op == "H":
                            if devices and 0 <= page <= 7:
                                devices.mirrors.report(port, page, ROLES[role] if role >= 0 else "Choosing",
                                                       state, crew.globe.state if crew else {})
                            print(f"{port} scene={seq} site={a} stage={b} frames={frames} touches={contacts} "
                                  f"touch_chip={touch} page={page}", flush=True)
                        elif scene == f"visit-{seq}":
                            if crew and op=="T":
                                confirmed=speech.take(seq,role,a)
                                if not confirmed:
                                    continue
                                op,a,_=confirmed
                                if op=="P":
                                    cable.write(f"PAGE {a}\n".encode())
                                elif op=="A":
                                    crew.message=(scene,time.monotonic(),ROLES[role]+" · "+a)
                            if crew and role==0 and not state.get("site") and not state.get("mission") and op in ("G","Z","K"):
                                pick=crew.globe.move(op,a,b)
                                if pick is not None:
                                    cable.write(f"PICK {seq} {pick}\n".encode())
                            elif crew and op=="J" and role==0 and 0<=a<heritage_story.OFFSET+len(heritage_story.FLIGHTS):
                                request("launch",scene=scene,index=a)
                            elif crew and op == "R":
                                speech.reset()
                                role = crew.claim(port, a)
                                print(port, ROLES[role] if role >= 0 else "Choosing", flush=True)
                            elif crew and role < 0:
                                continue
                            elif op == "V" and 0 <= a < len(state["choices"]):
                                choice = state["choices"][a]
                                result = request("vote", scene=scene, device=device, choice=choice)
                                if result.get("choice") == choice:
                                    vote = a
                                    if solo and (not crew or role == 0):
                                        request("advance", scene=scene, choice=choice)
                            elif crew and role==COMMS and op=="M" and 0<=a<len(MESSAGES):
                                crew.message=(scene,time.monotonic(),MESSAGES[a])
                                cable.write(b"SENT\n")
                            elif op in ("S","F","D") and (not crew or role==HELM):
                                result = request("steer", scene=scene, device=device,
                                                 mode={"S":"stop","F":"fly","D":"drive"}[op],
                                                 x=a/100, y=b/100)
                                busy = result.get("error") == "In use" and op != "S"
                            refresh = 0
                    if time.monotonic() >= refresh:
                        state = request("tally" if crew else "view")
                        if "pictures" not in state:
                            raise RuntimeError("UNESCO room unavailable")
                        if scene != state["scene"]:
                            scene = state["scene"]
                            vote, busy = -1, False
                        data = packet(state, vote, busy)
                        if crew:
                            data=f"DEST {state.get('route',-1)}\nSTUDY {state.get('study',-1)}\n".encode()+data
                            data+=speech.poll(state,role)
                            counts = list(state["counts"].values())
                            counts.extend([0] * (4 - len(counts)))
                            data += crew.status(port, start) + ("VOTES %d %d %d %d\n" % tuple(counts)).encode()
                            if state.get("site"):
                                height=elevation(state["site"],state.get("pose") or default_pose(state))
                                distance=round(SPANS[state["site"]]*(1.06+.17*height))
                                data+=f"RANGE {distance}\n".encode()
                            frame=crew.frame
                            globe=role==0 and not state.get("site") and not state.get("mission")
                            if globe:
                                data+=("FOCUS "+crew.globe.state["short"]+"\n").encode()
                            if ((globe or role==HELM and state.get("site")) and frame and frame[0]==scene and frame[1]>last_frame
                                    and time.monotonic()-frame[1]<1):
                                last_frame=frame[1]
                                data+=f"FPV {len(frame[2])}\n".encode()+frame[2]
                        cable.write(data)
                        refresh = time.monotonic() + (.105 if crew and role==0 and not state.get("site") else .2)
        except (serial.SerialException, OSError) as error:
            if crew and not isinstance(error, serial.SerialTimeoutException):
                crew.claim(port, -1)
            print("Reconnect:", error, flush=True)
            time.sleep(2)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ports", nargs="+", help="One solo board or 2–7 local crew boards")
    parser.add_argument("--room", help="Existing facilitator's UNESCO room")
    parser.add_argument("--server", default="http://127.0.0.1:8900")
    parser.add_argument("--listen", type=int, default=8951)
    parser.add_argument("--resume-solo", type=argparse.FileType("r"),
                        help="Restore a solo room and story selection from a saved view JSON with room code")
    args = parser.parse_args()
    if len(set(args.ports)) != len(args.ports) or len(args.ports) > len(ROLES):
        parser.error("Use up to seven distinct board ports")
    if args.room and len(args.ports) > 1:
        parser.error("Crew mode hosts its own local room. Omit --room.")
    if args.resume_solo:
        with args.resume_solo as saved:
            state = json.load(saved)
        site, detail = state.get("site"), state.get("detail")
        if (args.room or not re.fullmatch(r"[0-9a-f]{8}", state.get("room", ""))
                or not re.fullmatch(r"visit-[0-9]+", state.get("scene", ""))
                or (site is not None and site not in SPANS)
                or (detail is not None and (not site or detail not in SITES[site][4]))):
            parser.error("invalid solo room snapshot")
    if args.room:
        def request(action, **values):
            body = json.dumps(dict(room=args.room.lower(), action=action, **values)).encode()
            req = Request(args.server.rstrip("/") + "/api/nautilus-ballot", body,
                          {"Content-Type": "application/json"})
            try:
                with urlopen(req, timeout=1) as response:
                    return json.load(response)
            except HTTPError as error:
                return json.load(error)
        run(args.ports[0], request, False)
    else:
        from projector_host import ProjectorServer
        with ProjectorServer(("127.0.0.1", args.listen)) as server:
            _, session = server.ballots.handle(dict(action="open", heritage=True))
            code = session["room"]
            if args.resume_solo:
                room = server.ballots.rooms.pop(code)
                code = session["room"] = state["room"]
                room.update(scene=state["scene"], site=site, detail=detail)
                if state.get("route") is not None:
                    room["route"]=state["route"]
                if state.get("study") is not None:
                    room["study"]=state["study"]
                    if state.get("answer"):
                        room["answer"]=state["answer"]
                if state.get("pose") and site:
                    pose = state["pose"]
                    room["pose"] = dict(angle=float(pose["angle"]), height=float(pose["height"]),
                                        mode=pose["mode"])
                server.ballots.rooms[code] = room

            def request(action, **values):
                with server.lock:
                    # Keep the local bench session available between USB reconnects.
                    server.ballots.rooms[code]["end"] = float("inf")
                    if action=="launch":
                        room=server.ballots.rooms[code]
                        if room["scene"]==values["scene"]:
                            heritage_story.launch(room,values["index"])
                        return {}
                    return server.ballots.handle(dict(**session, action=action, **values))[1]

            request("view")
            print(f"http://127.0.0.1:{args.listen}/heritage-screen.html?room={code}", flush=True)
            server.devices = Devices()
            server.devices.mirrors = Mirrors()
            if len(args.ports)>1:
                server.usb_crew = Crew()
                crew_speech.pool.submit(crew_speech.load)
                if args.resume_solo:
                    for port, role in state.get("usbRoles", {}).items():
                        if port in args.ports and role in ROLES:
                            server.usb_crew.claim(port, ROLES.index(role))
                server.usb_code = code
            threading.Thread(target=server.serve_forever, daemon=True).start()
            if len(args.ports) == 1:
                run(args.ports[0], request, True, devices=server.devices)
            else:
                crew = server.usb_crew
                for index, port in enumerate(args.ports):
                    threading.Thread(target=run, args=(port, request, True, crew, [0,1,5,2,6,3,4][index], server.devices),
                                     daemon=True).start()
                threading.Event().wait()


if __name__ == "__main__":
    main()
