"""Score observable Little Einsteins-style story beats in Mission-plans JSON."""
import argparse
import json
import re
from collections import Counter
from pathlib import Path
from statistics import mean

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'artifacts/docents'
# Each row has four equally weighted checks. Keep suggestions in check order.
RUBRIC = {
    'Purpose': ['Stage an opening event', 'Give someone a need or puzzle',
                'Ask a question about the task', 'Carry an opening detail into the listening scene'],
    'Listening': ['Connect the opening task to the listening cue', 'Ask the child to identify a sound',
                  'Offer two distinct sounds', 'Give a listening hint after a miss'],
    'Participation': ['Demonstrate a movement', 'Invite a gesture during listening',
                      'Give two different actions', 'Give the actions distinct results tied to the cue'],
    'Development': ['Offer a physical retry', 'Ask a follow-up question',
                    'Use the musical idea in the follow-up solution', 'Reuse the sound clue in a later challenge'],
    'Payoff': ['Show what happens after a correct choice', 'Connect the sound to a specific next action',
               'Return to an opening detail after success', 'Refer back to the adventure in the closing scene'],
}
MOVE = r'tap|clap|point|pat|wave|lift|draw|move|trace|hold|sweep|raise|touch|walk|flutter|turn|stretch|put|place|show|bring|reach|lean|step|follow|press|swing|conduct|dance|jump|rub|spread|slide|open|close|make|march|shake'
SOUND = r'listen|hear|heard|sounds?|calls?|music|beat|pace|speed|slow|fast|pitch|rhythm|melody|notes?|voice|tempo|loud|soft|phrase|instrument|song|sing|quicker|slower|faster'
NEED = r'needs?|wants?|help|lost|missing|disappeared|cannot|must|stuck|find|stops|pauses|wonder[s]?|can.t|how|which|where|will|can'
STOP = set('the and that this with from into before after their then them together one other about what which does where when will have your both again they child little until still next first over back hand hands finger fingers make look watch move moves turn try like lets keep'.split())


def has(pattern, text):
    return bool(re.search(r'\b(?:' + pattern + r')\b', text, re.I))


def words(text):
    return {w.rstrip('s') for w in re.findall('[a-z]{3,}', text.lower()) if w not in STOP}


CUES = {
    'pace': r'pace|speed|slow\w*|fast\w*|quick\w*|beat|rhythm|tempo|steps?|walk\w*|stride',
    'register': r'high\w*|low\w*|height\w*|above|below|pitch|perch\w*',
    'voice': r'voices?|calls?|ship|nautilus|singer|instrument|answers?|timbre',
    'phrase': r'phrase|beginning|start\w*|return\w*|opening|repeat\w*|same|first|echo\w*',
}


def grade(p):
    if p.get('status') == 'Hold for review':
        return {'status': 'Held for review', 'score': None}
    m = p.get('music') or {}
    opening = p.get('opening', '')
    scene = m.get('scene', '')
    release = m.get('release', '')
    template = ('introduces a listening turn before' in scene.lower() or
                'return to the place cue' in release.lower())
    choices = p.get('choices', [])
    def distinct(values):
        return len({v.strip().casefold() for v in values if v.strip()}) >= 2
    later = ' '.join(p.get(k, '') for k in ('retry', 'stretch', 'solution'))
    success = m.get('yes', '') + ' ' + release
    cue = CUES.get(m.get('kind'), SOUND)
    task = ' '.join(p.get(k,'') for k in ('opening','question','demo'))
    results = ' '.join(c.get('result','') for c in choices)
    checks = [
        [opening.strip(), has(NEED, opening + ' ' + scene), '?' in p.get('question', ''),
         not template and words(opening) & words(scene)],
        [scene.strip() and not template and has(cue, task), '?' in m.get('question', '') and
         has(SOUND + '|which|who|whose', m['question']),
         distinct([m.get('match',''), m.get('other','')]), has(SOUND + '|' + cue, m.get('no',''))],
        [has(MOVE, p.get('demo','')), has(MOVE, m.get('motion','')),
         distinct(c.get('action','') for c in choices), distinct(c.get('result','') for c in choices) and has(cue, results)],
        [p.get('retry','').strip(), '?' in p.get('stretch',''), p.get('solution','').strip() and has(cue, later),
         has(SOUND, later) and words(later) & words(' '.join(m.get(k,'') for k in ('scene','question','match')))],
        [m.get('yes','').strip(), release.strip() and not template and has(cue, release),
         not template and words(opening) & words(success), words(opening + ' ' + success) & words(p.get('close',''))],
    ]
    passed = {name: [bool(x) for x in row] for name, row in zip(RUBRIC, checks)}
    scores = {name: 5 * sum(row) for name, row in passed.items()}
    gaps = [tip for name in sorted(scores, key=scores.get)
            for tip, ok in zip(RUBRIC[name], passed[name]) if not ok]
    return dict(status='Shared template' if template else 'Draft', score=sum(scores.values()),
                dimensions=scores, checks=passed, gaps=gaps)


