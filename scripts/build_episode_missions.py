"""Build the facilitator's reference cards. No transcript text, audio or notes are embedded."""
import csv
import json
import re
import subprocess
from pathlib import Path
from collections import Counter

root = Path(__file__).resolve().parents[1]
out = root/'artifacts/docents'
pwa = root/'parent-pwa'
works = {
 'joy':('Beethoven · Symphony 9, Ode to Joy','beethoven-joy'),
 'new':('Dvořák · Symphony 9, Largo','dvorak-9-02'),
 'morning':('Grieg · Morning Mood',),
 'dance':('Brahms · Hungarian Dance 5',),
 'horn':('Mozart · Horn Concerto 2','mozart-horn-2-iii'),
 'carmen':('Bizet · Carmen Suite 1, Les Toréadors','bizet-635','Related work'),
 'night':('Mozart · Eine kleine Nachtmusik, I','mozart-night'),
 'king':('Grieg · In the Hall of the Mountain King','mountain-king'),
 'arles':('Bizet · L’Arlésienne Suite 2',),
 'brand':('Bach · Brandenburg Concerto 5','bach-brandenburg-5-3','Related work'),
 'elise':('Beethoven · Für Elise','fur-elise'),
 'bee':('Rimsky-Korsakov · Flight of the Bumblebee',),
 'spring':('Vivaldi · Spring, I','vivaldi-spring-01'),
 'suite':('Bach · Orchestral Suite 2',),
 'swan':('Tchaikovsky · Swan Lake','tchaikovsky-swan','Related work'),
 'fifth':('Beethoven · Symphony 5, I','beethoven-5-1'),
 'blue':('Johann Strauss II · The Blue Danube','strauss-danube'),
 'piano':('Mozart · Piano Concerto 21',),
 'hum':('Dvořák · Humoresque 7',),
 'march':('Gounod · Funeral March of a Marionette',),
 'tell':('Rossini · William Tell overture',),
 'moldau':('Smetana · The Moldau',),
 'unfinished':('Schubert · Unfinished Symphony',),
 'forty':('Mozart · Symphony 40',),
 'rondeau':('Mouret · Rondeau',),
 'wedding':('Mendelssohn · Wedding March','mendelssohn-wedding'),
 'aida':('Verdi · Aida',),
 'nut':('Tchaikovsky · Nutcracker Suite',),
 'water':('Handel · Water Music, Suite 1',),
 'trout':('Schubert · Trout Quintet',),
 'trold':('Grieg · Wedding Day at Troldhaugen','grieg-troldhaugen'),
 'overture':('Tchaikovsky · 1812 Overture',),
 'violin':('Mendelssohn · Violin Concerto in E minor',),
 'fire':('Stravinsky · Firebird Suite',)
}
lessons = {
 'phrase':('Recognition','Show the first shape, cover it, then offer it beside a different shape. Ask which came first.','Recall the opening cue.'),
 'pace':('Tempo','Move two fingers along one path, first slowly and then quickly. Keep the size of the steps the same.','Compare speeds.'),
 'register':('Register','Offer a low hand and a high hand. Match the height of a sound or choose a hand by looking.','Compare high and low at equal loudness.'),
 'strength':('Dynamics','Conduct with fingertips and then a whole hand. Let the child make the gesture as small as they like.','Compare soft and full at a comfortable level.'),
 'voice':('Timbre','Contrast a cloth rustle and a fingertip tap. Show the sources, hide them, then repeat one.','Recognize a source by its sound.'),
 'shape':('Articulation','Draw a continuous line, then separate dots with the same hand. Follow either with a fingertip.','Compare connected and detached movement.')
}
def read(name):
    return json.loads(name.read_text())
plans={p['id']:p for p in read(out/'Mission-plans.json')}
catalog={p['id']:p for p in read(pwa/'heritage/catalog.json')}
index={r['episode'][:5]:r for r in csv.DictReader((out/'Episode-index.csv').read_text(encoding='utf-8-sig').splitlines())}
library={}
for line in (pwa/'saucer-classical.js').read_text().split('export const completeWorks')[0].splitlines():
    if line.strip().startswith('["'):
        key,composer,title,duration,edition=json.loads(line.strip().rstrip(','))
        library[key]=(composer+' · '+title,duration,edition)
points=read(root/'scripts/episode-waypoints.json')
# Local, unaltered recordings have separate provenance from the composition.
import base64,hashlib
recordings=read(root/'scripts/episode-recordings.json')
for item in recordings.values():
    if 'sha256' in item:
        path=pwa/'missions/recordings'/item['file']
        assert hashlib.sha256(path.read_bytes()).hexdigest()==item['sha256'],path
