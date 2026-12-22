"""Export the live dialogue as a readable rehearsal script with audience cues."""
import json
from pathlib import Path
base=Path('artifacts/videos/voices/Children/Festival')
score=json.loads(Path('player/projectorlauncher/build/episodeAssets/lula/score.json').read_text())
events=[]
previous=None
for cue in score:
    if previous!=cue['title']:
        events.append((cue['at'],0,'## '+cue['title']))
        previous=cue['title']
for block in (base/'episode.srt').read_text().strip().split('\n\n'):
    _,when,line=block.splitlines()
    h,m,s=when.split(' --> ')[0].replace(',','.').split(':')
    speaker,sep,words=line.partition(': ')
    text=('**'+speaker.replace('Mimo','MIMO')+'**  '+words) if sep else '*'+line+'*'
    events.append((3600*int(h)+60*int(m)+float(s),2,text))
for t,action in [
    (21.65,'Four high notes announce the invitation.'),
    (201.7,'Wait for two taps. Nautilus stirs, then falls asleep again.'),
    (226.7,'Wait for two more taps to wake the engines.'),
    (242.4,'Wait for the last pair. Spread your wings.'),
    (264,'Each tap brings the clouds closer.'),
    (440,'A tap sends a ring across the water.'),
    (578,'Play the bounce on the drum pad.'),
    (728,'Tap three notes to light the steps in turn.'),
    (799,'Listen for the two softer answers to each note.'),
    (971.55,'Find Finn by ear. His voice opens the left curtain. The ship’s call lets you try again.'),
    (980.65,'Find Nautilus on the right to bring out the rolled screen.'),
    (1071,'Each tap makes Lula flutter and enlarges the shadow.'),
    (1086.3,'The invitation returns with lower voices underneath.'),
    (1160.2,'Wait for two taps. The audience leads the next phrase.'),
    (1187,'Rest the drum pad for the freeze.'),
    (1233.1,'The four-note phrase returns for the bow.'),
    (1366,'Play an encore together.'),
    (1413.4,'Wait for two soft taps to finish the lullaby.')]:
    events.append((t,1,'*'+action+'*'))
lines=['# Finn & Aleia · Lula in Xibalba','### The Shadow Festival','Live rehearsal script · 23:50 plus audience pauses. The Shadow Festival is an imaginary event. Times follow the score.']
for t,kind,text in sorted(events):
    stamp=f'{int(t)//60:02}:{int(t)%60:02}'
    lines.append(text if kind==0 else stamp+'  '+text)
(base/'Shadow-Festival.md').write_text('\n\n'.join(lines)+'\n')
