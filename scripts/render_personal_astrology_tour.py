#!/usr/bin/env python3
"""Render an LLM-scripted circular astrology tour with timed narration."""
from __future__ import annotations
import argparse, json, math, os, pathlib, shutil, subprocess, tempfile, wave
from PIL import Image, ImageDraw, ImageFont, ImageFilter

SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"]
WHEEL_LABELS = ["ARIES", "TAURUS", "GEMINI", "CANCER", "LEO", "VIRGO", "LIBRA", "SCORPIO", "SAGITTARIUS", "CAPRICORN", "AQUARIUS", "PISCES"]
FONT_REG = ["/System/Library/Fonts/Supplemental/Arial.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"]
FONT_BOLD = ["/System/Library/Fonts/Supplemental/Arial Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"]

def font(size: int, bold: bool=False):
    for p in FONT_BOLD if bold else FONT_REG:
        if pathlib.Path(p).exists(): return ImageFont.truetype(p, size)
    return ImageFont.load_default()

def load_font(size: int, bold=False):
    return font(size,bold)

def color(c, fallback="#bed2ef"):
    try:
        if isinstance(c,str) and len(c)==7 and c[0]=='#': return tuple(int(c[i:i+2],16) for i in (1,3,5))
    except Exception: pass
    return tuple(int(fallback[i:i+2],16) for i in (1,3,5))

