"""One in-memory push-to-talk turn per cable, one local Whisper model."""
from concurrent.futures import ThreadPoolExecutor
import re
import time
import unicodedata
from pathlib import Path
import numpy as np

pool = ThreadPoolExecutor(max_workers=1,thread_name_prefix="crew-speech")
model = None
HINTS = ("choose a mission and lead the group", "map, compass, bearing and distance",
         "describe an observation about shape, light or nature", "map, landmarks and direction",
         "find something interesting", "fly, drive, speed, altitude", "ready, slow down, look here, I need help")


def prompt(state, role, names):
    mission = state.get("mission") or {}
    fields = [mission.get("name"), state.get("site"), state.get("detail"), state.get("prompt"),
              ", ".join(state["choices"]), names[role], HINTS[role]]
    return ". ".join(str(v).strip(".") for v in fields if v) + "."


def load():
    global model
    if model is None:
        import torch
        import whisper
        torch.set_num_threads(3)
        # Always open a local file. No model download or remote transcription.
        model = whisper.load_model(str(Path.home()/".cache/whisper/base.en.pt"),device="cpu")


def recognize(pcm,hint):
    audio=np.frombuffer(pcm,dtype="<i2").astype(np.float32)
    if len(audio)<3840:
        return ""
    audio-=audio.mean()
    rms=np.sqrt((audio.reshape(-1,320)**2).mean(axis=1))
    if np.count_nonzero(rms>max(28,np.percentile(rms,10)*1.4))<5:
        return ""
    audio=np.clip(audio/max(1500,np.percentile(abs(audio),99.9)*1.2),-1,1).astype(np.float32)
    load()
    result=model.transcribe(audio,language="en",fp16=False,temperature=0,initial_prompt=hint,
                            condition_on_previous_text=False,verbose=None)
    good=[s["text"] for s in result["segments"] if s["no_speech_prob"]<.72 and s["avg_logprob"]>-1.1]
    text=unicodedata.normalize("NFKD"," ".join(good)).encode("ascii","ignore").decode()
    return " ".join(text.replace("|"," ").split())[:96]


def plan(text,state,role):
    def words(value):
        return " ".join(re.findall("[a-z0-9]+",value.lower()))
    phrase=words(text)
    if not phrase:
        return None
    if not state.get("mission") and state.get("site"):
        pages={"map":3,"navigation":4,"science":5}
        if role==5:
            pages.update(fly=1,drive=2)
        if phrase in pages:
            return "P",pages[phrase],"Tap to open "+phrase
    matches=[(i,label) for i,label in enumerate(state["choices"])
             if words(label) and " "+words(label)+" " in " "+phrase+" "]
    if len(matches)==1 and len(text)<96 and not set(phrase.split()) & {"not","no","don","never"}:
        index,label=matches[0]
        return "V",index,("Choose " if role==0 else "Vote for ")+label+"?"
    return "A",text,"Tap to share with crew"


class Turn:
    def __init__(self):
        self.reset()

    def reset(self):
        self.key=None
        self.audio=bytearray()
        self.future=None
        self.confirm=None
        self.deadline=0

    def receive(self, fields, cable, state, role, names):
        # Drain the fixed-size frame even when a scene change invalidates the turn.
        block=b""
        if fields[0]=="PCM":
            old=cable.timeout
            try:
                cable.timeout=.35
                block=cable.read(1280)
            finally:
                cable.timeout=old
        try:
            seq,r,token,index=map(int,fields[1:])
        except ValueError:
            return
        key=(seq,r,token)
        if r<0 or r!=role or not state or state["scene"]!=f"visit-{seq}":
            return
        if fields[0]=="PCM" and index==0:
            self.reset()
            self.key=key
            self.deadline=time.monotonic()+8
        if key!=self.key or index*1280!=len(self.audio) or index>150 or self.future:
            return
        if fields[0]=="PCM":
            if len(block)==1280:
                self.audio.extend(block)
        elif index>=6:
            self.deadline=time.monotonic()+30
            self.future=pool.submit(recognize,bytes(self.audio),prompt(state,role,names))
            self.audio.clear()

    def poll(self, state, role):
        if not self.key:
            return b""
        seq,r,token=self.key
        if time.monotonic()>self.deadline or r!=role or state["scene"]!=f"visit-{seq}":
            self.reset()
            return b""
        if not self.future or not self.future.done():
            return b""
        try:
            text=self.future.result()
        except Exception as exc:
            print("Local speech unavailable:",type(exc).__name__,flush=True)
            text=""
        self.future=None
        self.confirm=plan(text,state,role)
        self.deadline=time.monotonic()+30
        answer=text+"|"+self.confirm[2] if self.confirm else "|"
        return f"HEARD {seq} {r} {token} {answer}\n".encode("ascii","replace")

    def take(self,seq,role,token):
        action=self.confirm if self.key==(seq,role,token) and time.monotonic()<self.deadline else None
        self.reset()
        return action
