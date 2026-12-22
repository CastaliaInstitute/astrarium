from pathlib import Path
import csv, json, collections, subprocess, re
here=Path(__file__).resolve().parent
root=here.parents[1]
src=root/'artifacts/docents'
out=root/'artifacts/curriculum'
out.mkdir(parents=True,exist_ok=True)
def read(name):return (here/name).read_text().strip()
def rows(name):
    data=list(csv.DictReader(read(name+'.psv').splitlines(),delimiter='|'))
    assert all(None not in r and all(r.values()) for r in data)
    return data
def pairs(name):
    r=[s.split(' ',1) for s in read(name+'.txt').splitlines()]
    assert len(dict(r))==len(r)
    return dict(r)
def load(p):return json.loads(p.read_text())
def dump(data):return json.dumps(data,ensure_ascii=False,separators=(',',':'))
def table(name,items):
    with (out/(name+'.csv')).open('w',encoding='utf-8-sig',newline='') as fp:
        w=csv.DictWriter(fp,fieldnames=list(dict.fromkeys(k for row in items for k in row)))
        w.writeheader();w.writerows(items)
units=rows('units')
games={r['code']:r for r in rows('games')}
stage=pairs('stage')
probes={r['code']:r for r in rows('field-checks')}
assert probes.keys()==games.keys()
places=pairs('places')
custom={r['id']:r for r in rows('flagship')}
checks={r['id']:r for r in rows('checks')}
quiet=pairs('quiet')
catalog={p['id']:p for p in load(root/'parent-pwa/heritage/catalog.json')}
original={p['id']:p for p in load(src/'Mission-plans.json')}
assert catalog.keys()==original.keys()==places.keys()
assert set(quiet)=={i for i,p in original.items() if p['status']=='Hold for review'}
assert custom.keys()==checks.keys()=={i for i,p in original.items() if p['status']=='Hand planned'}
assert set(games)==set(stage)==set('ABCDEFGHIJKLMNOPQRSTUVWX')
assert len(set(s[2:] for s in places.values()))==len(catalog)
revisions={r["id"]:r for r in rows("revisions")}
additional=set('87 1091 1158 143 232 1587 1471 332 1634 1200 130 1103 743 460 1610 442 1310 1698'.split())
assert additional==set(pairs('extra-review'))
quiet.update(pairs('extra-review'))
assert revisions.keys()==custom.keys()
def unit(k):return 1+(ord(k)-65)//4
companions=rows('companions')
lessons=[]
for i,p in original.items():
    k,focus=places[i].split(' ',1)
    assert catalog[i]['name']==p['site']
    shared=dict(id=i,site=p['site'],country=p['country'],host=p['host'],focus=focus,url='https://whc.unesco.org/en/list/'+i+'/')
    if i in quiet:
        # Rotate companion lessons by stable site ID, independent of the history.
        companion=companions[int(i)%len(companions)]
        lessons.append(dict(**shared,companion=companion,track='Adult review',unit=0,code='Z',title='Before a visit',model=quiet[i],evidence='Keep a source note with the speaker, date, limits on use and the decision.',a='Defer the visit. Return to a familiar room activity with no reference to the site.',b='Prepare privately. Compare the official entry with a local community or custodian account before considering any child visit.',context='Keep music, role play, scoring and automatic projection off for this plan.',**{'return':'Revisit the decision with the relevant local educator. A decision to leave the visit out is valid.'}))
        continue
    g={**games[k],**custom.get(i,{})}
    g.pop('id',None)
    u=unit(k)
    assert '@' in stage[k]
    context=g.pop('context','Use a permitted view or a simple tabletop analogy. Check this proposed feature with the site and local educators. No claim is made about local music or custom.')
    check=checks.get(i,{})
    edit=revisions.get(i,{})
    urow=units[u-1]
    probe=probes[k]
    test=check.get('test',probe['test'])
    if not edit:
        g['return']=probe['reveal']+' Later, '+g['return'][0].lower()+g['return'][1:]
    lessons.append(dict(**shared,materials=probe['materials'],access=edit.get('alternative',urow['access']),refinement=edit.get('revision',''),track='Studio lesson' if i in custom else 'Field adaptation',unit=u,**g,stage=stage[k].replace('@',focus),skill=units[u-1]['skill'],context=context,risk=check.get('risk',probe['risk']),test=test,desk=check.get('desk','')))
byid={r['id']:r for r in lessons}
episodes={p['id']:p for p in load(src/'Episode-missions.json')}
extra=[]
for i,s in pairs('episodes').items():
    k,story=s.split(' ',1)
    e=episodes[i]
    assert e['skill']==['Articulation','Tempo','Dynamics','Register','Timbre','Recognition'][unit(k)-1]
    extra.append(dict(id=i,title=e['title'],code=k,unit=unit(k),source='Episode study',story=story))
assert len(extra)==len(episodes)
shelf=(root/'docs/instrument-activities.md').read_text().split('## The 24 destination storyboards')[1].split('## Return visits')[0]
for n,s in enumerate(read('crosswalk.txt').splitlines()):
    k,title=s.split(' ',1)
    row=next(line for line in shelf.splitlines() if line.startswith('| '+title+' |'))
    extra.append(dict(id='Room '+str(n+1),title=title,unit=unit(k),code=k,source='Subject studio',story=row.split('|')[2].strip()))
course=[['86'],['426','1466','438'],['150'],['600','492','307'],['483'],['252','1689']]
assert set(sum(course,[]))==set(custom)
for n,ids in enumerate(course,1):
    assert all(byid[i]['unit']==n for i in ids)
    units[n-1]['ids']=ids
rubric=rows('rubric')
for k,g in games.items():g['stage']=stage[k].replace('@','a tabletop detail from the scene')
data=dict(principles=rows('principles'),lessons=lessons,units=units,rubric=rubric,games=games,extra=extra)
(out/'Curriculum.json').write_text(dump(data))
table('Site-missions',[{**{k:v for k,v in r.items() if k!='companion'},**{'room_'+k:v for k,v in r.get('companion',{}).items()}} for r in lessons]);table('Extensions',extra);table('Rubric',rubric)
table('Core-review',[{'id':r['id'],'lesson':r['title'],**{k['criterion']:v for k,v in zip(rubric,r['desk'])},'initial_points':sum(map(int,r['desk']))*2.5,'status':'Provisional • room review pending','revision':r['refinement'],'probe':r['test']} for r in lessons if r.get('desk')])
print(len(lessons),collections.Counter(r['unit'] for r in lessons))
print('Unrepresented',set(games)-{r['code'] for r in lessons})
print('Core scores',[(r['id'],sum(map(int,r['desk']))*2.5) for r in lessons if r.get('desk')])
sounds=subprocess.check_output(['node',here/'sound.mjs'],text=True)
html=read('teacher.html').replace('/*SAMPLES*/',sounds).replace('/*CURRICULUM*/',dump(data).replace('<','\\u003c'))
(out/'Nautilus.html').write_text(html)
(out/'Start-here.txt').write_text((here/'Start-here.txt').read_text())