def chart_base(data: dict, size: int) -> tuple[Image.Image,dict]:
    cx=cy=size/2; R=size*.385
    im=Image.new("RGB",(size,size),(0,0,0)); d=ImageDraw.Draw(im)
    # Soft radial field constrained to the round projector surface.
    for rad in range(size//2,0,-3):
        f=rad/(size/2); col=(int(20-12*f),int(30-23*f),int(52-39*f))
        d.ellipse((cx-rad,cy-rad,cx+rad,cy+rad),fill=col)
    mask=Image.new("L",(size,size),0); ImageDraw.Draw(mask).ellipse((1,1,size-2,size-2),fill=255)
    stars=[]
    for i in range(180):
        x=(math.sin(i*917.3)*.5+.5)*size; y=(math.sin(i*127.1+2)*.5+.5)*size
        if (x-cx)**2+(y-cy)**2 < (size*.48)**2: stars.append((x,y,1.7 if i%13==0 else .8,i%7==0))
    sd=ImageDraw.Draw(im)
    for x,y,r,gold in stars:
        col=(226,201,145) if gold else (177,196,224)
        sd.ellipse((x-r,y-r,x+r,y+r),fill=col)
    sd=ImageDraw.Draw(im)
    for r in [R,R*.70,R*.34]: sd.ellipse((cx-r,cy-r,cx+r,cy+r),outline=(91,111,143),width=max(1,size//480))
    mode=data.get("chartMode","houses"); targetpoints={}
    if mode=="zodiac":
        for i,name in enumerate(WHEEL_LABELS):
            a=i*math.pi/6-math.pi/2
            x1,y1=cx+math.cos(a)*R*.34,cy+math.sin(a)*R*.34
            x2,y2=cx+math.cos(a)*R,cy+math.sin(a)*R
            sd.line((x1,y1,x2,y2),fill=(73,90,119),width=max(1,size//480))
            ma=a+math.pi/12; lx,ly=cx+math.cos(ma)*R*.84,cy+math.sin(ma)*R*.84
            label=name
            f=load_font(max(7,int(size*.017)),True)
            box=sd.textbbox((0,0),label,font=f); sd.text((lx-(box[2]-box[0])/2,ly-(box[3]-box[1])/2),label,font=f,fill=(177,190,211))
    else:
        for h in range(12):
            a=-math.pi/2+h*math.pi/6
            sd.line((cx+math.cos(a)*R*.34,cy+math.sin(a)*R*.34,cx+math.cos(a)*R,cy+math.sin(a)*R),fill=(73,90,119),width=max(1,size//480))
            ma=a+math.pi/12; lx,ly=cx+math.cos(ma)*R*.84,cy+math.sin(ma)*R*.84
            label=f"{h+1:02d}"; f=load_font(max(8,int(size*.023)),True)
            box=sd.textbbox((0,0),label,font=f); sd.text((lx-(box[2]-box[0])/2,ly-(box[3]-box[1])/2),label,font=f,fill=(177,190,211))
    center=data.get("chart",{}).get("label","NATAL MAP")
    # Keep the wheel center quiet so a camera push never collides with base labels.
    sd.ellipse((cx-size*.012,cy-size*.012,cx+size*.012,cy+size*.012),fill=(241,199,121))
    placements=data.get("placements",[])
    for p in placements:
        if mode=="zodiac": a=float(p.get("longitude",0))*math.pi/180-math.pi/2
        else: a=-math.pi/2+(float(p.get("house",1))-.5)*math.pi/6
        x,y=cx+math.cos(a)*R*.55,cy+math.sin(a)*R*.55
        targetpoints[str(p.get("planet","" )).lower()]=[x,y]
        c=color(p.get("color")); glow=Image.new("RGBA",(size,size),(0,0,0,0)); gd=ImageDraw.Draw(glow); rr=size*.052
        gd.ellipse((x-rr*1.6,y-rr*1.6,x+rr*1.6,y+rr*1.6),fill=(*c,35)); glow=glow.filter(ImageFilter.GaussianBlur(max(2,int(size*.013)))); im=Image.alpha_composite(im.convert("RGBA"),glow).convert("RGB"); sd=ImageDraw.Draw(im)
        r=size*.031; sd.ellipse((x-r,y-r,x+r,y+r),fill=(9,16,31),outline=c,width=max(1,size//240))
        glyph=str(p.get("glyph","✦")); symbol_path="/System/Library/Fonts/Apple Symbols.ttf"; gf=ImageFont.truetype(symbol_path,max(12,int(size*.045))) if pathlib.Path(symbol_path).exists() else load_font(max(12,int(size*.045)),False); box=sd.textbbox((0,0),glyph,font=gf); sd.text((x-(box[2]-box[0])/2,y-(box[3]-box[1])/2-box[1]),glyph,font=gf,fill=c)
        nf=load_font(max(7,int(size*.012)),True); name=str(p.get("planet","" )).upper(); nb=sd.textbbox((0,0),name,font=nf); sd.text((x-(nb[2]-nb[0])/2,y+r+size*.006),name,font=nf,fill=(213,224,239))
    # The recorded frame is opaque black outside the circle for compatibility.
    im.putalpha(mask)
    return im,targetpoints

def camera_frame(base: Image.Image, size: int, center: tuple[float,float], zoom: float, scene: dict, data: dict, subtitle: str) -> Image.Image:
    zoom=max(1,min(2.5,float(zoom))); side=size/zoom; x,y=center
    crop=base.crop((x-side/2,y-side/2,x+side/2,y+side/2)).resize((size,size),Image.Resampling.LANCZOS).convert("RGBA")
    mask=Image.new("L",(size,size),0); ImageDraw.Draw(mask).ellipse((1,1,size-2,size-2),fill=255); crop.putalpha(mask)
    out=Image.new("RGBA",(size,size),(0,0,0,255)); out.alpha_composite(crop); d=ImageDraw.Draw(out)
    tag=str(scene.get("tag","")).upper(); title=str(scene.get("title","")); focus=str(scene.get("focusPlanet", "Sky")); sign=str(scene.get("sign",""))
    f=load_font(max(8,int(size*.021)),True); box=d.textbbox((0,0),tag,font=f); d.rounded_rectangle((size*.16,size*.085,size*.84,size*.085+max(size*.045,box[3]-box[1]+size*.018)),radius=size*.018,fill=(5,12,25,210),outline=(68,91,121,210),width=max(1,size//480)); d.text((size/2-(box[2]-box[0])/2,size*.085+size*.009),tag,font=f,fill=(139,224,221))
    # Lower title/caption remain in the safe center of the round image.
    ytitle=size*.78; ftitle=load_font(max(12,int(size*.034)),True); tb=d.textbbox((0,0),title,font=ftitle); d.text((size/2-(tb[2]-tb[0])/2,ytitle),title,font=ftitle,fill=(244,207,140),stroke_width=1,stroke_fill=(3,7,15))
    label=f"{focus.upper()}  ·  {sign.upper()}" if sign else focus.upper(); fl=load_font(max(9,int(size*.022)),True); lb=d.textbbox((0,0),label,font=fl); d.text((size/2-(lb[2]-lb[0])/2,size*.835),label,font=fl,fill=(220,231,246),stroke_width=1,stroke_fill=(3,7,15))
    if subtitle:
        fs=max(8,int(size*.017)); ft=load_font(fs,False); words=subtitle.split(); lines=[]; cur=""
        for word in words:
            trial=(cur+" "+word).strip()
            if d.textbbox((0,0),trial,font=ft)[2] > size*.72 and cur: lines.append(cur); cur=word
            else: cur=trial
        if cur: lines.append(cur)
        lines=lines[:2]; yy=size*.88
        for line in lines:
            bb=d.textbbox((0,0),line,font=ft); d.text((size/2-(bb[2]-bb[0])/2,yy),line,font=ft,fill=(218,226,239),stroke_width=1,stroke_fill=(3,7,15)); yy+=fs*1.35
    return out.convert("RGB")

def wav_duration(path):
    with wave.open(str(path),"rb") as w: return w.getnframes()/w.getframerate()

def join_audio(scenes,audio_dir,out_path):
    parts=[]; rate=None; channels=None; sampwidth=None
    for i,s in enumerate(scenes):
        p=audio_dir/f"narration-{i+1:02d}.wav"
        if not p.exists(): raise FileNotFoundError(f"Missing narration audio: {p}")
        with wave.open(str(p),"rb") as w:
            params=w.getparams(); data=w.readframes(w.getnframes())
        if rate is None: rate,channels,sampwidth=params.framerate,params.nchannels,params.sampwidth
        if (params.framerate,params.nchannels,params.sampwidth)!=(rate,channels,sampwidth): raise ValueError("All narration WAV files must share the same audio format")
        parts.append(data)
        silence=max(0,float(s["durationSeconds"])-len(data)/(rate*channels*sampwidth))
        parts.append(b"\0"*(round(silence*rate)*channels*sampwidth))
    with wave.open(str(out_path),"wb") as w:
        w.setnchannels(channels);w.setsampwidth(sampwidth);w.setframerate(rate)
        for p in parts:w.writeframes(p)

def srt_time(seconds):
    ms=round(seconds*1000);h,ms=divmod(ms,3600000);m,ms=divmod(ms,60000);s,ms=divmod(ms,1000);return f"{h:02}:{m:02}:{s:02},{ms:03}"

def create_orb_assets(scene_frames:list[pathlib.Path],tmp:pathlib.Path,out_dir:pathlib.Path):
    """Create Orb's still plus a seven-frame, silent AVI within its 50 KiB cap."""
    orb_dir=tmp/"orb-frames";orb_dir.mkdir()
    count=min(7,len(scene_frames))
    selected=[scene_frames[round(i*(len(scene_frames)-1)/max(1,count-1))] for i in range(count)]
    for i,source in enumerate(selected):
        with Image.open(source) as frame:
            frame.convert("RGB").resize((180,180),Image.Resampling.LANCZOS).save(orb_dir/f"{i:02d}.jpg",quality=82,optimize=True)
    still=out_dir/"orb-image.jpg"
    shutil.copyfile(orb_dir/"00.jpg",still)
    orb_preview=out_dir/"tour-orb.mp4"
    subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-framerate","5","-i",str(orb_dir/"%02d.jpg"),"-frames:v",str(count),"-an","-c:v","libx264","-preset","medium","-tune","stillimage","-crf","30","-pix_fmt","yuv420p","-movflags","+faststart",str(orb_preview)],check=True)
    avi=out_dir/"tour-orb.avi"
    for quality in (3,5,7,9,12,15,20,25,31):
        subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-framerate","5","-i",str(orb_dir/"%02d.jpg"),"-frames:v",str(count),"-an","-c:v","mjpeg","-q:v",str(quality),"-vtag","MJPG","-pix_fmt","yuvj420p","-f","avi",str(avi)],check=True)
        if avi.stat().st_size<=51200: break
    else:
        raise RuntimeError(f"Orb AVI exceeds its 50 KiB transfer limit: {avi.stat().st_size} bytes")
    return {"stillImage":still.name,"sourceVideo":orb_preview.name,"preparedAvi":avi.name,
            "durationSeconds":round(count/5,2),"width":180,"height":180,"frameRate":5,
            "frameCount":count,"bytes":avi.stat().st_size,"maxBytes":51200,"audioTrack":False,
            "notes":"Silent highlight digest for Orb Studio; narration is in the full-length MP4 renditions."}

def render(data_path:pathlib.Path,audio_dir:pathlib.Path,out_dir:pathlib.Path,voice:str):
    data=json.loads(data_path.read_text());scenes=data["scenes"]
    for i,s in enumerate(scenes):
        wav=audio_dir/f"narration-{i+1:02d}.wav";speech=wav_duration(wav);s["durationSeconds"]=max(float(s.get("durationSeconds",0)),speech+1.5)
    out_dir.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="astro-tour-") as td:
        tmp=pathlib.Path(td);frames=tmp/"frames";frames.mkdir();size=720;fps=24
        base,targets=chart_base(data,size);prev=(size/2,size/2,1.0);idx=0;scene_frames=[]
        for si,s in enumerate(scenes):
            planet=str(s.get("focusPlanet","")).lower();target=targets.get(planet,(size/2,size/2));zoom=max(1,min(2.5,float(s.get("camera",{}).get("zoom",1.45))));move=max(.2,min(8,float(s.get("camera",{}).get("moveSeconds",1))))
            nframes=max(1,round(float(s["durationSeconds"])*fps));nmove=min(nframes,max(2,round(move*fps)));subtitle=str(s.get("caption",s.get("transit","")))
            last=None
            for j in range(nmove):
                t=(j+1)/nmove;t=t*t*(3-2*t);center=(prev[0]+(target[0]-prev[0])*t,prev[1]+(target[1]-prev[1])*t);z=prev[2]+(zoom-prev[2])*t
                im=camera_frame(base,size,center,z,s,data,subtitle);path=frames/f"{idx:06d}.png";im.save(path,optimize=True);last=path;idx+=1
            if last is None:
                im=camera_frame(base,size,target,zoom,s,data,subtitle);last=frames/f"{idx:06d}.png";im.save(last,optimize=True);idx+=1
            for _ in range(max(0,nframes-nmove)):
                dest=frames/f"{idx:06d}.png";os.link(last,dest);idx+=1
            scene_frames.append(last)
            prev=(target[0],target[1],zoom)
        audio=tmp/"narration.wav";join_audio(scenes,audio_dir,audio)
        # H.264/AAC make the master consumable by projector browsers and phones.
        master=out_dir/"tour-720.mp4"
        subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-framerate",str(fps),"-i",str(frames/"%06d.png"),"-i",str(audio),"-map","0:v:0","-map","1:a:0","-c:v","libx264","-preset","medium","-crf","25","-pix_fmt","yuv420p","-c:a","aac","-b:a","112k","-movflags","+faststart","-shortest",str(master)],check=True)
        for dimension in (480,360):
            subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-i",str(master),"-vf",f"scale={dimension}:{dimension}:flags=lanczos","-c:v","libx264","-preset","medium","-crf","25","-pix_fmt","yuv420p","-c:a","copy","-movflags","+faststart",str(out_dir/f"tour-{dimension}.mp4")],check=True)
        orb=create_orb_assets(scene_frames,tmp,out_dir)
        # Timed captions and the actual scene schedule travel with the media.
        t=0; cues=[]
        for s in scenes:
            caption=s.get("caption") or s.get("transit") or s["title"]
            cues.append(f"{len(cues)+1}\n{srt_time(t)} --> {srt_time(t+float(s['durationSeconds']))}\n{caption}\n")
            t+=float(s["durationSeconds"])
        (out_dir/"captions.srt").write_text("\n".join(cues),encoding="utf-8")
        data["render"]={"voice":voice,"shape":"circle","frameRate":fps,"durationSeconds":round(t,2),"renditions":[360,480,720]}
        (out_dir/"tour.json").write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        manifest={"schema":"castalia.astrology-tour.v1","tourId":out_dir.name,"owner":data.get("person",{}).get("profileId",""),"createdAt":__import__('datetime').datetime.now(__import__('datetime').timezone.utc).isoformat(),"source":{"repository":data.get("source",{}).get("repository",""),"birthTimeStatus":data.get("chart",{}).get("birthTimeStatus","unknown"),"ephemeris":"Castalia Ephemeris / Swiss Ephemeris"},"media":{"path":"tour-720.mp4","mimeType":"video/mp4","width":720,"height":720,"shape":"circle","audioTrack":True,"captions":"captions.srt","durationSeconds":round(t,2)},"renditions":[{"path":f"tour-{n}.mp4","width":n,"height":n,"mimeType":"video/mp4"} for n in (360,480,720)],"voice":{"engine":"Piper","voice":voice,"modelSource":"dividebysandwich/piper-voice-models/Picard","modelLicense":"unspecified; model not included"},"script":"tour.json","deviceTargets":["astrolabe","lunasay","atlas-projector","orb","web"],"orb":orb}
        (out_dir/"manifest.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print(json.dumps({"output":str(out_dir),"seconds":round(t,2),"renditions":[{"path":p.name,"bytes":p.stat().st_size} for p in sorted(out_dir.glob('tour-*.mp4'))],"orbAviBytes":orb["bytes"],"audio":"Piper Picard TTS"},indent=2))

def main():
    ap=argparse.ArgumentParser();ap.add_argument("--script",required=True,type=pathlib.Path);ap.add_argument("--audio-dir",required=True,type=pathlib.Path);ap.add_argument("--out",required=True,type=pathlib.Path);ap.add_argument("--voice",default="en_US-picard_7399-medium");a=ap.parse_args();render(a.script,a.audio_dir,a.out,a.voice)
if __name__=="__main__":main()
