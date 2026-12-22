"""Index local transcript evidence. No episode dialogue or music is exported."""
from pathlib import Path
import re,csv,collections
patterns={
'comparison':r'does (?:it|that|this) sound|sounds? (?:just )?like|which (?:one|way|door|instrument)|same (?:sound|music|song)',
'tempo':r'\b(?:accelerando|ritardando|adagio|allegro|moderato|faster|slower)\b',
'dynamics':r'\b(?:crescendo|decrescendo|fortissimo|pianissimo|louder|softer|quietly|forte)\b',
'pitch':r'\b(?:higher|lower|high notes?|low notes?|pitch)\b',
'movement':r'\b(?:clap|pat|tap|stomp|dance|conduct|march|sway)\b',
'listening':r'\b(?:listen|hear|listening)\b',
'singing':r'\b(?:sing|singing|sang)\b'}
rows=[]
for path in sorted(Path('artifacts/little-einsteins').glob('*.txt')):
 lines=path.read_text().splitlines()
 hits={k:[] for k in patterns}
 for i,line in enumerate(lines,1):
  if re.fullmatch('Curtain Call',line.strip(),re.I) and i>60:break
  if not re.match(r'^[^:\[\]]{1,35}:',line):continue
  for k,expr in patterns.items():
   if re.search(expr,line,re.I):hits[k].append(i)
 rows.append({'episode':path.stem,'transcript':next((s for s in lines if s.startswith('https://')),''),**{k:' '.join(map(str,v)) for k,v in hits.items()}})
out=Path('artifacts/docents/Episode-index.csv')
out.parent.mkdir(parents=True,exist_ok=True)
with out.open('w',encoding='utf-8-sig') as f:
 w=csv.DictWriter(f,fieldnames=rows[0]);w.writeheader();w.writerows(rows)
print(len(rows),{k:sum(bool(r[k]) for r in rows) for k in patterns})
print([r['episode'] for r in rows if not any(r[k] for k in patterns)])
