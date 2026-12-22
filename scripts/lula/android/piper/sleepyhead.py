"""Insert the approved launch takes and captions without moving the interactive gates."""
from pathlib import Path
import wave, re, subprocess as sp, sys
cache=Path(sys.argv[1])
root=Path("artifacts/videos/voices")
out=root/"Sleepyhead"
out.mkdir(exist_ok=True)
old=root/"Launch/Nautilus-UK.mp4"
def cues(s,shift=0):
    def offset(m):
        h,minute,second=map(int,m.groups())
        minute,second=divmod(h*3600+minute*60+second+shift,60)
        return f"{minute//60:02}:{minute%60:02}:{second:02}"
    for part in s.strip().split("\n\n"):
        _,times,line=part.split("\n",2)
        yield re.sub(r"(\d\d):(\d\d):(\d\d)",offset,times)+"\n"+line.replace(" — ",": ")
base=list(cues(sp.check_output(["ffmpeg","-v","error","-i",str(old),"-map","0:s:0","-f","srt","-"]).decode()))
new=list(cues((cache/"alt.srt").read_text(),176))
assert len(base)==254 and len(new)==27
captions=base[:33]+new+base[48:]
(out/"episode.srt").write_text("".join(f"{i}\n{s}\n\n" for i,s in enumerate(captions,1)))
with wave.open(str(root/"Launch/dialogue.wav")) as orig, wave.open(str(cache/"alt.wav")) as alt, wave.open(str(out/"dialogue.wav"),"wb") as dst:
    assert orig.getparams()[:3]==alt.getparams()[:3]==(1,2,24000)
    dst.setparams(orig.getparams())
    dst.writeframes(orig.readframes(176*24000))
    # Resume ahead of Mozart's credit at 257.55.
    dst.writeframes(alt.readframes(81*24000))
    orig.setpos(257*24000)
    dst.writeframes(orig.readframes(orig.getnframes()))
sp.run(["ffmpeg","-v","error","-y","-i",str(old),"-i","/tmp/lula/paper/studio/bed.wav","-i",str(out/"dialogue.wav"),"-i",str(out/"episode.srt"),
"-filter_complex","[2:a]highpass=f=72,acompressor=threshold=0.17:ratio=2:makeup=1.23,pan=stereo|c0=c0|c1=c0[dialogue];[1:a][dialogue]amix=inputs=2:duration=first:normalize=0,volume=1.13,aresample=48000,alimiter=limit=0.72:level=0:latency=1,atrim=duration=1430[full]",
"-map","0:v","-map","[full]","-map","3:s","-map_chapters","0","-c:v","copy","-c:s","mov_text","-metadata:s:s:0","language=eng","-c:a","aac","-b:a","80k","-metadata:s:a:0","language=eng","-movflags","+faststart",str(out/"episode.mp4")],check=True)