credits=['# Mission listening sources','','Unmodified recordings from Wikimedia Commons, stored under short filenames. These are independent performances. The cards identify related selections separately from featured movements.','']
for rec in recordings.values():
    if 'sha256' not in rec:continue
    rights=f"[{rec['license']}]({rec['licenseURL']})" if rec['licenseURL'] else rec['license']
    credits.append(f"- [{rec['title']}]({rec['source']}) · {rec['credit']} · {rights} · `{rec['file']}`")
(pwa/'missions/recordings/CREDITS.md').write_text('\n'.join(credits)+'\n')
midi_credits={}
for name in ['README.md','CREDITS.md']:
    for l in (pwa/'missions'/name).read_text().splitlines():
        if m:=re.search(r'piece-info.cgi\?id=(\d+)\)',l):
            midi_credits[int(m[1])]=l.split(m[0],1)[1].strip(' ·').split(' · `')[0] if name=='CREDITS.md' else 'Public domain edition · The Mutopia Project'
# Where the featured work is missing, offer a separate, identified classical
# listening exercise. These are references to existing editions, never new notes.
exercises={'arles':'bizet-649','piano':'mozart-night','rondeau':'bach-brandenburg-2-01',
 'trout':'schubert-ave','fire':'mountain-king','violin':'tchaikovsky-35-03',
 'aida':'bizet-635','nut':'tchaikovsky-swan','overture':'tchaikovsky-35-01'}
embedded={}
def midi_track(key,match):
    title,duration,edition=library[key]
    if key not in embedded:
        embedded[key]=base64.b64encode((pwa/'missions'/(key+'.mid')).read_bytes()).decode()
    return dict(format='MIDI',key=key,title=title,fit=match,credit=midi_credits[edition],
                source=f'https://www.mutopiaproject.org/cgibin/piece-info.cgi?id={edition}',duration=duration)
def media(code,work,row):
    choices=[]
    if row.get('midi'):
        choices.append(midi_track(row['midi'][:-4],row['midiStatus']))
    rec=recordings.get(work)
    if rec and rec.get('sha256'):
        related=code in ('S2E20','S1E20')
        choices.insert(0,dict(**rec,format='Recording',fit='Related work' if related else 'Featured work'))
    if not choices:
        choices.append(midi_track(exercises[work],'Alternate listening study'))
    row['playback']=choices
    row['availability']=choices[0]['fit']
    row['listeningSource']=choices[0]['title']
    row['audioFormat']=choices[0]['format']
    row['mediaLink']=choices[0]['source']

