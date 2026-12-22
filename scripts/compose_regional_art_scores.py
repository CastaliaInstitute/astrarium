"""Compose original regional-inspired art cues. Requires FluidSynth, ffmpeg and a GM soundfont.
Usage: python3 scripts/compose_regional_art_scores.py /path/to/GeneralUser-GS.sf2
The source compositions are original. GM instruments approximate acoustic timbres.
"""
import concurrent.futures
import json
import pathlib
import random
import struct
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'parent-pwa/art-flight'
FONT = pathlib.Path(sys.argv[1]).resolve()
# Melody and accompaniment programs are zero-based General MIDI numbers.
# Pitch collections and phrasing vary by tradition and by individual painting.
STYLES = {
    'China': dict(scale=[0, 2, 4, 7, 9], programs=[73, 107, 107], root=62, beat=.63),
    'Japan': dict(scale=[0, 1, 5, 7, 8], programs=[77, 107, 106], root=62, beat=.56),
    'Korea': dict(scale=[0, 2, 5, 7, 9], programs=[73, 107, 107], root=60, beat=.68),
    'Andes': dict(scale=[0, 2, 3, 5, 7, 8, 10], programs=[75, 24, 25], root=62, beat=.51),
    'Australia': dict(scale=[0, 2, 4, 5, 7, 9, 11], programs=[40, 24, 32], root=62, beat=.49),
    'North America': dict(scale=[0, 2, 4, 7, 9], programs=[40, 24, 32], root=60, beat=.52),
}
REGIONS = {0:'China',1:'China',4:'Korea',6:'Japan',15:'Japan',18:'Japan',19:'Japan',
           22:'Japan',23:'Japan',8:'Andes',12:'Australia',7:'North America',
           9:'North America',16:'North America',17:'North America',
           **{i:'North America' for i in range(24,34)}}
NAMES = {
  0:'River Market',1:'Fuchun Water',4:'Rain Clearing over Inwang',
  6:'Red Fuji',15:'Ocean Swell',18:'Lake Ashi',19:'Rain on the Tōkaidō',
  22:'Nihonbashi Morning',23:'Bridge in the Rain',8:'Andean Heights',
  12:'Eaglemont Pasture',7:'Oxbow Bend',9:'Niagara Mist',16:'Lander’s Peak',
  17:'Kaaterskill Gorge',24:'Nevada Falls',25:'Merced River',26:'Yosemite Valley',
  27:'Lake Louise',28:'Yellowstone Canyon',29:'Holy Cross',
  30:'Holy Cross at Dawn',31:'Colorado Ridges',32:'Grays and Torreys',33:'Mountain Gorge'
}

def vlq(n):
    b=[n&127]
    while n>>7:
        n>>=7
        b.insert(0,(n&127)|128)
    return bytes(b)

def midi_for(i, style):
    rng=random.Random(1453+i*71)
    cfg=STYLES[style]
    scale=cfg['scale']
    root=cfg['root'] + [0, 2, -2, 0][i%4]
    beat=cfg['beat'] * (1 + ((i%5)-2)*.035)
    ticks=480
    tempo=round(beat*1_000_000)
    events=[(0,bytes([0xff,0x51,3])+tempo.to_bytes(3,'big'))]
    def pitch(degree):
        return max(36,min(96,root+scale[degree%len(scale)]+12*(degree//len(scale))))
    def note(ch, degree, start, length, velocity, transpose=0):
        p=pitch(degree)+transpose
        a=max(0,round(start*ticks))
        z=max(a+1,round((start+length)*ticks))
        events.extend([(a,bytes([0x90|ch,p,min(120,max(1,velocity))])),
                       (z,bytes([0x80|ch,p,0]))])
    for ch,program in enumerate(cfg['programs']):
        events.append((0,bytes([0xc0|ch,program])))
        events.append((0,bytes([0xb0|ch,10,[70,48,88][ch]])))
    # Four related phrases with rests, ornaments and a return to the tonic.
    motifs=[
        [0,2,3,2,1,0], [2,1,0,1,3,2], [0,1,3,4,3,1],
        [3,2,1,0,1,0], [0,3,2,4,2,0], [1,2,0,3,2,1],
        [0,1,2,4,3,2], [2,4,3,1,2,0]]
    motif=motifs[i%len(motifs)]
    for phrase in range(8):
        base=phrase*8
        degrees=motif[:] if phrase%4 in (0,3) else [2,3,4,3,1,2]
        if phrase in (2,6): degrees=[3,4,5,3,2,1]
        if phrase==7: degrees=[2,1,0,-1,0,0]
        offset=rng.choice([0,0,1,-1]) if phrase not in (0,7) else 0
        times=[0,1,2,3.5,5,6.2] if i%2 else [0,.8,2,3,4.8,6]
        lengths=[.72,.65,.88,1.08,.72,1.45]
        if style in ('North America','Australia','Andes'):
            times=[0,1,2,3,4.5,6]
            lengths=[.88,.85,.88,1.25,1.2,1.65]
        for j,(d,t,l) in enumerate(zip(degrees,times,lengths)):
            start=base+t+rng.uniform(0,.035)
            note(0,d+offset,start,l,76+rng.randrange(-7,9))
            if style in ('China','Japan','Korea') and j in (2,4) and phrase%2==0:
                note(0,d+offset+1,start+.06,.13,49)
        for b in range(8):
            if style in ('China','Japan','Korea'):
                if b in (0,2,4,6):
                    d=[0,3,1,0][(b//2+phrase)%4]
                    note(1,d-5,base+b,.82,62+rng.randrange(-5,6))
                    note(2,d+(2 if b%4 else 0)-5,base+b+.45,.52,46)
            else:
                d=0 if b%4 in (0,2) else 3
                note(1,d-5,base+b,.72,59)
                if b%2: note(2,d-10,base+b,.78,57)
    events.sort(key=lambda x:x[0])
    track=bytearray()
    prev=0
    for t,data in events:
        track.extend(vlq(t-prev));track.extend(data);prev=t
    track.extend(b'\x00\xff\x2f\x00')
    return b'MThd'+struct.pack('>IHHH',6,0,1,ticks)+b'MTrk'+struct.pack('>I',len(track))+track

def render(item):
    i,region=item
    midi=OUT/'regional'/f'{i}.mid'
    midi.write_bytes(midi_for(i,region))
    with tempfile.TemporaryDirectory() as tmp:
        wav=pathlib.Path(tmp)/'cue.wav'
        subprocess.run(['fluidsynth','-ni','-q','-g','0.65','-r','44100','-F',str(wav),
                        str(FONT),str(midi)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(wav),'-t','32',
                        '-af','afade=t=in:d=0.12,afade=t=out:st=30:d=2',
                        '-c:a','aac','-b:a','160k',str(OUT/'audio'/f'{i}.m4a')],check=True)
    return i

if __name__=='__main__':
    (OUT/'regional').mkdir(exist_ok=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        for i in pool.map(render,REGIONS.items()): print('Rendered',i,flush=True)
    data={str(i):[f'{NAMES[i]} · original {region}-inspired cue',1,0] for i,region in REGIONS.items()}
    (ROOT/'parent-pwa/regional-art-cues.js').write_text('export const regionalCues = '+json.dumps(data,ensure_ascii=False,indent=2)+';\n')
