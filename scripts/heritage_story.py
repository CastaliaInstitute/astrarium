"""Site IDs match parent-pwa/heritage/catalog.json. Frames are Astrarium model views."""
import math
import json
from pathlib import Path

STUDIES=json.loads((Path(__file__).resolve().parents[1]/"parent-pwa/missions/episode-index.json").read_text())


# Same representative components as build_nautilus_heritage_tour.py.
REPRESENTATIVE={"1567":([50+51/60+7/3600,2+53/60+28/3600],"Menin Gate, Ypres"),
                "868":([45.047,3.883],"Notre-Dame Cathedral, Le Puy-en-Velay")}
CATALOG=json.loads((Path(__file__).resolve().parents[1]/"parent-pwa/heritage/catalog.json").read_text())
SPECIAL=["395","592","274","64"]
FLIGHTS=[x for x in CATALOG if x["id"] not in SPECIAL]
OFFSET=4+len(STUDIES)
for item in FLIGHTS:
    if not item["location"]:
        item["location"],item["component"]=REPRESENTATIVE[item["id"]]


def launch(room, index):
    if type(index) is not int or not 0<=index<OFFSET+len(FLIGHTS):
        raise ValueError
    for key in ("pose","driver","study","answer","route"):
        room.pop(key,None)
    room.update(site=list(SITES)[index] if index<4 else None,detail=None)
    if index>=OFFSET:
        room["route"]=index-OFFSET
        room["site"]=FLIGHTS[index-OFFSET]["name"]
        room["pose"]=dict(angle=.52,height=.86,mode="fly")
    elif index>=4:
        room["study"]=index-4
    room["votes"].clear()
    room["scene"]="visit-"+str(int(room["scene"].split("-")[1])+1)


# Horizontal spans measured from the same metre-scale models as heritage-ride.js.
SPANS = {"Pisa": 223.885, "Borobudur": 126.646, "Machu Picchu": 375.998, "Tikal": 157.750}


SPANS.update({x["name"]:600. for x in FLIGHTS})


def elevation(site, pose):
    # Lift the guided orbit over Machu Picchu's south ridge. Model-base units.
    floor = .73 + .43 * max(0, math.cos(pose["angle"] + .26)) if site == "Machu Picchu" else (.18 if site == "Tikal" else .075)
    if site not in SITES:floor=.32
    return floor if pose.get("mode") == "drive" else max(floor, pose["height"])


def instruments(room, now):
    site = room.get("site")
    pose = room.get("pose")
    if not site or not pose:
        return None
    height = elevation(site, pose)
    speed = room["speed"] if room.get("driver") and now - room["last"] < .32 else 0
    return dict(speed=round(speed, 1), altitude=round(height * SPANS[site]),
                azimuth=round(180 - math.degrees(pose["angle"])) % 360)


SITES = {
    "Pisa": (395, "site395", 5, "Which shape shall we find in Pisa?",
             {"Leaning tower": (4, "Can you lean like the tower?"),
              "Round roof": (1, "Draw a big circle in the air over the roof.")}),
    "Borobudur": (592, "site592", 3, "What shall we find at Borobudur?",
                  {"Little bells": (4, "These shapes are called stupas. Can you spot two?"),
                   "Big steps": (1, "Trace the steps from the bottom to the top.")}),
    "Machu Picchu": (274, "machu274", 5, "Where shall we look at Machu Picchu?",
                     {"Green terraces": (3, "Follow a green stripe with your finger."),
                      "Stone walls": (1, "Can you find a room with four corners?")}),
    "Tikal": (64, "tikal64", 1, "What shall we look for at Tikal?",
              {"Tall temple": (4, "Reach up as high as the temple!"),
               "Two temples": (3, "Point to one temple. Where is the other one?" )}),
}


