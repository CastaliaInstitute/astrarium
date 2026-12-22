#!/usr/bin/env python3
"""Compile the UNESCO atlas into an orbital itinerary and circular-player overlays."""
import argparse
import csv
import html
import json
import math
from pathlib import Path
import re

from PIL import Image, ImageDraw, ImageFont

SIDE = 466
FPS = 24
STOP_FRAMES = 48
INTRO_FRAMES = 144
OUTRO_FRAMES = 120
FONT_DIR = Path('/System/Library/Fonts/Supplemental')
UNESCO = 'https://data.unesco.org/explore/dataset/whc001/'
NASA = 'https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/'

REPRESENTATIVE = {
    '1567': (50 + 51/60 + 7/3600, 2 + 53/60 + 28/3600, 'Menin Gate, Ypres', 'https://whc.unesco.org/document/167875#page=35'),
    '868': (45.047, 3.883, 'Notre-Dame Cathedral, Le Puy-en-Velay', 'https://whc.unesco.org/document/164146#page=1'),
}
# Representative historical periods for cases whose UNESCO summaries use named eras.
ANCHORS = {
    '86': (-2600, 'Old Kingdom pyramid fields'), '1527': (-39000, 'Aurignacian cave occupation'),
    '1572': (-9600, 'Pre-Pottery Neolithic'), '1405': (-7400, 'Neolithic settlement'),
    '1553': (900, 'Viking Age'),
    '1567': (1918, 'First World War and its aftermath'), '868': (1200, 'Medieval pilgrimage'),
    '668': (1100, 'Angkor period'), '483': (950, 'Late Classic to Early Postclassic'),
    '857': (1697, 'Rebuilding of the square'), '1298': (1908, 'Early 20th-century design'),
    '897': (1100, 'Medieval castle'), '846': (1800, 'Weimar Classicism'),
    '1656': (1250, 'Medieval Jewish heritage'),
}
PERIODS = [
    (-20_000, 'Deep time & early humans', 'DEEP TIME'),
    (-3000, 'Early settlements & monuments', 'EARLY SETTLEMENTS'),
    (-500, 'Ancient civilizations', 'ANCIENT WORLDS'),
    (500, 'Classical & late ancient worlds', 'CLASSICAL WORLDS'),
    (1000, 'Early medieval worlds', 'EARLY MEDIEVAL'),
    (1500, 'Medieval cities & kingdoms', 'MEDIEVAL WORLDS'),
    (1800, 'Early modern worlds', 'EARLY MODERN'),
    (1900, 'Industrial age & global exchange', 'INDUSTRIAL AGE'),
    (3000, 'Modern heritage', 'MODERN HERITAGE'),
    (math.inf, 'Landscapes & undated heritage', 'INSCRIPTION ORDER'),
]
ERA = r'B\.?\s*C\.?\s*E?\.?|A\.?\s*D\.?|C\.?\s*E\.?'
DATE = re.compile(
    rf'(?P<past>\d[\d,. ]*)\s*(?P<scale>million|billion|thousand)?\s+years\s+ago'
    rf'|(?P<ord>\d{{1,2}})(?:st|nd|rd|th)\s+(?P<unit>centur(?:y|ies)|millenni(?:um|a))(?:\s+(?P<ordera>{ERA}))?'
    rf'|(?P<year>\d{{1,6}}(?:,\d{{3}})*)(?:\s*[-–—]\s*(?P<last>\d{{1,6}}(?:,\d{{3}})*))?\s*(?P<era>{ERA})(?![A-Za-z])'
    rf'|\b(?P<plain>1[0-9]{{3}}|20[0-2][0-9])\b', re.I,
)
CONTEXT = re.compile(r'found(?:ed|ation)|built|construct|establish|settle|occup|flourish|develop|creat|date[ds]?\s+(?:from|to|back)|erect|commission|origin|reign|period|from the|between the|dating', re.I)
EXCLUDE = re.compile(r'inscrib|world heritage (?:list|commit)|restor|nominat|management plan|restric|excavat(?:ed|ion)|discover|designat|gazett|earthquake|destroy|damag|renovat|conservat', re.I)
NAMED_ERAS = [
    (r'Palaeolithic|Paleolithic|Aurignacian|Ice Age art', -25000),
    (r'Neolithic|New Stone Age', -4500),
    (r'Bronze Age', -1800), (r'Iron Age', -450),
    (r'Hellenistic', -220), (r'Roman Empire|Roman period|Roman city|Roman town', 150),
    (r'Viking Age', 900), (r'Middle Ages|medieval', 1200),
    (r'Renaissance', 1550), (r'Baroque', 1700),
    (r'Industrial Revolution', 1830), (r'First World War', 1918),
    (r'Second World War', 1943),
]


