"""Render versioned editorial reviews alongside the automatic adventure checks."""
import argparse
import hashlib
import json
from pathlib import Path
from statistics import mean

from grade_adventures import BASE, grade

REVIEWS = Path(__file__).with_name('learning_reviews.json')
RUBRIC = {
    'Goal': 'Can the child demonstrate one clear idea through play?',
    'Investigation': 'Can the child make a prediction or choice and test it?',
    'Feedback': 'Can the child see why a result occurred and retry with useful support?',
    'Transfer': 'Does the child use the idea again under changed conditions without being shown the answer?',
    'Music': 'Does hearing a difference help the child demonstrate the target idea?',
}


def fingerprint(plan):
    data = json.dumps(plan, sort_keys=True, ensure_ascii=False, separators=(',', ':'))
    return hashlib.sha256(data.encode()).hexdigest()


def evaluate(plan, reviews):
    style = grade(plan)
    row = dict(id=str(plan.get('id', '')), site=plan.get('site', 'Untitled'),
               style=style['score'], fingerprint=fingerprint(plan))
    review = reviews.get(row['id'])
    if style['status'] != 'Draft':
        return dict(row, status=style['status'])
    if not review or review['fingerprint'] != row['fingerprint']:
        return dict(row, status='Changed' if review else 'Unreviewed')
    marks = review['marks']
    if set(marks) != set(RUBRIC) or any(type(x) is not int or not 0 <= x <= 4 for x in marks.values()):
        raise ValueError(f"Invalid review for {row['id']}")
    return dict(row, **{k: review[k] for k in ('marks','goal','evidence','revision','probe')},
                status='Reviewed', score=5*sum(marks.values()))


def render(rows):
    ready = sorted((r for r in rows if r['status']=='Reviewed'), key=lambda r:-r['score'])
    lines = ['# What can a child show us?', '',
             'Editorial review for adult-guided, pre-reading play. Scores cover the written plans only. The offline planner also offers sound challenges that have not been scored here. No child outcomes were measured. The style column comes from the separate structural grader and carries no educational points.', '',
             f"{len(ready)} reviewed · " + ' · '.join(f"{sum(r['status']==s for r in rows)} {s.lower()}" for s in ('Changed','Unreviewed','Shared template','Held for review')), '']
    if ready:
        lines += [f"**Average {mean(r['score'] for r in ready):.1f}/100** across reviewed plans. Each dimension contributes up to 20 points.", '',
                  '| Mission | Learning /100 | Style /100 | '+' | '.join(RUBRIC)+' |',
                  '|---|---|---|---|---|---|---|---|']
        for r in ready:
            lines.append('| '+' | '.join(map(str,[r['site'].replace('|','/'),r['score'],r['style'],*[r['marks'][k] for k in RUBRIC]]))+' |')
        lines += ['', 'Mean ratings out of four · '+' · '.join(f"{k} {mean(r['marks'][k] for r in ready):.1f}" for k in RUBRIC), '']
    lines += ['## How to score a draft', '',
              'Read the complete plan. Infer one observable goal and check the actions, outcomes, retry and follow-up against it. Score only what is already written. Record the strongest evidence and the main gap. Suggest one change and a fresh check that could reveal guessing or imitation.', '',
              '0 absent · 1 mentioned or incidental · 2 partly supported · 3 explicit and usable with help · 4 clear and independently demonstrable. Multiply the sum by five. Equal weights reflect an editorial choice.', '',
              *[f'- **{k}** — {v}' for k,v in RUBRIC.items()], '',
              '## Trying the checks', '',
              'Use the proposed checks after play. Pause before modeling. Accept pointing, gaze, movement or words. Change the position or order on a second attempt. Record the actual response and support given. Distinguish independent, prompted and not yet demonstrated. Record watching or opting out separately. A single correct choice could be a guess.', '']
    for r in ready:
        lines += [f"### {r['site']} · {r['id']} · {r['score']}/100", '',
                  '**Learning goal** — '+r['goal'], '', r['evidence'], '',
                  '**Suggested edit** — '+r['revision'], '', '**Check during play** — '+r['probe'], '']
    for r in rows:
        if r['status'] in ('Changed','Unreviewed'):
            lines.append(f"- {r['status']} — {r['id']} {r['site']} needs editorial review.")
    return '\n'.join(lines)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('plans', nargs='?', type=Path, default=BASE/'Mission-plans.json')
    parser.add_argument('--reviews', type=Path, default=REVIEWS)
    parser.add_argument('--out', type=Path, default=BASE/'Learning-grades')
    args = parser.parse_args()
    plans = json.loads(args.plans.read_text())
    reviews = json.loads(args.reviews.read_text())
    rows = [evaluate(p, reviews) for p in (plans if isinstance(plans,list) else [plans])]
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.with_suffix('.md').write_text(render(rows))
    args.out.with_suffix('.json').write_text(json.dumps(dict(rubric=RUBRIC,missions=rows), indent=2, ensure_ascii=False)+'\n')


if __name__ == '__main__':
    main()