symbols={k:[left,right] for k,left,right in (line.split() for line in (root/'scripts/episode-symbols.txt').read_text().splitlines())}
assert set(symbols)==set(index)
records=[]
for row in csv.DictReader((root/'scripts/episode-missions.psv').read_text().splitlines(),delimiter='|'):
    code=row['id']
    source=index[code]
    transcript=root/'artifacts/little-einsteins'/(source['episode']+'.txt')
    assert source['transcript'] in transcript.read_text()
    row.update(title=source['episode'][6:],source=source['transcript'],revision=transcript.read_text().splitlines()[2],
               leads={k:list(map(int,v.split())) for k,v in list(source.items())[2:] if v})
    anchors=[]
    for tag in row.pop('links').split(','):
        key=tag.strip('~')
        if not key.isdigit():
            row['coverage']={'geo':'Geography only','ocean':'Ocean setting','studio':'Studio','solar':'Sky route'}[key]
            continue
        p=plans[key]
        assert p['status']!='Hold for review'
        anchors.append(dict(id=key,site=p['site'],host=p['host'],country=p['country'],fit='Regional or thematic' if tag.startswith('~') else 'Route stop',
                            modelFlag=p['model'],planStatus=p['status'],focus=p['focus'],coordinates=catalog[key]['location']))
    if anchors:
        row['coverage']='Route stop' if any(a['fit']=='Route stop' for a in anchors) else 'Regional or thematic'
    row['anchors']=anchors
    courses=[]
    def earth(name,xy,source,kind):
        if not xy:return
        lat,lon=xy
        assert abs(lat)<=90 and abs(lon)<=180
        courses.append(dict(name=name,source=source,kind=kind,
                            query=f'course=earth&destination=coordinates&latitude={lat}&longitude={lon}'))
    if code in points:
        name,lat,lon,src=points[code]
        earth(name,[lat,lon],src,'Geographic reference')
    for a in anchors:
        earth(a['site'],a['coordinates'],'https://whc.unesco.org/en/list/'+a['id']+'/',a['fit'])
    if code in ('S1E01','S1E25'):
        for name in (['Saturn'] if code=='S1E01' else ['Venus','Mars','Saturn']):
            courses.append(dict(name=name,kind='Solar destination',query='course=solar&destination='+name.lower()))
    if row['coverage']=='Ocean setting':
        courses.append(dict(name='Open Pacific',kind='Ocean rehearsal',query='course=earth&destination=pacific'))
    details={'274':['heritage/story/machu274-5.jpg','heritage/story/machu274-3.jpg','heritage/story/machu274-1.jpg'],
             '395':['heritage/story/site395-5.jpg','heritage/story/site395-4.jpg','heritage/story/site395-1.jpg'],
             '75':['voyage/assets/earth-time/grand-canyon-aerial.webp'],
             '483':['voyage/assets/earth-time/yucatan-aerial.webp']}
    for c in courses:
        site_id=c.get('source','').strip('/').split('/')[-1]
        if site_id in details:
            c['frames']=details[site_id]
            assert all((pwa/path).is_file() for path in c['frames'])
        if c['name']=='Open Pacific':c['point']=[0,-150]
        elif 'latitude=' in c['query']:
            query=dict(part.split('=') for part in c['query'].split('&'))
            c['point']=[float(query['latitude']),float(query['longitude'])]
    row['courses']=courses
    assert courses or row['coverage']=='Studio',code
    work_id=row.pop('work')
    work=works[work_id]
    row['featured']=work[0]
    row['midiStatus']=work[2] if len(work)>2 else 'Theme or movement' if len(work)>1 else 'No local match'
    if len(work)>1:
        stem=work[1]
        local=pwa/'missions'/(stem+'.mid')
        assert local.read_bytes()[:4]==b'MThd'
        title,duration,edition=library[stem]
        row.update(midi=local.name,localTitle=title,duration=duration,edition=f'https://www.mutopiaproject.org/cgibin/piece-info.cgi?id={edition}')
    media(code,work_id,row)
    axis=row.pop('listen')
    row['skill'],row['demo'],row['goal']=lessons[axis]
    row['lead']={'pace':'Bruno','voice':'Mimo','register':'Lula','strength':'Lula','phrase':'Pip','shape':'Pip'}[axis]
    row['opening']=row['lead']+' points to '+row['places'].split(' → ')[0]+'. '+row['question']
    row['choices']=[]
    for i in ['a','b']:
        label,result=row.pop(i).split(': ',1)
        row['choices'].append(dict(label=label,symbol=symbols[code][len(row['choices'])],action='Indicate '+label.lower()+' or use the '+('left' if i=='a' else 'right')+' pad.',result=result))
    row['retry']='Repeat the demonstration once. Swap sides or let the child watch.'
    row['close']='Let the child show the chosen gesture to '+row['lead']+'. Hold the last view in silence.'
    row['controls']={'left':'CC80 0–63','right':'CC80 64–127','replay':'CC82 >63','hit':'CC81 >63'}
    records.append(row)
assert len(records)==len(index)==69 and set(index)=={r['id'] for r in records}
# A compact, audio-free manifest for Saucer World's existing mission controls.
flight=[]
for r in records:
    track=r['playback'][0]
    midi=track['format']=='MIDI'
    first=r['courses'][0] if r['courses'] else None
    flight.append(dict(code=r['id'],name=r['title'],source=r['source'],first=first,
                       question=r['question'],choices=r['choices'],track=dict(
                       name=track['title']+' · '+track['fit'],midi=midi,source=track['source'],
                       url='./missions/'+(track['key']+'.mid' if midi else 'recordings/'+track['file']))))
(pwa/'missions/episode-index.json').write_text(json.dumps(flight,ensure_ascii=False,indent=2)+'\n')
encoded=json.dumps(records,ensure_ascii=False,indent=2)
(out/'Episode-missions.json').write_text(encoded+'\n')
with (out/'Episode-missions.csv').open('w',encoding='utf-8-sig',newline='') as f:
    writer=csv.writer(f)
    keys='id title story places coverage art featured midiStatus midi localTitle availability listeningSource audioFormat mediaLink skill lead demo question'.split()
    writer.writerow(keys+['left','right','retry','close','plans','source','edition','courses'])
    for r in records:
        writer.writerow([r.get(k,'') for k in keys]+[c['label']+' — '+c['result'] for c in r['choices']]+
            [r['retry'],r['close'],' / '.join(a['id']+' '+a['site']+' ('+a['fit']+')' for a in r['anchors']),r['source'],r.get('edition',''),' / '.join(c['name']+' · '+c['query'] for c in r['courses'])])