def date_number(group):
    return float(group.replace(',', '').replace(' ', ''))


def historical_period(row, site):
    if site['id'] in ANCHORS:
        year, note = ANCHORS[site['id']]
        return year, note, 'named period'
    text = ' '.join((row.get('description_en') or '', (row.get('justification_en') or '')[:2300]))
    text = re.sub(r'<[^>]*>', ' ', text)
    natural = site['category'] == 'Natural'
    candidates = []
    for sentence_index, sentence in enumerate(re.split(r'(?<=[.!?])\s+(?=[A-Z])', text)):
        for match in DATE.finditer(sentence):
            before = sentence[max(0, match.start() - 95):match.start()]
            immediate = before[-35:]
            explicit = any(match[group] for group in ('past', 'ord', 'era'))
            if EXCLUDE.search(immediate) and not match['past']:
                continue
            has_context = bool(CONTEXT.search(before))
            if not explicit and (not has_context or EXCLUDE.search(sentence) or natural):
                continue
            if natural and not match['past']:
                continue
            if match['past']:
                value = date_number(match['past']) * {None: 1, 'thousand': 1000, 'million': 1e6, 'billion': 1e9}[match['scale'].lower() if match['scale'] else None]
                if value < 4500 or value > 4.6e9:
                    continue
                year = 2000 - value
            elif match['ord']:
                ordinal = int(match['ord'])
                unit = 1000 if match['unit'].lower().startswith('millen') else 100
                if ordinal > (20 if unit == 1000 else 21):
                    continue
                year = (ordinal - .5) * unit
                if (match['ordera'] or '').lower().startswith('b'):
                    year = -year
            elif match['era']:
                year = date_number(match['year'])
                if match['last']:
                    year = (year + date_number(match['last'])) / 2
                if match['era'].lower().startswith('b'):
                    year = -year
            else:
                year = int(match['plain'])
            if year > 2026:
                continue
            score = (4 if explicit else 0) + (3 if has_context else 0) - min(sentence_index, 12) * .21
            if EXCLUDE.search(sentence):
                score -= 1.5
            candidates.append((score, -match.start(), year, match[0].strip().rstrip('.')))
    if candidates:
        _, _, year, token = max(candidates)
        return int(year), token, 'approximate date from UNESCO description'
    if not natural:
        for pattern, year in NAMED_ERAS:
            if match := re.search(pattern, text[:1600], re.I):
                return year, match[0], 'approximate named period'
    return None, '', 'UNESCO inscription order'


def build_route(catalog, records, shots):
    assert len({site['id'] for site in catalog}) == len(catalog)
    by_id = {str(row['id_no']): row for row in records if row.get('date_end') is None}
    sites = []
    for site in catalog:
        key = site['id']
        year, evidence, basis = historical_period(by_id[key], site)
        chapter = next(i for i, (limit, _, _) in enumerate(PERIODS) if (year if year is not None else 4000) < limit)
        if location := site['location']:
            lat, lon = location
            place, location_source = '', UNESCO
        else:
            lat, lon, place, location_source = REPRESENTATIVE[key]
        shot = shots.get(key)
        if shot:
            asset, = [m for m in site['models'] if m['filename'] == shot['filename']]
            shot = {**shot, **{field: asset.get(field) for field in ('name','credit','license','licenseUrl','source','coverage')}}
        sites.append({
            'id': key, 'name': site['name'], 'countries': site['countries'], 'region': site['region'],
            'category': site['category'], 'inscribed': int(site['year']), 'latitude': lat, 'longitude': lon,
            'representative': place, 'locationSource': location_source, 'yearEstimate': year,
            'dateEvidence': evidence, 'dateBasis': basis, 'chapter': chapter, 'detail': shot,
            'unesco': 'https://whc.unesco.org/en/list/' + key + '/',
        })
    sites.sort(key=lambda s: (s['chapter'], s['yearEstimate'] if s['yearEstimate'] is not None else s['inscribed'],
                              s['region'], s['countries'], s['name']))
    frame = INTRO_FRAMES
    for index, site in enumerate(sites, 1):
        site['stop'] = index
        site['startFrame'] = frame
        site['arrivalSeconds'] = round((frame + 12) / FPS, 3)
        site['frames'] = STOP_FRAMES + (site['detail']['frames'] if site['detail'] else 0)
        frame += site['frames']
    return sites, frame + OUTRO_FRAMES


def font(filename, size):
    return ImageFont.truetype(str(FONT_DIR / filename), size)


