"""Ephemeral Astrarium destination ballots. Caller holds the projector lock."""
import heritage_story
import secrets
import time

PLANETS = ("Saturn", "Neptune", "Mars")


STORY = {
    "start": ("Who needs a ride home?", ("Whale", "Fox")),
    "Whale": ("Whale splashes aboard! Where shall we look?", ("Island", "Iceberg")),
    "Fox": ("Fox curls up beside you. Where shall we look?", ("Forest", "Mountain")),
    "Island": ("Behind the island, a great tail waves. Whale found Grandma!", ()),
    "Iceberg": ("A little spout peeks out from the ice. Whale found her sister!", ()),
    "Forest": ("Two ears pop up behind a tree. Fox found Dad!", ()),
    "Mountain": ("Paw prints lead to a cozy den. Fox found her brothers!", ()),
}


class Ballots:
    def __init__(self):
        self.rooms = {}

    def handle(self, packet):
        now = time.monotonic()
        self.rooms = {k: v for k, v in self.rooms.items() if v["end"] + 1800 > now}
        action = packet.get("action")
        if action == "open":
            if len(self.rooms) >= 100:
                return 429, {"error": "Room limit reached"}
            code = secrets.token_hex(4)
            while code in self.rooms:
                code = secrets.token_hex(4)
            key = secrets.token_hex(24)
            self.rooms[code] = dict(key=key, votes={}, end=now + 300)
            if packet.get("heritage") is True:
                self.rooms[code].update(heritage=True, scene="visit-1")
            elif packet.get("story") is True:
                self.rooms[code]["scene"] = "start"
            return 200, dict(room=code, key=key, story="scene" in self.rooms[code], heritage=self.rooms[code].get("heritage", False))
        room = self.rooms.get(packet.get("room"))
        if not room:
            return 404, {"error": "Room unavailable"}
        votes = room["votes"]
        scene = room.get("scene")
        heritage = room.get("heritage")
        if action == "steer" and heritage:
            return heritage_story.steer(room, packet, now)
        if action == "advance" and scene:
            if packet.get("key") != room["key"]:
                return 403, {"error": "Pilot key required"}
            choice = packet.get("choice")
            if packet.get("scene") != scene or choice not in votes.values():
                return 409, {"error": "Refresh the tally"}
            if heritage:
                heritage_story.follow(room, choice)
                scene = room["scene"]
            else:
                room["scene"] = scene = choice
            votes.clear()
            room["end"] = now + (300 if heritage or STORY[scene][1] else 0)
        if heritage:
            state = heritage_story.view(room)
            state["instruments"] = heritage_story.instruments(room, now)
            state["pose"] = room.get("pose", {}).copy()
        else:
            prompt, choices = STORY[scene] if scene else ("", PLANETS)
            state = dict(scene=scene, prompt=prompt, choices=choices)
        choices = state["choices"]
        state["open"] = now < room["end"]
        if action == "view" and scene:
            return 200, state
        if action in ("close", "tally", "advance"):
            if packet.get("key") != room["key"]:
                return 403, {"error": "Pilot key required"}
            if action == "close":
                room["end"] = min(now, room["end"])
                state["open"] = False
            return 200, dict(**state,
                             counts={p: list(votes.values()).count(p) for p in choices})
        if action != "vote":
            raise ValueError
        if scene and packet.get("scene") != scene:
            return 409, {"error": "Scene changed"}
        if now >= room["end"]:
            return 409, {"error": "Voting closed"}
        device, choice = packet.get("device"), packet.get("choice")
        if not isinstance(device, str) or not 1 <= len(device) <= 64 or choice not in choices:
            raise ValueError
        if device not in votes and len(votes) >= 512:
            return 429, {"error": "Room full"}
        votes[device] = choice
        return 200, dict(choice=choice)