def reference():
    texts = [f.read_text().split('Episode Script', 1)[-1] for f in
             sorted((BASE.parent/'little-einsteins').glob('S*E* *.txt'))]
    signals = {'Help or goal language': NEED, 'Questions directed to the viewer': r'(?:can|will|do|did) you',
               'Listening or music language': SOUND, 'Movement language': MOVE,
               'Repetition cues': 'again|one more time', 'Celebration': 'we did it|great job|bravo|hooray'}
    return {label: sum(has(pattern, t) for t in texts) for label, pattern in signals.items()}, len(texts)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('plans', nargs='?', type=Path, default=BASE/'Mission-plans.json')
    parser.add_argument('--out', type=Path, default=BASE/'Adventure-grades')
    args = parser.parse_args()
    plans = json.loads(args.plans.read_text())
    if isinstance(plans, dict):
        plans = [plans]
    rows = [dict(id=p.get('id',''), site=p.get('site','Untitled'), **grade(p)) for p in plans]
    counts = Counter(r['status'] for r in rows)
    signals, n = reference()
    lines = ['# Little Einsteins-style mission review', '',
             ' · '.join(f'{k} {v}' for k,v in counts.items()), '',
             'Each dimension has four checks worth five points each. The score measures visible story structure. Shared vocabulary can suggest a connection even when the action makes no narrative sense. Read the listening scene and outcome together before approving a mission.',
             '', '## Drafts', '']
    drafts = sorted((r for r in rows if r['status']=='Draft'), key=lambda r:-r['score'])
    if drafts:
        lines += [f"Average {mean(r['score'] for r in drafts):.1f}/100", '',
                  '| ID | Mission | Total | ' + ' | '.join(RUBRIC) + ' | First revision to consider |',
                  '|---|---|---|---|---|---|---|---|---|']
    for r in drafts:
        lines.append('| ' + ' | '.join(map(str,[r['id'],r['site'].replace('|','/'),r['score'],
                     *r['dimensions'].values(),next(iter(r['gaps']), 'Check story logic by hand')])) + ' |')
    lines += ['', '## Reference check', '', f'English cue matches across {n} local transcripts, including specials. These counts describe the reference material and do not set score thresholds.', '']
    lines.extend(f'- {k} appears in {v} files' for k,v in signals.items())
    lines += ['', '## Rubric', '', 'Cue checks look for pace, register, voice or phrase vocabulary in the task, results, follow-up and transition. The JSON lists every plan, including shared templates and unscored holds. Boolean checks follow the order below. Only drafts enter the average.', '']
    for name, tips in RUBRIC.items():
        lines += ['### '+name, '', *['- '+tip for tip in tips], '']
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.with_suffix('.md').write_text('\n'.join(lines))
    args.out.with_suffix('.json').write_text(json.dumps(dict(rubric=RUBRIC, missions=rows), indent=2, ensure_ascii=False)+'\n')
    print('\n'.join(lines[:24]))


if __name__ == '__main__':
    main()
