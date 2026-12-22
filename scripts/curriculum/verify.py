"""Check curriculum coverage using the original catalog and printed pages."""
from pathlib import Path
import csv,json,re,subprocess
root=Path(__file__).resolve().parents[2]
out=root/'artifacts/curriculum'
data=json.loads((out/'Curriculum.json').read_text())
def pages(name):
    pdf=out/(name+'.pdf')
    items=subprocess.check_output(['pdftotext','-layout',str(pdf),'-']).decode().split('\f')
    return [p for p in items if p.strip()]
def read(name):
    with (out/(name+'.csv')).open(encoding='utf-8-sig') as f:return list(csv.DictReader(f))
ref=json.loads((root/'parent-pwa/heritage/catalog.json').read_text())
orig={x['id']:x for x in json.loads((root/'artifacts/docents/Mission-plans.json').read_text())}
ids={x['id'] for x in ref}
assert len(ids)==len(ref)==1273
cards={p['id']:p for p in data['lessons']}
assert ids==cards.keys()
rows=read('Site-missions')
assert len(rows)==len(ids) and {x['id'] for x in rows}==ids
for r in rows:
    p=cards[r['id']]
    assert r['host']==orig[r['id']]['host'] and r['site']==p['site']
    assert r['a']!=r['b'] and p['focus']==r['focus'] and r['return']
    if orig[r['id']]['status']=='Hold for review':assert p['unit']==0
    if not p['unit']:assert r['room_outcome'] and '?' in r['model']
    else:assert all(r[k] for k in ['model','materials','stage','access','question','extension','risk','test','evidence','context'])
assert len(read('Extensions'))==93
assert len(read('Rubric'))==10
assert len(read('Core-review'))==11
for r in read('Core-review'):
    assert sum(int(r[c['criterion']]) for c in data['rubric'])*2.5==float(r['initial_points'])
seen=set()
for unit in range(7):
    book=pages('Unit-'+str(unit) if unit else 'Adult-review')
    expected=[p for p in data['lessons'] if p['unit']==unit]
    assert len(book)==len(expected)
    for page,p in zip(book,expected):
        assert ('UNESCO property '+p['id']+' ') in page,(p['id'],page[-240:])
        compact=''.join(page.split())
        assert 'ADVENTURESINLISTENING' in compact
        assert ('WATCHFOR' in compact if unit else 'INDEPENDENTROOMLESSON' in compact)
        assert 'undefined' not in page and '�' not in page
        assert p['id'] not in seen
        seen.add(p['id'])
    print('Unit',unit,len(book),'cards')
assert seen==ids
book=pages('Teacher-book')
assert len(book)==38
body=' '.join(book)
for r in read('Core-review'):assert 'UNESCO property '+r['id']+' ' in body
for r in read('Extensions'):assert r['id'].replace(' ','').upper() in ''.join(body.split())
print('Verified every site ID, question or preparation record, existing review holds, printed cards, source table, teacher book, score calculations and extensions.')
