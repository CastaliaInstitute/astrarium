"""Join site inventory to prior inspection frames and the new projector route, by UNESCO ID."""
import json,csv,sys,pathlib,collections,statistics,math
from collections import Counter,defaultdict
src,out=map(pathlib.Path,sys.argv[1:3])
def read(name):return json.loads((out/name).read_text())
def write(name,data):(out/name).write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))
cat={s['id']:s for s in json.load(open('parent-pwa/heritage/catalog.json'))}
route=read('relief/route.json')
frames={r['path']:r for r in read('frame-evidence.json')}
assets={(x['site'],x['file']):x for x in read('model-evidence.json')}
rows=list(csv.DictReader(open(src/'stops.csv',encoding='utf-8-sig')))
groups=defaultdict(list);owners=defaultdict(set)
for r in rows:
    groups[r['id']].append(r)
    for key in ['approach','middle','departure']:owners[frames[r[key]]['digest']].add(r['id'])
assert len(route)==len(cat)==len(groups)==1273 and len(frames)==len(rows)*3
def grade(m):
    return 'ABCDE'[sum(m>limit for limit in (1,5,10,30))]
issues={'seam':'seams','edge':'edge loss','float':'floating geometry','stretch':'stretching','pattern':'repetition','slab':'slab edges','void':'voids','bands':'banding','blur':'blur','blank':'blank view','dark':'dark view','crop':'clipping','haze':'haze','box':'block geometry','flat':'flat view','wrong':'target mismatch','far':'distant camera','water':'water dominates','woods':'canopy','trees':'tree cover','city':'urban clutter','field':'field dominates','generic':'weak identity','object':'object only','light':'lighting'}
def km(a,b):
    x,y=map(math.radians,a);u,v=map(math.radians,b)
    return round(12742*math.asin(min(1,math.sqrt(math.sin((x-u)/2)**2+math.cos(x)*math.cos(u)*math.sin((y-v)/2)**2))),2)
properties=[];stops=[]
for i,s in enumerate(route,1):
    ident=s['id'];meta=cat[ident];model=meta['models'];valid=[m for m in model if assets[ident,m['filename']].get('digestOK') and assets[ident,m['filename']]['valid']]
    available=[m for m in valid if not m.get('terrain') and not m.get('specimen')]
    grids=[m['terrain']['resolutionMeters'] for m in valid if m.get('terrain',{}).get('resolutionMeters')]
    textures=[max(t.get('width',0),t.get('height',0)) for m in valid for t in m.get('textures',[])]
    old=groups[ident];flags=[];tags=set();duplicates=set()
    for r in old:
        tags.add(r['tag']);f=[frames[r[k]] for k in ['approach','middle','departure']]
        dup=sorted(set.union(*(owners[q['digest']] for q in f))-{ident})
        flags0=[issues[r['tag']]] if r['tag'] in issues else []
        if dup:flags0.append('repeated image');duplicates.update(dup)
        if any(q['dark']>.65 for q in f):flags0.append('shadow clipping risk')
        if any(q['bright']>.65 for q in f):flags0.append('highlight clipping risk')
        if statistics.median(q['edge'] for q in f)<.003:flags0.append('low detail')
        if r['check']=='Check position':flags0.append('check position')
        dist=km([s['latitude'],s['longitude']],json.loads(r['location']))
        flags+=flags0
        stops.append(dict(id=ident,name=r['site'],stop=int(r['index'])+1,type=r['scene'],model=r['model'],review=r['note'],tag=r['tag'],flags=flags0,duplicates=dup,kmToFlight=dist,oldCoords=r['location'],match=r['check'],accuracy=int(r['accuracy']),aesthetic=int(r['aesthetic']),images=[q['path'] for q in f],edges=[q['edge'] for q in f],sharpness=[q['sharp'] for q in f]))
    oldScores=[min(int(r['aesthetic']),int(r['accuracy'])) for r in old]
    severe=bool(duplicates or tags&{'wrong','blank','void'} or min(oldScores)==1)
    isNatural=s['category']=='Natural'
    terrainOnly=not available and not meta.get('landmark')
    if isNatural:
        need='Survey terrain' if s['spacing']>30 or s['flat']>.75 else 'Check landform'
        nextStep='Verify the representative landform. Prioritize a finer surface, coastline or bathymetry before adding buildings.'
    elif meta.get('landmark') or ident=='483':
        need='Integrate landmark'
        nextStep='Compare the existing Reality View landmark with the review target. Attach it to the native circuit after scale and alignment checks.'
    elif available:
        need='Inspect model'
        nextStep='Compare source coverage, texture and orientation with this component. Reuse verified geometry before rebuilding missing features.'
    elif valid:
        need='Add structure'
        nextStep='Existing survey or specimen coverage is partial. Identify the defining structure and evaluate a measured model or a documented reconstruction.'
    elif model:
        need='Recover asset'
        nextStep='Retrieve and verify the catalogued asset and license before commissioning reconstruction.'
    elif any(r['scene']=='model' and r['model']!='Site terrain' for r in old):
        need='Recover model'
        nextStep='An earlier inspection shows a model. Reconcile its file and license with this catalog before planning a rebuild.'
    elif any(r['scene']=='reconstruction' for r in old):
        need='Recover reconstruction'
        nextStep='Check the archived reconstruction against source plans, then align it with this stop.'
    else:
        need='Build model'
        nextStep='Locate a survey of the defining feature. Use a labeled reconstruction only where evidence supports it.'
    if s.get('component'):nextStep='Confirm the chosen component. '+nextStep
    if duplicates:nextStep='Check tile reuse against IDs '+', '.join(sorted(duplicates))+'. '+nextStep
    alerts=[]
    if s['flat']>.95:alerts.append('nearly flat relief')
    if s['slope99']>1.8:alerts.append('steep samples')
    if s.get('fallback'):alerts.append('coarser DEM')
    if s['maximum']<0:alerts.append('below sea level')
    if s['offset']>5:alerts.append('changed target')
    if ident in ['868','1567']:alerts.append('representative point')
    priority='P1' if severe or s['flat']>.95 else 'P2' if min(oldScores)<=2 or alerts or not isNatural and terrainOnly else 'P3'
    s.update(grade=grade(s['spacing']),need=need,flag=', '.join(alerts) or 'Relief pass',priority=priority)
    sampling=max(s['spacing']/2,s['span']/512)
    properties.append(dict(**s,imageryGrade=grade(sampling),imagerySampling=round(sampling,3),sequence=i,components=meta['componentCount'],archiveFlags=list(dict.fromkeys(flags)),alerts=alerts,models=len(model),local=len(valid),bestGrid=min(grids,default=None),texture=max(textures,default=None),surveys=len(meta['surveys']),landmark=meta.get('landmark'),action=nextStep,stops=len(old),candidate=(available or valid or model or [{}])[0].get('filename',''),catalogCoords=meta['location'],accuracy=round(statistics.mean(int(r['accuracy']) for r in old),1),aesthetic=round(statistics.mean(int(r['aesthetic']) for r in old),1)))
write('properties.json',properties);write('stops.json',stops);write('relief/route.json',route)
for key in ['grade','priority','need']:print(key,Counter(s[key] for s in properties))
print('flags',Counter(a for s in properties for a in s['alerts']))
print('repeated',[(k,v) for k,v in owners.items() if len(v)>1][:4])
template=pathlib.Path(__file__).with_name('heritage_report.html').read_text()
def embedded(data):
    return json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
(out/'review.html').write_text(template.replace('__PROPERTIES__',embedded(properties)).replace('__STOPS__',embedded(stops)))