def view(room):
    if "route" in room:
        item=FLIGHTS[room["route"]]
        return dict(scene=room["scene"],site=item["name"],siteId=int(item["id"]),detail=None,
                    location=item["location"],component=item.get("component"),route=room["route"],
                    choices=["Fly again"],pictures={},prompt="What can you see from above?")
    if "study" in room:
        row=STUDIES[room["study"]]
        mission={k:row[k] for k in ("name","code","first","question","choices")}
        answer=room.get("answer")
        choices=[c["label"] for c in row["choices"]]
        prompt=row["question"]
        if answer:
            prompt=answer+" · "+row["choices"][choices.index(answer)]["result"]
            choices=["Fly again"]
        return dict(scene=room["scene"],mission=mission,study=room["study"],answer=answer,
                    site=None,detail=None,pictures={},choices=choices,prompt=prompt)
    site = room.get("site")
    detail = room.get("detail")
    pictures = {name: f"/heritage/story/{prefix}-{frame}.jpg"
                for name, (_, prefix, frame, *_) in SITES.items()}
    state = dict(scene=room["scene"], prompt="Where shall we fly?", pictures=pictures,
                 choices=list(SITES), site=site, detail=detail)
    if site:
        number, prefix, frame, prompt, options = SITES[site]
        state.update(siteId=number, image=pictures[site], prompt=prompt, choices=list(options),
                     pictures={name: f"/heritage/story/{prefix}-{item[0]}.jpg"
                               for name, item in options.items()})
        if detail:
            frame, cue = options[detail]
            state.update(image=f"/heritage/story/{prefix}-{frame}.jpg", prompt=cue,
                         choices=["Fly again"], pictures={"Fly again": pictures[site]})
    return state


def follow(room, choice):
    if "route" in room:
        room.pop("route")
        room.pop("pose",None)
        room.pop("driver",None)
        room["site"]=None
        room["scene"]="visit-"+str(int(room["scene"].split("-")[1])+1)
        return
    if "study" in room:
        if "answer" in room:
            room.pop("answer")
            room.pop("study")
        else:
            room["answer"]=choice
        room["scene"]="visit-"+str(int(room["scene"].split("-")[1])+1)
        return
    room.pop("pose", None)
    room.pop("driver", None)
    if room.get("detail"):
        room.update(site=None, detail=None)
    elif room.get("site"):
        room["detail"] = choice
    else:
        room["site"] = choice
    room["scene"] = "visit-" + str(int(room["scene"].split("-")[1]) + 1)


def steer(room, packet, now):
    """Integrate only confirmed holds. A lost link cannot leave a running motor."""
    if packet.get("scene") != room["scene"] or not room.get("site"):
        return 409, {"error": "Scene changed"}
    device, mode = packet.get("device"), packet.get("mode")
    x, y = packet.get("x"), packet.get("y")
    if (not isinstance(device, str) or not 1 <= len(device) <= 64
            or mode not in ("fly", "drive", "stop")
            or any(type(v) not in (int, float) or not -1 <= v <= 1 for v in (x, y))):
        raise ValueError
    last = room.get("last", 0)
    held = now - last < .55 and room.get("driver")
    if held and held != device:
        return 409, {"error": "In use"}
    if mode == "stop":
        room.pop("driver", None)
        return 200, {"ok": True}
    pose = room.setdefault("pose", dict(angle=.52, height=1.12 if room["site"]=="Machu Picchu" else .55))
    dt = min(.18, now - last) if held else 0
    pose["mode"] = mode
    turn = x * .85 + (y * .55 if mode == "drive" else 0)
    start = elevation(room["site"], pose)
    pose["angle"] += dt * turn
    if mode == "fly":
        pose["height"] = max(.12, min(1.45, start + dt * y * .65))
    height = elevation(room["site"], pose)
    # Nominal 16:9 orbit radius. Exclude display smoothing and view mode switches.
    vertical = (height - start) / dt if dt else 0
    radius = 1.06 + .17 * height
    room["speed"] = SPANS[room["site"]] * math.hypot(radius * turn, vertical, .17 * vertical) if dt else 0
    room.update(driver=device, last=now)
    return 200, {"ok": True}