adapter=subprocess.check_output(['node','-e',"""process.stdout.write(require('esbuild').buildSync({entryPoints:['parent-pwa/mission-midi.mjs'],bundle:true,format:'iife',globalName:'Inputs',write:false,minify:true}).outputFiles[0].text)"""],cwd=root,text=True)
player=subprocess.check_output(['node','-e',"""process.stdout.write(require('esbuild').buildSync({entryPoints:['parent-pwa/saucer-mission-music.js'],bundle:true,format:'iife',globalName:'Music',write:false,minify:true,legalComments:'inline',define:{'import.meta.url':'document.baseURI'},external:['./vendor/gm-1/engine.js']}).outputFiles[0].text)"""],cwd=root,text=True)
page=(root/'scripts/episode-missions.html').read_text().replace('/*INPUTS*/',adapter).replace('/*ROWS*/',encoded.replace('</','<\\/'))
stage=(root/'scripts/episode-stage.js').read_text().replace('/*MIDI*/',json.dumps(embedded))
license_text=(pwa/'vendor/tonejs-midi-2.0.28.js').read_text().split('*/',1)[0]+'*/'
page=page.replace('/*PLAYER*/',license_text+'\n'+player).replace('/*STAGE*/',stage)
(out/'Episode-missions.html').write_text(page)
(pwa/'episode-missions.html').write_text(page)
print(Counter(r['availability'] for r in records))
for key in ['coverage','midiStatus']:
    print(Counter(r[key] for r in records))
print(len({a['id'] for r in records for a in r['anchors']}),'unique plans')

book=['# Little Einsteins in the Astrarium mission framework','',
      'Use the episode as a reference for a place, a problem and a listening skill. The crew prompts and outcomes are original proposals. Offer both gestures first, accept a look or reach, and let the child pass or repeat. For a group of four to six, rotate lookout, navigator, conductor and storyteller. Invite the remaining children to demonstrate the two possibilities.','',
      'The [interactive field guide](Episode-missions.html) accepts two sides from touch or MIDI. Below middle C selects left. Middle C and above select right. CC80 uses the same split at 64. CC82 repeats the demonstration. Press Play to hear the credited edition or performance. The visual prompts follow the playback clock. Alternate listening studies use other named works. A matching theme or movement may have a different arrangement, duration and instrumentation. A related selection can be a different movement. See [edition credits](../../parent-pwa/missions/CREDITS.md) and [performer credits](../../parent-pwa/missions/recordings/CREDITS.md).','',
      'Numbering follows the [local transcript index](Episode-index.csv). Our HUGE Adventure overlaps the last two season-one stories. The Firebird special appears as S2E40. The [episode overview](https://en.wikipedia.org/wiki/List_of_Little_Einsteins_episodes) and [series index](https://littleeinsteins.fandom.com/wiki/Episodes) use different conventions. Routes are selected waypoints. A site plan covers one stop and does not imply a detailed 3D model.','',
      '## Contents','',
      ' · '.join(f'[{s}](#season-{i})' for i,s in enumerate(['Season one and opening special','Season two and Firebird'],1))+' · [MIDI gaps](#midi-gaps)','']
for r in records:
    if r['id'] in ('S1E00','S2E01'):
        book.extend(['## Season '+r['id'][1],''])
    book.extend([f"### {r['id']} · {r['title']}",'',r['story']+' [Transcript reference]('+r['source']+')','',
                 '**Route**  '+r['places'],''])
    if r['anchors']:
        book.extend([' · '.join(f"[{a['site']}](Mission-planner.html#{a['id']}) ({a['fit'].lower()})" for a in r['anchors']),''])
    book.extend(['**Art**  '+r['art']+'  ','**Music**  '+r['featured']+'  ',
                 '**MIDI**  '+r['midiStatus']+(f" · [{r['localTitle']}]({r['edition']}) · `{r['midi']}`" if r.get('midi') else ''),'',
                 f"**Listen**  {r['availability']} · [{r['listeningSource']}]({r['mediaLink']}) · {r['audioFormat']}",'',
                 f"**{r['lead']} · {r['skill']}**  {r['demo']}",'',r['question'],''])
    for side,c in zip(('Left','Right'),r['choices']):
        book.append(f"- {side} · **{c['label']}** — {c['result']}")
    book.extend(['',r['close'],''])
book.extend(['## MIDI gaps','','These entries lack a confirmed local theme or movement. Check the specific movement and edition before assigning playback. Counts include overlapping specials.','',
             '| Featured music | Entries | Local status |','|---|---|---|'])
for title,n in Counter(r['featured'] for r in records if r['midiStatus']!='Theme or movement').most_common():
    group=[r for r in records if r['featured']==title]
    book.append(f"| {title} | {n} · "+', '.join(r['id'] for r in group)+' | '+group[0]['midiStatus']+' |')
(out/'Episode-missions.md').write_text('\n'.join(book)+'\n')
