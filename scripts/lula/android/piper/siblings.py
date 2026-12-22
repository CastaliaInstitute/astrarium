from pathlib import Path
import re,json,sys
from piper_tts import PiperVoice
v=PiperVoice.load(sys.argv[1])
def ms(s):
 h,m,t,f=map(int,re.split('[:,]',s))
 return ((h*60+m)*60+t)*1000+f
from child_script import changes
rows=[]
for block in Path(sys.argv[2]).read_text().strip().split('\n\n'):
 n,when,line=block.splitlines()
 role,_,words=line.partition(': ')
 if role not in ('Finn','Aleia'):continue
 start,end=map(ms,when.split(' --> '))
 words=changes.get(int(n),words)
 words=words.replace('’',"'").replace('MIMO','Meemo').replace('Mimo','Meemo').replace('Chichén Itzá','Chee chen eet sah')
 words=words.replace("Chichen Itza","Chee chen eet sah").replace("El Castillo","El Cas tee yo").replace("loooong","long").replace("Shh!","Shush!")
 who,hz=(110,25400) if role=='Finn' else (66,24400)
 pace=1.35 if role=='Finn' else 1.3
 if len(words.split())<=3:pace-=.06
 if int(n) in (8,208):pace=1.4
 if 'asleep' in words or 'little taps' in words or 'quiet' in words:pace=1.42
 if words.endswith('?'):pace+=.035
 if '!' in words:hz+=330
 if '...' in words or 'Oh,' in words:hz-=440
 ids=[v.phonemes_to_ids(p) for p in v.phonemize(words) if p]
 rows.append([int(n),role,who,hz,ids,end-start,pace])
assert len(rows)==202
Path(sys.argv[3]).write_text(json.dumps(rows))
