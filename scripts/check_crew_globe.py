"""Offline selection, mission transitions and per-device speech isolation."""
from io import BytesIO
import math
import time

import astrarium_usb as usb
import crew_speech as speech
import heritage_story as h
from crew_globe import Globe, STOPS

room=dict(scene="visit-1",votes={})
g=Globe()
assert len(STOPS)==1273 and len({row[0] for row in STOPS})==1273
for idx,place,*_ in STOPS:
    g.lat,g.lon=map(math.radians,place["location"])
    g.focus()
    assert g.move("K",0,0)==idx,place["name"]
    h.launch(room,idx)
    state=h.view(room)
    assert state["siteId"]==int(place["id"])
    usb.packet(state)
    if idx>=h.OFFSET:
        assert h.instruments(room,0)["altitude"]>0
        h.follow(room,"Fly again")
        assert h.view(room)["site"] is None
for i in range(1,4):
    g.move("Z",-100,0)
    assert g.state["level"]==i
g.move("Z",300,0)
assert g.state["level"]==0
for i in range(len(h.STUDIES)):
    h.launch(room,4+i)
    state=h.view(room)
    assert state["study"]==i and len(state["choices"])==2
    h.follow(room,state["choices"][0])
    assert h.view(room)["choices"]==["Fly again"]
    h.follow(room,"Fly again")
    assert "study" not in room
print("All sites and mission studies passed")

class Cable(BytesIO):
    timeout=.1

def synth(pcm,hint):
    if "Navigator" in hint:return "Map"
    return "Drive"

speech.recognize=synth
h.launch(room,2)
state=h.view(room)
seq=int(room["scene"].split("-")[-1])
turns=[(speech.Turn(),role) for role in (1,5,0)]
for i in range(7):
    for turn,role in turns:
        turn.receive(["UTT" if i==6 else "PCM",seq,role,42,i],Cable(bytes(1280)),state,role,usb.ROLES)
for turn,role in turns:
    turn.future.result(5)
    assert turn.poll(state,role).startswith(b"HEARD ")
    if role==0:
        assert turn.take(seq+1,role,42) is None
    else:
        assert turn.take(seq,role,42)[:2]==("P",3 if role==1 else 2)
    assert turn.take(seq,role,42) is None
print("Independent speech, role-specific confirmation, stale scene rejection passed")