def centered(draw, y, text, face, fill):
    draw.text((SIDE // 2, y), text, font=face, fill=fill, anchor='mt')


def wrap(draw, value, face, width):
    result = ['']
    for word in value.split():
        trial = ' '.join((result[-1], word)).strip()
        if result[-1] and draw.textlength(trial, font=face) > width:
            result.append(word)
        else:
            result[-1] = trial
    return result


def overlay(label_file, sites):
    with label_file.open('wb') as dest:
        for site in sites:
            image = Image.new('RGBA', (SIDE, 110))
            d = ImageDraw.Draw(image)
            for y in range(110):
                a = round(231 * min(1, y / 25) * min(1, (110-y) / 15))
                d.line((0, y, SIDE, y), fill=(5, 15, 27, a))
            header = PERIODS[site['chapter']][2] + f"   /   {site['stop']:04d}"
            centered(d, 18, header, font('Arial Bold.ttf', 11), '#f7bf79')
            for size in range(21, 11, -1):
                face = font('Georgia.ttf', size)
                lines = wrap(d, site['name'], face, 336)
                if len(lines) <= 3 and all(d.textlength(line, font=face) <= 336 for line in lines):
                    break
            for y, line in enumerate(lines):
                centered(d, 37 + y * (size + 1), line, face, '#f5f1e9')
            sub = ' • '.join(site['countries']) if len(site['countries']) <= 2 else f"{len(site['countries'])} countries"
            sub = (sub[:38] + '…') if len(sub) > 41 else sub
            if site['yearEstimate'] is None:
                sub += f"   ·   Listed {site['inscribed']}"
            centered(d, min(96, 43 + len(lines) * (size + 1)), sub, font('Arial.ttf', 10), '#afc5d5')
            dest.write(image.tobytes())
            if shot := site['detail']:
                detail = Image.new('RGBA', image.size)
                shot_draw = ImageDraw.Draw(detail)
                for y in range(110):
                    a = round(231 * min(1, y / 25) * min(1, (110-y) / 15))
                    shot_draw.line((0, y, SIDE, y), fill=(5, 15, 27, a))
                centered(shot_draw, 20, 'ATLAS FLYBY' + f"   /   {site['stop']:04d}", font('Arial Bold.ttf', 11), '#f7bf79')
                title = shot.get('displayName', shot['name'])
                face = font('Georgia.ttf', 18)
                for index, line in enumerate(wrap(shot_draw, title, face, 330)):
                    centered(shot_draw, 39 + index * 20, line, face, '#f5f1e9')
                centered(shot_draw, 84, 'Source and license in the tour credits', font('Arial.ttf', 10), '#afc5d5')
                (label_file.parent / (site['id'] + '.rgba')).write_bytes(detail.tobytes())


def slate(path, output, is_intro, count):
    d = ImageDraw.Draw(output)
    if is_intro:
        centered(d, 176, 'N A U T I L U S', font('Arial Bold.ttf', 17), '#f7bf79')
        centered(d, 210, 'A World in Time', font('Georgia.ttf', 40), '#fcf6e8')
        centered(d, 272, f'{count:,} UNESCO World Heritage properties', font('Arial.ttf', 15), '#c8dce8')
        centered(d, 301, 'Orbital tour  /  Selected 3D flybys', font('Arial.ttf', 12), '#c8dce8')
    else:
        centered(d, 175, 'N A U T I L U S', font('Arial Bold.ttf', 17), '#f7bf79')
        centered(d, 209, 'Journey complete', font('Georgia.ttf', 32), '#fcf6e8')
        centered(d, 260, f'{count:,} properties visited', font('Arial.ttf', 15), '#c8dce8')
        centered(d, 292, 'UNESCO World Heritage Centre  ·  NASA Blue Marble', font('Arial.ttf', 11), '#c8dce8')
        centered(d, 310, 'Model credits and stop index accompany the film', font('Arial.ttf', 11), '#c8dce8')
    path.write_bytes(output.tobytes())


def write_companion(output, route):
    serialized = json.dumps(route, ensure_ascii=False, separators=(',', ':'))
    (output / 'route.json').write_text(serialized + '\n', encoding='utf-8')
    (output / 'route-data.js').write_text('window.nautilusHeritage = ' + serialized + ';\n', encoding='utf-8')

    def timestamp(frame):
        ms = round(frame * 1000 / FPS)
        return f'{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02}.{ms % 1000:03}'

    stops = route['sites']
    vtt = ['WEBVTT', '']
    chapters = [';FFMETADATA1', 'title=Nautilus - A World in Time', 'artist=Nautilus']
    chapter_names = {chapter['index']: chapter['name'] for chapter in route['chapters']}
    def chapter(title, first, last):
        chapters.extend(('[CHAPTER]', f'TIMEBASE=1/{FPS}', f'START={first}', f'END={last}', f'title={title}'))
    chapter('Departure', 0, stops[0]['startFrame'])
    for i, site in enumerate(stops):
        first, last = site['startFrame'], site['startFrame'] + site['frames']
        vtt.extend((str(site['stop']), timestamp(first) + ' --> ' + timestamp(last), site['name'], ''))
        if i == 0 or stops[i-1]['chapter'] != site['chapter']:
            end = next((other['startFrame'] for other in stops[i+1:] if other['chapter'] != site['chapter']),
                       route['frames'] - OUTRO_FRAMES)
            chapter(chapter_names[site['chapter']], first, end)
    chapter('Arrival', route['frames'] - OUTRO_FRAMES, route['frames'])
    (output / 'stops.vtt').write_text('\n'.join(vtt) + '\n', encoding='utf-8')
    (output / 'chapters.ffmetadata').write_text('\n'.join(chapters) + '\n', encoding='utf-8')

    rows = []
    for s in stops:
        if not (model := s['detail']):
            continue
        fields = {k: html.escape(str(v), quote=True) for k, v in model.items()}
        rows.append(
            f"<li><strong>{html.escape(s['name'])}</strong> · {fields['name']} · {fields['credit']} · "
            f"<a href=\"{fields['licenseUrl']}\">{fields['license']}</a> · "
            f"<a href=\"{fields['source']}\">Model source</a>. Camera motion, lighting and titles added.</li>"
        )
    (output / 'credits.html').write_text(
        '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">'
        '<title>Nautilus flyby credits</title><style>body{color-scheme:dark;background:#0a111b;color:#f1ece2;'
        'font:1rem/1.6 system-ui;max-width:58rem;margin:3rem auto;padding:0 1.4rem}'
        'a{color:#f1b66b}li{margin:1rem 0}</style><p><a href="index.html">Back to the tour</a></p>'
        '<h1>3D flyby credits</h1><ul>' + ''.join(rows) + '</ul></html>', encoding='utf-8',
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--catalog', type=Path, default=Path('parent-pwa/heritage/catalog.json'))
    parser.add_argument('--unesco', type=Path, required=True)
    parser.add_argument('--earth', type=Path, required=True)
    parser.add_argument('--work', type=Path, required=True)
    parser.add_argument('--output', type=Path, required=True)
    args = parser.parse_args()
    args.work.mkdir(exist_ok=True, parents=True)
    args.output.mkdir(exist_ok=True, parents=True)
    shot_file = args.work / 'shots.json'
    if not shot_file.exists():
        shot_file.write_text(Path(__file__).with_name('nautilus_heritage_shots.json').read_text(), encoding='utf-8')
    shots = json.loads(shot_file.read_text(encoding='utf-8'))
    sites, frames = build_route(json.loads(args.catalog.read_text()), json.loads(args.unesco.read_text()), shots)
    route = {'title': 'Nautilus · A World in Time', 'fps': FPS, 'frames': frames, 'sources': [UNESCO, NASA],
             'chapters': [{'name': name, 'index': i, 'count': sum(s['chapter'] == i for s in sites)}
                          for i, (_, name, _) in enumerate(PERIODS)], 'sites': sites}
    write_companion(args.output, route)
    fields = ('stop', 'id', 'name', 'arrivalSeconds', 'latitude', 'longitude', 'representative',
              'yearEstimate', 'dateEvidence', 'dateBasis', 'inscribed', 'category', 'unesco', 'locationSource')
    with (args.output / 'route.csv').open('w', newline='', encoding='utf-8') as f:
        writer = csv.DictWriter(f, fieldnames=fields, extrasaction='ignore')
        writer.writeheader()
        writer.writerows(sites)
    with (args.work / 'stops.txt').open('w') as f:
        for s in sites:
            detail = s['detail']['frames'] if s['detail'] else 0
            f.write(f"{s['id']} {s['latitude']:.8f} {s['longitude']:.8f} {detail}\n")
    earth = Image.open(args.earth).convert('RGB')
    (args.work / 'earth.rgb').write_bytes(earth.tobytes())
    (args.work / 'earth.txt').write_text(f'{earth.width} {earth.height}\n')
    overlay(args.work / 'labels.rgba', sites)
    slate(args.work / 'intro.rgba', Image.new('RGBA', (SIDE, SIDE)), True, len(sites))
    slate(args.work / 'end.rgba', Image.new('RGBA', (SIDE, SIDE)), False, len(sites))
    print(f'{len(sites)} stops, {frames} frames, {frames / FPS:.1f} seconds')
    print(f"{sum(s['yearEstimate'] is not None for s in sites)} stops with historical or geological anchors")


if __name__ == '__main__':
    main()
